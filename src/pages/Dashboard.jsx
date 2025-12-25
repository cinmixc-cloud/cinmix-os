import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getJSON, setJSON } from '../ui/storage.js';
import { FINANCIAL_CONSTANTS, getMarginHealth, calculateMargin } from '../utils/constants.js';
import { formatCurrency, formatPercent, getProfitColor } from '../utils/format.js';

const SERVICES_STORAGE_KEY = 'cinmix_services_v1';
const DEALS_STORAGE_KEY = 'cinmix_deals_v1';
const FIXED_EXPENSES_KEY = 'cinmix_fixed_expenses_v1';
const VARIABLE_EXPENSES_KEY = 'cinmix_variable_expenses_v1';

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

function displayStatusFromNumbers(profit, margin, targetMargin = 40) {
  if (profit < 0) {
    return { label: 'خسارة', className: 'badPill', tooltip: 'خسارة فعلية (الربح سالب)' };
  }
  if (margin < targetMargin) {
    return { label: 'أقل من الهدف', className: 'warnPill', tooltip: `ربح موجود لكن أقل من الهدف (${targetMargin}%)` };
  }
  return { label: 'ضمن الهدف', className: 'goodPill', tooltip: `ضمن الهدف أو أعلى (≥${targetMargin}%)` };
}

function getProfitDisplayColor(profit) {
  return profit >= 0 ? '#4ade80' : '#ef4444';
}

function getMarginDisplayColor(profit, margin, targetMargin = 40) {
  if (profit < 0) return '#ef4444';
  if (margin < targetMargin) return '#fb923c';
  return '#4ade80';
}

function shiftMonth(current, diff) {
  if (!current || !/^\d{4}-\d{2}$/.test(current)) return current;
  const [y, m] = current.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  d.setMonth(d.getMonth() + diff);
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${yy}-${mm}`;
}

function getCurrentMonth() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [services, setServices] = useState([]);
  const [deals, setDeals] = useState([]);
  const [fixedExpenses, setFixedExpenses] = useState([]);
  const [variableExpenses, setVariableExpenses] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const loadedServices = getJSON(SERVICES_STORAGE_KEY, []);
    let loadedDeals = getJSON(DEALS_STORAGE_KEY, []);
    const loadedFixedExpenses = getJSON(FIXED_EXPENSES_KEY, []);
    const loadedVariableExpenses = getJSON(VARIABLE_EXPENSES_KEY, []);

    // Month normalization migration (no formula changes)
    let needsMigration = false;
    loadedDeals = loadedDeals.map((deal) => {
      const normalized = normalizeMonth(deal.date);
      if (normalized !== deal.date) {
        needsMigration = true;
        return { ...deal, date: normalized };
      }
      return deal;
    });
    if (needsMigration) setJSON(DEALS_STORAGE_KEY, loadedDeals);

    setServices(loadedServices);
    setDeals(loadedDeals);
    setFixedExpenses(loadedFixedExpenses);
    setVariableExpenses(loadedVariableExpenses);
  }, []);

  const getServiceById = (id) => services.find((s) => s.id === id);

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

  const filteredDeals = useMemo(
    () => deals.filter((deal) => normalizeMonth(deal.date) === selectedMonth),
    [deals, selectedMonth]
  );

  const fixedMonthlyExpenses = useMemo(
    () => fixedExpenses.reduce((sum, e) => sum + (Number(e.monthlyAmount) || 0), 0),
    [fixedExpenses]
  );

  const variableExpensesAmount = useMemo(() => {
    const filtered = variableExpenses.filter((e) => e.month === selectedMonth);
    return filtered.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [variableExpenses, selectedMonth]);

  const totalExpenses = fixedMonthlyExpenses + variableExpensesAmount;

  const kpis = useMemo(() => {
    let dealsRevenue = 0;
    let dealsCost = 0;

    filteredDeals.forEach((deal) => {
      const m = calculateDealMetrics(deal);
      dealsRevenue += m.totalRevenue;
      dealsCost += m.totalCost;
    });

    const grossProfit = dealsRevenue - dealsCost;
    const netProfit = grossProfit - totalExpenses;
    const margin = dealsRevenue > 0 ? (netProfit / dealsRevenue) * 100 : 0;

    return { dealsRevenue, dealsCost, totalExpenses, grossProfit, netProfit, margin };
  }, [filteredDeals, totalExpenses]);

  const targetMargin = FINANCIAL_CONSTANTS?.TARGET_MARGIN ?? 40;
  const marginHealth = getMarginHealth(kpis.margin);

  const totalCostsToCover = kpis.dealsCost + totalExpenses;
  const aboveOrBelowBreakEven = kpis.dealsRevenue - totalCostsToCover;

  const dealsWithMetrics = useMemo(
    () =>
      filteredDeals.map((deal) => ({
        ...deal,
        metrics: calculateDealMetrics(deal),
      })),
    [filteredDeals]
  );

  // Single, short insight (owner-friendly)
  const insight = useMemo(() => {
    if (kpis.dealsRevenue === 0) return 'لا يوجد مبيعات لهذا الشهر بعد.';
    if (kpis.netProfit <= 0) return 'تنبيه: صافي الربح سالب/صفر — راجع التسعير والمصاريف.';
    if (kpis.margin < targetMargin)
      return `أنت رابح، لكن الهامش ${kpis.margin.toFixed(1)}% أقل من الهدف ${targetMargin}%.`;
    return 'ممتاز: الهامش ضمن الهدف أو أعلى.';
  }, [kpis.dealsRevenue, kpis.netProfit, kpis.margin, targetMargin]);

  const smartAction = useMemo(() => {
    if (kpis.dealsRevenue === 0) {
      return { label: 'سجّل صفقة واحدة على الأقل لهذا الشهر', action: 'add_deal' };
    }

    if (kpis.netProfit <= 0) {
      return { label: 'ارفع الأسعار أو خفّض التكلفة فورًا', action: 'pricing' };
    }

    if (kpis.margin < targetMargin) {
      return { label: 'راجع التسعير — الهامش أقل من الهدف', action: 'pricing' };
    }

    if (dealsWithMetrics.some(d => d.metrics.margin < targetMargin)) {
      return { label: 'افتح الصفقات الضعيفة وراجعها', action: 'weak_deals' };
    }

    if (kpis.totalExpenses > kpis.dealsRevenue * 0.35) {
      return { label: 'المصروفات مرتفعة — راجع المصروفات', action: 'expenses' };
    }

    return { label: 'الوضع صحي — لا يوجد إجراء عاجل', action: 'none' };
  }, [
    kpis.dealsRevenue,
    kpis.netProfit,
    kpis.margin,
    kpis.totalExpenses,
    targetMargin,
    dealsWithMetrics
  ]);

  // UI labels (no formula changes)
  const marginUiLabel =
    kpis.dealsRevenue === 0
      ? 'لا يوجد مبيعات'
      : kpis.netProfit <= 0
      ? 'خسارة'
      : kpis.margin < targetMargin
      ? 'أقل من الهدف'
      : 'ضمن الهدف';

  const handleSmartAction = () => {
    switch (smartAction.action) {
      case 'pricing':
        navigate('/services');
        break;
      case 'expenses':
        navigate('/expenses');
        break;
      case 'weak_deals':
        setShowDetails(true);
        setTimeout(() => {
          document.getElementById('deals-health')?.scrollIntoView({behavior:'smooth', block:'start'});
        }, 150);
        break;
      case 'add_deal':
        navigate('/deals');
        break;
      case 'none':
      default:
        break;
    }
  };

  return (
    <div className="container">
      {/* Header */}
      <div className="page-header" style={{ alignItems: 'flex-end' }}>
        <div>
          <h1 className="page-title">لوحة التحكم</h1>
          <div style={{ color: 'var(--text-muted)', marginTop: 6, fontSize: 13 }}>
            نظرة سريعة لصاحب الشركة — بدون تعقيد
          </div>
        </div>

        <div className="month-selector">
          <label>الشهر:</label>
          <button className="btn-sm" onClick={() => setSelectedMonth(shiftMonth(selectedMonth, -1))}>←</button>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
          />
          <button className="btn-sm" onClick={() => setSelectedMonth(shiftMonth(selectedMonth, 1))}>→</button>
        </div>
      </div>

      {/* Top KPIs (4 cards) */}
      <div className="grid grid-cols-4">
        <div className="card card-stat">
          <div className="card-stat-label">صافي الربح</div>
          <div className="card-stat-value" style={{ color: getProfitColor(kpis.netProfit) }}>
            {formatCurrency(kpis.netProfit)}
          </div>
        </div>

        <div className="card card-stat">
          <div className="card-stat-label">الإيرادات</div>
          <div className="card-stat-value">{formatCurrency(kpis.dealsRevenue)}</div>
        </div>

        <div className="card card-stat">
          <div className="card-stat-label">المصروفات</div>
          <div className="card-stat-value">{formatCurrency(kpis.totalExpenses)}</div>
        </div>

        <div className="card card-stat">
          <div className="card-stat-label">هامش الربح</div>
          <div className="card-stat-value" style={{ color: marginHealth.color }}>
            {formatPercent(kpis.margin)}
          </div>
          <div style={{ marginTop: 6 }}>
            <span
              className={`statusPill ${
                kpis.netProfit <= 0 ? 'badPill' : kpis.margin < targetMargin ? 'warnPill' : 'goodPill'
              }`}
              title={`الهدف: ${targetMargin}%`}
            >
              {marginUiLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Single Insight */}
      <div className="card" style={{ marginTop: '16px' }}>
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>الرؤية</span>

          <button
            className="btn-sm"
            onClick={() => setShowDetails((v) => !v)}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
            }}
          >
            {showDetails ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}
          </button>
        </div>

        <div
          style={{
            padding: '14px 16px',
            background: 'rgba(0,0,0,0.25)',
            borderRadius: 10,
            border: '1px solid rgba(255,255,255,0.08)',
            lineHeight: 1.6,
            color: 'var(--text)',
          }}
        >
          {insight}
        </div>
      </div>

      {/* Smart Action */}
      <div className="card" style={{ marginTop: '16px' }}>
        <div className="card-header">الإجراء المقترح</div>

        <div
          style={{
            padding: '12px 14px',
            background: 'rgba(0,0,0,0.25)',
            borderRadius: 10,
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <button 
            className="btn-primary btn-full"
            onClick={handleSmartAction}
            disabled={smartAction.action === 'none'}
          >
            {smartAction.label}
          </button>
        </div>
      </div>

      {/* Details (Collapsed) */}
      {showDetails && (
        <>
          {/* Break-even (compact, 2 numbers max) */}
          <div className="grid grid-split-50-50" style={{ marginTop: '16px' }}>
            <div className="card">
              <div className="card-header">نقطة التعادل</div>

              <div
                style={{
                  padding: '14px 16px',
                  background: 'rgba(0,0,0,0.25)',
                  borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>الإيراد المطلوب للتعادل</div>
                  <div className="num" style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>
                    {formatCurrency(totalCostsToCover)}
                  </div>
                </div>

                <div style={{ textAlign: 'left' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                    {aboveOrBelowBreakEven < 0 ? 'تحت التعادل بـ' : 'فوق التعادل بـ'}
                  </div>
                  <div
                    className="num"
                    style={{
                      fontSize: 22,
                      fontWeight: 800,
                      marginTop: 6,
                      color: aboveOrBelowBreakEven < 0 ? '#fb923c' : '#4ade80',
                    }}
                  >
                    {formatCurrency(Math.abs(aboveOrBelowBreakEven))}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 10, color: 'var(--text-muted)', fontSize: 13 }}>
                إجمالي التكاليف = تكاليف الصفقات + المصروفات
              </div>
            </div>

            <div className="card">
              <div className="card-header">تكاليف الصفقات</div>
              <div className="card-stat-value">{formatCurrency(kpis.dealsCost)}</div>
              <div style={{ marginTop: 10, color: 'var(--text-muted)', fontSize: 13 }}>
                يساعدك تميّز بين مشكلة "تسعير" ومشكلة "مصاريف"
              </div>
            </div>
          </div>

          {/* Deals table */}
          <div className="card" style={{ marginTop: '16px' }} id="deals-health">
            <div className="card-header">صحة الصفقات ({dealsWithMetrics.length})</div>

            {dealsWithMetrics.length === 0 ? (
              <div className="table-empty">لا توجد صفقات في هذا الشهر</div>
            ) : (
              <div className="cm-tableWrap">
                <table className="cm-table dashboardDealsTable">
                  <thead>
                    <tr>
                      <th className="col-client">العميل</th>
                      <th className="col-num">الشهر</th>
                      <th className="col-num">الإيراد</th>
                      <th className="col-num">التكلفة</th>
                      <th className="col-num">الربح</th>
                      <th className="col-num">الهامش %</th>
                      <th className="col-status">الحالة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dealsWithMetrics.map((deal) => {
                      const { totalRevenue, totalCost, profit, margin } = deal.metrics;
                      const status = displayStatusFromNumbers(profit, margin, targetMargin);
                      const profitColor = getProfitDisplayColor(profit);
                      const marginColor = getMarginDisplayColor(profit, margin, targetMargin);

                      return (
                        <tr key={deal.id}>
                          <td className="col-client">{deal.clientName}</td>
                          <td className="col-num">{deal.date}</td>
                          <td className="col-num">{formatCurrency(totalRevenue)}</td>
                          <td className="col-num">{formatCurrency(totalCost)}</td>
                          <td className="col-num" style={{ color: profitColor, fontWeight: 700 }}>
                            {formatCurrency(profit)}
                          </td>
                          <td className="col-num" style={{ color: marginColor, fontWeight: 700 }}>
                            {margin.toFixed(2)}%
                          </td>
                          <td className="col-status">
                            <span className={`statusPill ${status.className}`} title={status.tooltip}>
                              {status.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}