import React, { useMemo, useState, useEffect } from 'react';
import { getJSON, setJSON } from '../ui/storage.js';
import { calculateMargin } from '../utils/constants.js';
import { formatCurrency, formatPercent, getProfitColor, getStatusInfo } from '../utils/format.js';

const SERVICES_STORAGE_KEY = 'cinmix_services_v1';
const DEALS_STORAGE_KEY = 'cinmix_deals_v1';

function normalizeMonth(str) {
  if (!str) return str;
  if (/^\d{4}-\d{2}$/.test(str)) return str;
  if (/^\d{2}\/\d{4}$/.test(str)) {
    const [month, year] = str.split('/');
    return `${year}-${month}`;
  }
  if (/^\d{2}-\d{4}$/.test(str)) {
    const [month, year] = str.split('-');
    return `${year}-${month}`;
  }
  return str;
}

function uid(prefix = 'id') {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch (_) {}
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function getCurrentMonth() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

// -------- Billing type helpers (NEW) ----------
function normalizeBillingType(raw) {
  const v = String(raw || '').trim().toLowerCase();
  // accept many shapes:
  // monthly / شهري / month
  if (v === 'monthly' || v === 'month' || v === 'شهري' || v === 'شهرية') return 'monthly';
  // one_time / once / one-time / مرة واحدة
  if (v === 'one_time' || v === 'one-time' || v === 'once' || v === 'مرة واحدة') return 'one_time';
  // fallback
  return 'one_time';
}

function getServiceBillingType(service) {
  if (!service) return 'one_time';
  return normalizeBillingType(service.billingType || service.type || service.billing);
}

function billingLabel(bt) {
  return bt === 'monthly' ? 'شهري' : 'مرة واحدة';
}

function billingPillStyle(bt) {
  // No new CSS required
  return {
    fontSize: 12,
    padding: '4px 10px',
    borderRadius: 999,
    border: '1px solid rgba(255,255,255,0.10)',
    background: bt === 'monthly' ? 'rgba(34,197,94,0.12)' : 'rgba(148,163,184,0.12)',
    color: bt === 'monthly' ? '#4ade80' : '#cbd5e1',
    lineHeight: 1,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
  };
}

// signature لمنع التكرار (حماية تخزين فقط)
function makeDealSignature({ clientName, date, items }) {
  const cleanClient = String(clientName || '').trim().toLowerCase();
  const cleanDate = normalizeMonth(date);

  const normalizedItems = (items || [])
    .map((it) => ({
      serviceId: String(it.serviceId || ''),
      quantity: Number(it.quantity || 0),
      priceOverride:
        it.priceOverride !== null &&
        it.priceOverride !== '' &&
        Number.isFinite(Number(it.priceOverride))
          ? Number(it.priceOverride)
          : null,
      billingType: normalizeBillingType(it.billingType),
    }))
    .sort((a, b) => {
      if (a.serviceId < b.serviceId) return -1;
      if (a.serviceId > b.serviceId) return 1;
      if (a.quantity !== b.quantity) return a.quantity - b.quantity;
      const ao = a.priceOverride ?? -1;
      const bo = b.priceOverride ?? -1;
      if (ao !== bo) return ao - bo;
      if (a.billingType < b.billingType) return -1;
      if (a.billingType > b.billingType) return 1;
      return 0;
    });

  return JSON.stringify({
    c: cleanClient,
    d: cleanDate,
    i: normalizedItems,
  });
}

function Deals() {
  const [services, setServices] = useState([]);
  const [deals, setDeals] = useState([]);

  // Create form
  const [formData, setFormData] = useState({
    clientName: '',
    date: getCurrentMonth(),
    items: [],
  });

  // Save locks
  const [isSavingNew, setIsSavingNew] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingDealId, setEditingDealId] = useState(null);
  const [editData, setEditData] = useState({
    clientName: '',
    date: getCurrentMonth(),
    items: [],
  });

  useEffect(() => {
    const loadedServices = getJSON(SERVICES_STORAGE_KEY, []);
    let loadedDeals = getJSON(DEALS_STORAGE_KEY, []);

    // migrate month format
    let needsMigration = false;
    loadedDeals = loadedDeals.map((deal) => {
      const normalized = normalizeMonth(deal.date);
      if (normalized !== deal.date) {
        needsMigration = true;
        return { ...deal, date: normalized };
      }
      return deal;
    });

    if (needsMigration) {
      setJSON(DEALS_STORAGE_KEY, loadedDeals);
    }

    setServices(loadedServices);
    setDeals(loadedDeals);
  }, []);

  const saveDeals = (updatedDeals) => {
    setDeals(updatedDeals);
    setJSON(DEALS_STORAGE_KEY, updatedDeals);
  };

  const getServiceById = (id) => services.find((s) => s.id === id);

  // ---------- Create items ----------
  const addItemToForm = () => {
    if (services.length === 0) {
      alert('لا توجد خدمات متاحة. أضف خدمة أولاً.');
      return;
    }
    const s0 = services[0];
    const newItem = {
      id: uid('item'),
      serviceId: s0.id,
      quantity: 1,
      priceOverride: null,
      billingType: getServiceBillingType(s0), // NEW
    };
    setFormData((p) => ({ ...p, items: [...p.items, newItem] }));
  };

  const removeItemFromForm = (itemId) => {
    setFormData((p) => ({ ...p, items: p.items.filter((x) => x.id !== itemId) }));
  };

  const updateFormItem = (itemId, field, value) => {
    setFormData((p) => ({
      ...p,
      items: p.items.map((x) => (x.id === itemId ? { ...x, [field]: value } : x)),
    }));
  };

  // ---------- Edit items ----------
  const addItemToEdit = () => {
    if (services.length === 0) {
      alert('لا توجد خدمات متاحة. أضف خدمة أولاً.');
      return;
    }
    const s0 = services[0];
    const newItem = {
      id: uid('edit_item'),
      serviceId: s0.id,
      quantity: 1,
      priceOverride: null,
      billingType: getServiceBillingType(s0), // NEW
    };
    setEditData((p) => ({ ...p, items: [...p.items, newItem] }));
  };

  const removeItemFromEdit = (itemId) => {
    setEditData((p) => ({ ...p, items: p.items.filter((x) => x.id !== itemId) }));
  };

  const updateEditItem = (itemId, field, value) => {
    setEditData((p) => ({
      ...p,
      items: p.items.map((x) => (x.id === itemId ? { ...x, [field]: value } : x)),
    }));
  };

  // ---------- Calculations (NO CHANGE) ----------
  const calculateItemMetrics = (item) => {
    const service = getServiceById(item.serviceId);
    if (!service) return { cost: 0, revenue: 0, profit: 0 };

    const qty = Number(item.quantity || 0);
    const cost = service.internalCost * qty;

    const overrideOk =
      item.priceOverride !== null &&
      item.priceOverride !== '' &&
      Number.isFinite(Number(item.priceOverride));

    const price = overrideOk ? Number(item.priceOverride) : service.suggestedPrice;
    const revenue = price * qty;
    const profit = revenue - cost;

    return { cost, revenue, profit };
  };

  const calculateTotalsForItems = (items) => {
    let totalCost = 0;
    let totalRevenue = 0;

    (items || []).forEach((item) => {
      const metrics = calculateItemMetrics(item);
      totalCost += metrics.cost;
      totalRevenue += metrics.revenue;
    });

    const totalProfit = totalRevenue - totalCost;
    const margin = calculateMargin(totalRevenue, totalCost);

    return { totalCost, totalRevenue, totalProfit, margin };
  };

  const calculateDealMetrics = (deal) => {
    let totalCost = 0;
    let totalRevenue = 0;

    deal.items.forEach((item) => {
      const service = getServiceById(item.serviceId);
      if (!service) return;

      const cost = service.internalCost * item.quantity;
      const price = item.priceOverride !== null ? item.priceOverride : service.suggestedPrice;
      const revenue = price * item.quantity;

      totalCost += cost;
      totalRevenue += revenue;
    });

    const profit = totalRevenue - totalCost;
    const margin = calculateMargin(totalRevenue, totalCost);

    return { totalCost, totalRevenue, profit, margin };
  };

  const totalsNew = useMemo(() => calculateTotalsForItems(formData.items), [formData.items, services]);
  const totalsEdit = useMemo(() => calculateTotalsForItems(editData.items), [editData.items, services]);

  const totalsNewStatus = getStatusInfo(totalsNew.margin);
  const totalsEditStatus = getStatusInfo(totalsEdit.margin);

  // ---------- Save new deal (Locked) ----------
  const handleSaveDeal = () => {
    if (isSavingNew) return;
    setIsSavingNew(true);

    try {
      if (!formData.clientName.trim()) {
        alert('يرجى إدخال اسم العميل');
        return;
      }
      if (formData.items.length === 0) {
        alert('يرجى إضافة خدمة واحدة على الأقل');
        return;
      }

      const invalidItems = formData.items.filter((item) => !item.quantity || Number(item.quantity) < 1);
      if (invalidItems.length > 0) {
        alert('يرجى التأكد من أن جميع الكميات أكبر من أو تساوي 1');
        return;
      }

      const normalizedDate = normalizeMonth(formData.date);

      // NEW: persist billingType in deal items
      const itemsToSave = formData.items.map((item) => {
        const service = getServiceById(item.serviceId);
        const bt = item.billingType || getServiceBillingType(service);

        return {
          serviceId: item.serviceId,
          quantity: Number(item.quantity || 1),
          priceOverride:
            item.priceOverride !== null &&
            item.priceOverride !== '' &&
            Number.isFinite(Number(item.priceOverride))
              ? Number(item.priceOverride)
              : null,
          billingType: normalizeBillingType(bt),
        };
      });

      const signature = makeDealSignature({
        clientName: formData.clientName,
        date: normalizedDate,
        items: itemsToSave,
      });

      const currentDeals = getJSON(DEALS_STORAGE_KEY, []);
      const alreadyExists = currentDeals.some((d) => d.signature === signature);
      if (alreadyExists) {
        alert('هذه الصفقة موجودة بالفعل (تم منع التكرار).');
        return;
      }

      let newId = uid('deal');
      while (currentDeals.some((d) => d.id === newId)) newId = uid('deal');

      const newDeal = {
        id: newId,
        clientName: formData.clientName.trim(),
        date: normalizedDate,
        items: itemsToSave,
        signature,
        createdAt: new Date().toISOString(),
      };

      const updated = [...currentDeals, newDeal];
      saveDeals(updated);

      setFormData({
        clientName: '',
        date: getCurrentMonth(),
        items: [],
      });
    } finally {
      setIsSavingNew(false);
    }
  };

  // ---------- Drawer open / close ----------
  const openEditDrawer = (dealId) => {
    const currentDeals = getJSON(DEALS_STORAGE_KEY, []);
    const deal = currentDeals.find((d) => d.id === dealId);
    if (!deal) {
      alert('لم يتم العثور على الصفقة');
      return;
    }

    // Convert stored items into editable items with local ids (UI only)
    const editableItems = (deal.items || []).map((it) => {
      const service = getServiceById(it.serviceId);
      const bt = it.billingType || getServiceBillingType(service); // NEW (backfill)
      return {
        id: uid('edit_item'),
        serviceId: it.serviceId,
        quantity: Number(it.quantity || 1),
        priceOverride: it.priceOverride !== null ? it.priceOverride : null,
        billingType: normalizeBillingType(bt),
      };
    });

    setEditingDealId(deal.id);
    setEditData({
      clientName: deal.clientName || '',
      date: normalizeMonth(deal.date) || getCurrentMonth(),
      items: editableItems,
    });
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    if (isSavingEdit) return;
    setDrawerOpen(false);
    setEditingDealId(null);
  };

  // ---------- Save edit ----------
  const handleSaveEdit = () => {
    if (isSavingEdit) return;
    setIsSavingEdit(true);

    try {
      if (!editingDealId) return;

      if (!editData.clientName.trim()) {
        alert('يرجى إدخال اسم العميل');
        return;
      }
      if (editData.items.length === 0) {
        alert('يرجى إضافة خدمة واحدة على الأقل');
        return;
      }

      const invalidItems = editData.items.filter((item) => !item.quantity || Number(item.quantity) < 1);
      if (invalidItems.length > 0) {
        alert('يرجى التأكد من أن جميع الكميات أكبر من أو تساوي 1');
        return;
      }

      const normalizedDate = normalizeMonth(editData.date);

      // NEW: persist billingType in edited items
      const itemsToSave = editData.items.map((item) => {
        const service = getServiceById(item.serviceId);
        const bt = item.billingType || getServiceBillingType(service);

        return {
          serviceId: item.serviceId,
          quantity: Number(item.quantity || 1),
          priceOverride:
            item.priceOverride !== null &&
            item.priceOverride !== '' &&
            Number.isFinite(Number(item.priceOverride))
              ? Number(item.priceOverride)
              : null,
          billingType: normalizeBillingType(bt),
        };
      });

      const nextSignature = makeDealSignature({
        clientName: editData.clientName,
        date: normalizedDate,
        items: itemsToSave,
      });

      const currentDeals = getJSON(DEALS_STORAGE_KEY, []);
      const idx = currentDeals.findIndex((d) => d.id === editingDealId);
      if (idx === -1) {
        alert('لم يتم العثور على الصفقة');
        return;
      }

      // Dedupe check excluding current deal
      const duplicate = currentDeals.some((d) => d.id !== editingDealId && d.signature === nextSignature);
      if (duplicate) {
        alert('يوجد صفقة مطابقة بالفعل (تم منع التكرار).');
        return;
      }

      const updatedDeal = {
        ...currentDeals[idx],
        clientName: editData.clientName.trim(),
        date: normalizedDate,
        items: itemsToSave,
        signature: nextSignature,
        updatedAt: new Date().toISOString(),
      };

      const updated = [...currentDeals];
      updated[idx] = updatedDeal;
      saveDeals(updated);

      setDrawerOpen(false);
      setEditingDealId(null);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteFromDrawer = () => {
    if (!editingDealId) return;
    if (!confirm('هل أنت متأكد من حذف هذه الصفقة؟ هذا سيؤثر على الداشبورد.')) return;

    const currentDeals = getJSON(DEALS_STORAGE_KEY, []);
    const updated = currentDeals.filter((d) => d.id !== editingDealId);
    saveDeals(updated);

    setDrawerOpen(false);
    setEditingDealId(null);
  };

  // ---------- UI helpers ----------
  const renderItemEditor = (item, onUpdate, onRemove) => {
    const service = getServiceById(item.serviceId);
    const metrics = calculateItemMetrics(item);

    const effectiveBt = normalizeBillingType(
      item.billingType || getServiceBillingType(service)
    );

    return (
      <div key={item.id} className="item-card">
        <div className="form-group mb-md">
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>الخدمة</span>
            <span style={billingPillStyle(effectiveBt)} title="نوع الفوترة">
              {billingLabel(effectiveBt)}
            </span>
          </label>

          <select
            value={item.serviceId}
            onChange={(e) => {
              const nextId = e.target.value;
              const nextService = getServiceById(nextId);
              const nextBt = getServiceBillingType(nextService);
              onUpdate(item.id, 'serviceId', nextId);
              // NEW: keep billing type synced with chosen service (UI only)
              onUpdate(item.id, 'billingType', nextBt);
            }}
            className="selectFix"
          >
            {services.map((s) => {
              const bt = getServiceBillingType(s);
              const price = s.suggestedPrice.toLocaleString('en-US', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
              });
              return (
                <option key={s.id} value={s.id}>
                  {s.name} — {billingLabel(bt)} — ₪ {price}
                </option>
              );
            })}
          </select>
        </div>

        <div className="input-group gap-md mb-md">
          <div className="form-group mb-0" style={{ flex: 1 }}>
            <label>الكمية</label>
            <input
              type="number"
              value={item.quantity}
              onChange={(e) => onUpdate(item.id, 'quantity', parseInt(e.target.value, 10) || 1)}
              min="1"
            />
          </div>
          <div className="form-group mb-0" style={{ flex: 1 }}>
            <label>سعر مخصص (اختياري)</label>
            <input
              type="number"
              value={item.priceOverride !== null ? item.priceOverride : ''}
              onChange={(e) =>
                onUpdate(item.id, 'priceOverride', e.target.value === '' ? null : parseFloat(e.target.value))
              }
              placeholder={service ? `₪ ${service.suggestedPrice}` : '0'}
              min="0"
              step="0.01"
            />
          </div>
        </div>

        <div className="item-metrics">
          <span>
            التكلفة: <span className="num">{formatCurrency(metrics.cost)}</span>
          </span>
          <span>
            الإيراد: <span className="num">{formatCurrency(metrics.revenue)}</span>
          </span>
          <span>
            الربح:{' '}
            <span className="num" style={{ color: getProfitColor(metrics.profit) }}>
              {formatCurrency(metrics.profit)}
            </span>
          </span>
        </div>

        <button onClick={() => onRemove(item.id)} className="btn-danger btn-sm btn-full mt-md">
          إزالة الخدمة
        </button>
      </div>
    );
  };

  return (
    <div className="container">
      <div className="page-header">
        <h1 className="page-title">الصفقات</h1>
      </div>

      <div className="card card-stat mb-xl">
        <div className="card-stat-label">الخدمات المتاحة</div>
        <div className="card-stat-value sm">{services.length}</div>
      </div>

      <div className="grid grid-split-40-60">
        {/* ---------- Create new deal ---------- */}
        <div className="card">
          <h3 className="card-header">صفقة جديدة</h3>

          <div className="form-group">
            <label>اسم العميل</label>
            <input
              type="text"
              placeholder="أدخل اسم العميل"
              value={formData.clientName}
              onChange={(e) => setFormData((p) => ({ ...p, clientName: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label>الشهر</label>
            <input
              type="month"
              value={formData.date}
              onChange={(e) => setFormData((p) => ({ ...p, date: e.target.value }))}
            />
          </div>

          <div style={{ borderTop: '1px solid var(--border-primary)', paddingTop: '16px', marginTop: '16px' }}>
            <div className="flex justify-between items-center mb-md">
              <label style={{ margin: 0 }}>الخدمات</label>
              <button onClick={addItemToForm} className="btn-sm">
                + إضافة خدمة
              </button>
            </div>

            {formData.items.length === 0 ? (
              <div className="table-empty" style={{ padding: '20px' }}>
                لم يتم إضافة خدمات بعد
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {formData.items.map((item) => renderItemEditor(item, updateFormItem, removeItemFromForm))}
              </div>
            )}
          </div>

          {formData.items.length > 0 && (
            <div style={{ borderTop: '1px solid var(--border-primary)', paddingTop: '16px', marginTop: '16px' }}>
              <div className="flex justify-between mb-sm">
                <span>إجمالي التكلفة:</span>
                <span className="num">{formatCurrency(totalsNew.totalCost)}</span>
              </div>
              <div className="flex justify-between mb-sm">
                <span>إجمالي الإيراد:</span>
                <span className="num">{formatCurrency(totalsNew.totalRevenue)}</span>
              </div>
              <div className="flex justify-between mb-sm font-bold">
                <span>صافي الربح:</span>
                <span className="num" style={{ color: getProfitColor(totalsNew.totalProfit) }}>
                  {formatCurrency(totalsNew.totalProfit)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>هامش الربح:</span>
                <span className="num" style={{ color: totalsNewStatus.color }}>
                  {formatPercent(totalsNew.margin)}
                </span>
              </div>
            </div>
          )}

          <button
            onClick={handleSaveDeal}
            className="btn-primary btn-full mt-lg"
            disabled={isSavingNew}
            title={isSavingNew ? 'جاري الحفظ...' : 'حفظ الصفقة'}
          >
            {isSavingNew ? 'جاري الحفظ...' : 'حفظ الصفقة'}
          </button>
        </div>

        {/* ---------- Deals table ---------- */}
        <div className="card">
          <h3 className="card-header">جميع الصفقات ({deals.length})</h3>

          {deals.length === 0 ? (
            <div className="table-empty">لا توجد صفقات بعد</div>
          ) : (
            <div className="cm-tableWrap">
              <table className="cm-table cm-dealsTable">
                <thead>
                  <tr>
                    <th className="col-client">العميل</th>
                    <th className="col-num">الشهر</th>
                    <th className="col-num">الإيراد</th>
                    <th className="col-num">التكلفة</th>
                    <th className="col-num">الربح</th>
                    <th className="col-num">الهامش %</th>
                    <th className="col-status">الحالة</th>
                    <th className="col-actions">إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {deals.map((deal) => {
                    const metrics = calculateDealMetrics(deal);
                    const statusInfo = getStatusInfo(metrics.margin);

                    return (
                      <tr key={deal.id}>
                        <td className="col-client">{deal.clientName}</td>
                        <td className="col-num">{deal.date}</td>
                        <td className="col-num">{formatCurrency(metrics.totalRevenue)}</td>
                        <td className="col-num">{formatCurrency(metrics.totalCost)}</td>
                        <td className="col-num" style={{ color: getProfitColor(metrics.profit), fontWeight: '600' }}>
                          {formatCurrency(metrics.profit)}
                        </td>
                        <td className="col-num" style={{ color: statusInfo.color, fontWeight: '600' }}>
                          {formatPercent(metrics.margin)}
                        </td>
                        <td className="col-status">
                          <span
                            className={`badge badge-${
                              statusInfo.status === 'healthy'
                                ? 'success'
                                : statusInfo.status === 'medium'
                                  ? 'warning'
                                  : 'danger'
                            }`}
                          >
                            {statusInfo.label}
                          </span>
                        </td>
                        <td className="col-actions">
                          <button onClick={() => openEditDrawer(deal.id)} className="btn-sm">
                            عرض/تعديل
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ---------- Drawer ---------- */}
      {drawerOpen && (
        <>
          <div
            onClick={closeDrawer}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.55)',
              zIndex: 999,
            }}
          />

          <div
            style={{
              position: 'fixed',
              top: 0,
              right: 0,
              height: '100%',
              width: 'min(520px, 92vw)',
              background: 'rgba(2,6,23,0.98)',
              borderLeft: '1px solid rgba(255,255,255,0.08)',
              zIndex: 1000,
              padding: '16px',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>عرض/تعديل الصفقة</h3>
              <button className="btn-sm" onClick={closeDrawer} disabled={isSavingEdit}>
                إغلاق
              </button>
            </div>

            <div style={{ marginTop: 12 }} className="card">
              <div className="form-group">
                <label>اسم العميل</label>
                <input
                  type="text"
                  value={editData.clientName}
                  onChange={(e) => setEditData((p) => ({ ...p, clientName: e.target.value }))}
                />
              </div>

              <div className="form-group">
                <label>الشهر</label>
                <input
                  type="month"
                  value={editData.date}
                  onChange={(e) => setEditData((p) => ({ ...p, date: e.target.value }))}
                />
              </div>

              <div style={{ borderTop: '1px solid var(--border-primary)', paddingTop: 12, marginTop: 12 }}>
                <div className="flex justify-between items-center mb-md">
                  <label style={{ margin: 0 }}>الخدمات</label>
                  <button onClick={addItemToEdit} className="btn-sm">
                    + إضافة خدمة
                  </button>
                </div>

                {editData.items.length === 0 ? (
                  <div className="table-empty" style={{ padding: 16 }}>
                    لم يتم إضافة خدمات بعد
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {editData.items.map((item) => renderItemEditor(item, updateEditItem, removeItemFromEdit))}
                  </div>
                )}
              </div>

              {editData.items.length > 0 && (
                <div style={{ borderTop: '1px solid var(--border-primary)', paddingTop: 12, marginTop: 12 }}>
                  <div className="flex justify-between mb-sm">
                    <span>إجمالي التكلفة:</span>
                    <span className="num">{formatCurrency(totalsEdit.totalCost)}</span>
                  </div>
                  <div className="flex justify-between mb-sm">
                    <span>إجمالي الإيراد:</span>
                    <span className="num">{formatCurrency(totalsEdit.totalRevenue)}</span>
                  </div>
                  <div className="flex justify-between mb-sm font-bold">
                    <span>صافي الربح:</span>
                    <span className="num" style={{ color: getProfitColor(totalsEdit.totalProfit) }}>
                      {formatCurrency(totalsEdit.totalProfit)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>هامش الربح:</span>
                    <span className="num" style={{ color: totalsEditStatus.color }}>
                      {formatPercent(totalsEdit.margin)}
                    </span>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                <button
                  onClick={handleSaveEdit}
                  className="btn-primary"
                  style={{ flex: 1 }}
                  disabled={isSavingEdit}
                >
                  {isSavingEdit ? 'جاري الحفظ...' : 'حفظ التعديل'}
                </button>

                <button
                  onClick={handleDeleteFromDrawer}
                  className="btn-danger"
                  style={{ flex: 1 }}
                  disabled={isSavingEdit}
                >
                  حذف الصفقة
                </button>
              </div>

              <div style={{ marginTop: 10, opacity: 0.7, fontSize: 12 }}>
                ملاحظة: الحذف/التعديل سيؤثر على الداشبورد فورًا.
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default Deals;
