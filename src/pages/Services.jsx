import React, { useState, useEffect } from 'react';
import { getJSON, setJSON } from '../ui/storage.js';
import { FINANCIAL_CONSTANTS } from '../utils/constants.js';
import { formatCurrency, formatPercent, getMarginColor } from '../utils/format.js';

const STORAGE_KEY = 'cinmix_services_v1';

function Services() {
  const [services, setServices] = useState([]);
  const [formData, setFormData] = useState({
    id: null,
    name: '',
    billingType: 'monthly',
    internalCost: '',
    suggestedPrice: '',
    targetMargin: FINANCIAL_CONSTANTS.TARGET_MARGIN,
  });
  const [editMode, setEditMode] = useState(false);

  useEffect(() => {
    const loaded = getJSON(STORAGE_KEY, []);
    setServices(loaded);
  }, []);

  const saveServices = (updatedServices) => {
    setServices(updatedServices);
    setJSON(STORAGE_KEY, updatedServices);
  };

  const calculateMinPrice = (cost, margin) => {
    if (!cost || !margin) return 0;
    const costNum = parseFloat(cost);
    const marginNum = parseFloat(margin);
    if (marginNum >= 100) return costNum;
    return costNum / (1 - marginNum / 100);
  };

  const calculateMargin = (price, cost) => {
    if (!price || !cost) return 0;
    const priceNum = parseFloat(price);
    const costNum = parseFloat(cost);
    if (priceNum <= 0) return 0;
    return ((priceNum - costNum) / priceNum) * 100;
  };

  const minPrice = calculateMinPrice(formData.internalCost, formData.targetMargin);
  const actualMargin = calculateMargin(formData.suggestedPrice, formData.internalCost);

  const handleInputChange = (field, value) => {
    setFormData({ ...formData, [field]: value });
  };

  const handleAdd = () => {
    if (!formData.name.trim()) {
      alert('يرجى إدخال اسم الخدمة');
      return;
    }
    if (!formData.internalCost || parseFloat(formData.internalCost) < 0) {
      alert('يرجى إدخال تكلفة داخلية صحيحة');
      return;
    }
    if (!formData.suggestedPrice || parseFloat(formData.suggestedPrice) <= 0) {
      alert('يرجى إدخال سعر مقترح صحيح');
      return;
    }

    const newService = {
      id: editMode ? formData.id : Date.now().toString(),
      name: formData.name.trim(),
      billingType: formData.billingType,
      internalCost: parseFloat(formData.internalCost),
      suggestedPrice: parseFloat(formData.suggestedPrice),
      createdAt: editMode ? formData.createdAt : new Date().toISOString(),
    };

    if (editMode) {
      const updated = services.map((s) => (s.id === formData.id ? newService : s));
      saveServices(updated);
      setEditMode(false);
    } else {
      saveServices([...services, newService]);
    }

    handleClear();
  };

  const handleClear = () => {
    setFormData({
      id: null,
      name: '',
      billingType: 'monthly',
      internalCost: '',
      suggestedPrice: '',
      targetMargin: FINANCIAL_CONSTANTS.TARGET_MARGIN,
    });
    setEditMode(false);
  };

  const handleEdit = (service) => {
    setFormData({
      id: service.id,
      name: service.name,
      billingType: service.billingType,
      internalCost: service.internalCost.toString(),
      suggestedPrice: service.suggestedPrice.toString(),
      targetMargin: FINANCIAL_CONSTANTS.TARGET_MARGIN,
      createdAt: service.createdAt,
    });
    setEditMode(true);
  };

  const handleDelete = (id) => {
    if (confirm('هل أنت متأكد من حذف هذه الخدمة؟')) {
      const updated = services.filter((s) => s.id !== id);
      saveServices(updated);
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <h1 className="page-title">الخدمات</h1>
      </div>

      <div className="grid grid-split-33-67">
        <div className="card">
          <h3 className="card-header">{editMode ? 'تعديل الخدمة' : 'إضافة خدمة'}</h3>
          
          <div className="form-group">
            <label>اسم الخدمة</label>
            <input
              type="text"
              placeholder="مثال: تطوير موقع"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>نوع الفوترة</label>
            <div className="btn-toggle-group">
              <button
                className={`btn-toggle ${formData.billingType === 'monthly' ? 'active' : ''}`}
                onClick={() => handleInputChange('billingType', 'monthly')}
              >
                شهري
              </button>
              <button
                className={`btn-toggle ${formData.billingType === 'one-time' ? 'active' : ''}`}
                onClick={() => handleInputChange('billingType', 'one-time')}
              >
                مرة واحدة
              </button>
            </div>
          </div>

          <div className="form-group">
            <label>التكلفة الداخلية</label>
            <input
              type="number"
              placeholder="0"
              value={formData.internalCost}
              onChange={(e) => handleInputChange('internalCost', e.target.value)}
              min="0"
              step="0.01"
            />
          </div>

          <div className="form-group">
            <label>هامش الربح المستهدف %</label>
            <input
              type="number"
              placeholder="40"
              value={formData.targetMargin}
              onChange={(e) => handleInputChange('targetMargin', e.target.value)}
              min="0"
              max="99"
            />
          </div>

          <div className="form-group">
            <label>الحد الأدنى للسعر (محسوب)</label>
            <input
              type="text"
              className="input-readonly num"
              value={formatCurrency(minPrice)}
              readOnly
            />
          </div>

          <div className="form-group">
            <label>السعر المقترح</label>
            <input
              type="number"
              placeholder="0"
              value={formData.suggestedPrice}
              onChange={(e) => handleInputChange('suggestedPrice', e.target.value)}
              min="0"
              step="0.01"
            />
          </div>

          <div className="form-group">
            <label>هامش الربح الفعلي %</label>
            <input
              type="text"
              className="input-readonly num"
              style={{ color: getMarginColor(actualMargin) }}
              value={formatPercent(actualMargin)}
              readOnly
            />
          </div>

          <div className="btn-group">
            <button onClick={handleAdd} className="btn-primary">
              {editMode ? 'حفظ التعديلات' : 'إضافة خدمة'}
            </button>
            <button onClick={handleClear}>
              إلغاء
            </button>
          </div>
        </div>

        <div className="card">
          <h3 className="card-header">جميع الخدمات ({services.length})</h3>
          {services.length === 0 ? (
            <div className="table-empty">لا توجد خدمات بعد</div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>الخدمة</th>
                    <th>النوع</th>
                    <th className="col-number">التكلفة</th>
                    <th className="col-number">السعر</th>
                    <th className="col-number">الحد الأدنى</th>
                    <th className="col-number">الهامش %</th>
                    <th className="col-actions">إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((service) => {
                    const margin = calculateMargin(service.suggestedPrice, service.internalCost);
                    const minPriceCalc = calculateMinPrice(service.internalCost, FINANCIAL_CONSTANTS.TARGET_MARGIN);
                    return (
                      <tr key={service.id}>
                        <td>{service.name}</td>
                        <td>{service.billingType === 'monthly' ? 'شهري' : 'مرة واحدة'}</td>
                        <td className="col-number">{formatCurrency(service.internalCost)}</td>
                        <td className="col-number">{formatCurrency(service.suggestedPrice)}</td>
                        <td className="col-number">{formatCurrency(minPriceCalc)}</td>
                        <td className="col-number" style={{ color: getMarginColor(margin), fontWeight: '600' }}>
                          {formatPercent(margin)}
                        </td>
                        <td className="col-actions">
                          <div className="btn-group">
                            <button onClick={() => handleEdit(service)} className="btn-sm">
                              تعديل
                            </button>
                            <button onClick={() => handleDelete(service.id)} className="btn-sm btn-danger">
                              حذف
                            </button>
                          </div>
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
    </div>
  );
}

export default Services;