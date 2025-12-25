import React, { useState, useEffect } from 'react';
import { getJSON, setJSON } from '../ui/storage.js';
import { formatCurrency } from '../utils/format.js';

const FIXED_EXPENSES_KEY = 'cinmix_fixed_expenses_v1';
const VARIABLE_EXPENSES_KEY = 'cinmix_variable_expenses_v1';

function Expenses() {
  const [activeTab, setActiveTab] = useState('fixed');
  const [fixedExpenses, setFixedExpenses] = useState([]);
  const [variableExpenses, setVariableExpenses] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());

  const [fixedForm, setFixedForm] = useState({
    description: '',
    monthlyAmount: '',
  });

  const [variableForm, setVariableForm] = useState({
    description: '',
    amount: '',
    month: getCurrentMonth(),
  });

  useEffect(() => {
    const loadedFixed = getJSON(FIXED_EXPENSES_KEY, []);
    const loadedVariable = getJSON(VARIABLE_EXPENSES_KEY, []);
    setFixedExpenses(loadedFixed);
    setVariableExpenses(loadedVariable);
  }, []);

  useEffect(() => {
    setVariableForm((prev) => ({ ...prev, month: selectedMonth }));
  }, [selectedMonth]);

  function getCurrentMonth() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }

  const handleAddFixed = () => {
    if (!fixedForm.description.trim()) {
      alert('يرجى إدخال وصف المصروف');
      return;
    }
    if (!fixedForm.monthlyAmount || parseFloat(fixedForm.monthlyAmount) <= 0) {
      alert('يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }

    const newExpense = {
      id: Date.now().toString(),
      description: fixedForm.description.trim(),
      monthlyAmount: parseFloat(fixedForm.monthlyAmount),
      createdAt: new Date().toISOString(),
    };

    const updated = [...fixedExpenses, newExpense];
    setFixedExpenses(updated);
    setJSON(FIXED_EXPENSES_KEY, updated);

    setFixedForm({ description: '', monthlyAmount: '' });
  };

  const handleDeleteFixed = (id) => {
    if (confirm('هل أنت متأكد من حذف هذا المصروف الثابت؟')) {
      const updated = fixedExpenses.filter((e) => e.id !== id);
      setFixedExpenses(updated);
      setJSON(FIXED_EXPENSES_KEY, updated);
    }
  };

  const handleAddVariable = () => {
    if (!variableForm.description.trim()) {
      alert('يرجى إدخال وصف المصروف');
      return;
    }
    if (!variableForm.amount || parseFloat(variableForm.amount) <= 0) {
      alert('يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }
    if (!variableForm.month) {
      alert('يرجى اختيار الشهر');
      return;
    }

    const newExpense = {
      id: Date.now().toString(),
      description: variableForm.description.trim(),
      amount: parseFloat(variableForm.amount),
      month: variableForm.month,
      createdAt: new Date().toISOString(),
    };

    const updated = [...variableExpenses, newExpense];
    setVariableExpenses(updated);
    setJSON(VARIABLE_EXPENSES_KEY, updated);

    setVariableForm({
      description: '',
      amount: '',
      month: selectedMonth,
    });
  };

  const handleDeleteVariable = (id) => {
    if (confirm('هل أنت متأكد من حذف هذا المصروف المتغير؟')) {
      const updated = variableExpenses.filter((e) => e.id !== id);
      setVariableExpenses(updated);
      setJSON(VARIABLE_EXPENSES_KEY, updated);
    }
  };

  const totalFixedMonthly = fixedExpenses.reduce(
    (sum, expense) => sum + expense.monthlyAmount,
    0
  );

  const filteredVariableExpenses = variableExpenses.filter(
    (expense) => expense.month === selectedMonth
  );

  const totalVariableForMonth = filteredVariableExpenses.reduce(
    (sum, expense) => sum + expense.amount,
    0
  );

  return (
    <div className="container">
      <div className="row">
        <div className="col-12">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '20px',
            }}
          >
            <h1 className="h1" style={{ margin: 0 }}>
              المصروفات
            </h1>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <label style={{ margin: 0, fontSize: '14px' }}>الشهر:</label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                style={{ width: 'auto', padding: '8px 12px' }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="row">
        <div className="col-12">
          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
            <button
              onClick={() => setActiveTab('fixed')}
              style={{
                background: activeTab === 'fixed' ? '#2a2a2a' : '#1a1a1a',
                borderRadius: '20px',
              }}
            >
              ثابتة شهرية
            </button>
            <button
              onClick={() => setActiveTab('variable')}
              style={{
                background: activeTab === 'variable' ? '#2a2a2a' : '#1a1a1a',
                borderRadius: '20px',
              }}
            >
              متغيرة
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'fixed' && (
        <>
          <div className="row">
            <div className="col-12">
              <div className="card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '16px',
                  }}
                >
                  <div>
                    <div className="muted">إجمالي المصروفات الثابتة الشهرية</div>
                    <div className="big num">{formatCurrency(totalFixedMonthly)}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="row">
            <div className="col-4">
              <div className="card">
                <h2 className="h1">إضافة مصروف ثابت</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <label>الوصف</label>
                    <input
                      type="text"
                      placeholder="مثال: إيجار المكتب"
                      value={fixedForm.description}
                      onChange={(e) =>
                        setFixedForm({ ...fixedForm, description: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label>المبلغ الشهري</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={fixedForm.monthlyAmount}
                      onChange={(e) =>
                        setFixedForm({ ...fixedForm, monthlyAmount: e.target.value })
                      }
                      min="0"
                      step="0.01"
                    />
                  </div>
                  <button onClick={handleAddFixed}>إضافة مصروف</button>
                </div>
              </div>
            </div>

            <div className="col-8">
              <div className="card">
                <h2 className="h1">المصروفات الثابتة الشهرية ({fixedExpenses.length})</h2>
                {fixedExpenses.length === 0 ? (
                  <div style={{ textAlign: 'center', color: '#666', padding: '40px 0' }}>
                    لا توجد مصروفات ثابتة بعد
                  </div>
                ) : (
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th className="text-cell">الوصف</th>
                          <th className="num-cell">المبلغ الشهري</th>
                          <th className="center-cell">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fixedExpenses.map((expense) => (
                          <tr key={expense.id}>
                            <td className="text-cell">{expense.description}</td>
                            <td className="num-cell">{formatCurrency(expense.monthlyAmount)}</td>
                            <td className="center-cell">
                              <div className="table-actions">
                                <button
                                  onClick={() => handleDeleteFixed(expense.id)}
                                  className="table-btn table-btn-delete"
                                >
                                  حذف
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {activeTab === 'variable' && (
        <>
          <div className="row">
            <div className="col-12">
              <div className="card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '16px',
                  }}
                >
                  <div>
                    <div className="muted">
                      إجمالي المصروفات المتغيرة لشهر{' '}
                      <span className="num">{selectedMonth}</span>
                    </div>
                    <div className="big num">{formatCurrency(totalVariableForMonth)}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="row">
            <div className="col-4">
              <div className="card">
                <h2 className="h1">إضافة مصروف متغير</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <label>الوصف</label>
                    <input
                      type="text"
                      placeholder="مثال: حملة تسويقية"
                      value={variableForm.description}
                      onChange={(e) =>
                        setVariableForm({ ...variableForm, description: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label>المبلغ</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={variableForm.amount}
                      onChange={(e) =>
                        setVariableForm({ ...variableForm, amount: e.target.value })
                      }
                      min="0"
                      step="0.01"
                    />
                  </div>
                  <div>
                    <label>الشهر</label>
                    <input
                      type="month"
                      value={variableForm.month}
                      onChange={(e) =>
                        setVariableForm({ ...variableForm, month: e.target.value })
                      }
                    />
                  </div>
                  <button onClick={handleAddVariable}>إضافة مصروف</button>
                </div>
              </div>
            </div>

            <div className="col-8">
              <div className="card">
                <h2 className="h1">
                  المصروفات المتغيرة لشهر <span className="num">{selectedMonth}</span> (
                  {filteredVariableExpenses.length})
                </h2>
                {filteredVariableExpenses.length === 0 ? (
                  <div style={{ textAlign: 'center', color: '#666', padding: '40px 0' }}>
                    لا توجد مصروفات متغيرة في هذا الشهر
                  </div>
                ) : (
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th className="text-cell">الوصف</th>
                          <th className="num-cell">المبلغ</th>
                          <th className="center-cell">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredVariableExpenses.map((expense) => (
                          <tr key={expense.id}>
                            <td className="text-cell">{expense.description}</td>
                            <td className="num-cell">{formatCurrency(expense.amount)}</td>
                            <td className="center-cell">
                              <div className="table-actions">
                                <button
                                  onClick={() => handleDeleteVariable(expense.id)}
                                  className="table-btn table-btn-delete"
                                >
                                  حذف
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default Expenses;