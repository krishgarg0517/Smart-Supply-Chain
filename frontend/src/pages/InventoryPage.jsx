import React, { useState, useEffect } from 'react';
import {
  Boxes, PlusCircle, ArrowUpDown, History, ShieldAlert, CheckCircle2,
  AlertTriangle, Filter, RefreshCw
} from 'lucide-react';
import { inventoryAPI, productsAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const InventoryPage = () => {
  const { business } = useAuth();
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [activeView, setActiveView] = useState('inventory'); // inventory, transactions
  const [loading, setLoading] = useState(true);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [adjustType, setAdjustType] = useState('Stock Addition');
  const [adjustQty, setAdjustQty] = useState('10');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [msg, setMsg] = useState('');

  const fetchInventory = async () => {
    try {
      setLoading(true);
      const [sumRes, txnRes] = await Promise.all([
        inventoryAPI.getSummary(),
        inventoryAPI.getTransactions({ limit: 60 })
      ]);
      setSummary(sumRes.data);
      setTransactions(txnRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, [business?.id]);

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;
    try {
      await inventoryAPI.adjust({
        product_id: selectedProduct.id,
        transaction_type: adjustType,
        quantity: parseInt(adjustQty) || 0,
        notes: adjustNotes
      });
      setMsg(`Stock adjusted for ${selectedProduct.name}`);
      setShowAdjustModal(false);
      fetchInventory();
      setTimeout(() => setMsg(''), 3000);
    } catch (err) {
      alert('Adjustment failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  const currency = business?.currency || 'INR';

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Dynamic Inventory Management</h1>
          <p>Real-time stock ledger, transaction tracking and balance adjustments</p>
        </div>
        <div className="page-actions">
          <div style={{ display: 'flex', background: 'var(--slate-200)', padding: 3, borderRadius: 8 }}>
            <button
              onClick={() => setActiveView('inventory')}
              style={{
                background: activeView === 'inventory' ? '#ffffff' : 'transparent',
                color: activeView === 'inventory' ? 'var(--slate-900)' : 'var(--slate-600)',
                border: 'none',
                padding: '6px 14px',
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Live Balances
            </button>
            <button
              onClick={() => setActiveView('transactions')}
              style={{
                background: activeView === 'transactions' ? '#ffffff' : 'transparent',
                color: activeView === 'transactions' ? 'var(--slate-900)' : 'var(--slate-600)',
                border: 'none',
                padding: '6px 14px',
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Movement Ledger
            </button>
          </div>
        </div>
      </div>

      {msg && (
        <div style={{ background: 'var(--success-light)', color: 'var(--success-dark)', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontWeight: 600 }}>
          {msg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Total Inventory Qty</span>
            <Boxes size={18} color="var(--primary)" />
          </div>
          <div className="kpi-val">{summary?.total_quantity?.toLocaleString() || 0}</div>
          <span className="kpi-subtext">Units on hand</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Total Valuation</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#16a34a' }}>{currency}</span>
          </div>
          <div className="kpi-val">{currency} {summary?.total_valuation?.toLocaleString() || 0}</div>
          <span className="kpi-subtext">Based on cost price</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Low Stock Alerts</span>
            <AlertTriangle size={18} color="var(--warning)" />
          </div>
          <div className="kpi-val" style={{ color: summary?.low_stock_count > 0 ? '#b45309' : 'inherit' }}>
            {summary?.low_stock_count || 0}
          </div>
          <span className="kpi-subtext">Below safety reorder level</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Critical Stockouts</span>
            <ShieldAlert size={18} color="var(--danger)" />
          </div>
          <div className="kpi-val" style={{ color: summary?.critical_count > 0 ? '#b91c1c' : 'inherit' }}>
            {summary?.critical_count || 0}
          </div>
          <span className="kpi-subtext">Stock exhausted or below 50%</span>
        </div>
      </div>

      {/* Main View: Live Balances Table */}
      {activeView === 'inventory' ? (
        <div className="content-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Live Inventory Status</h2>
              <p className="card-subtitle">Transactions drive all stock increments and decrements automatically</p>
            </div>
          </div>

          <div className="table-responsive">
            <table className="saas-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Current Stock</th>
                  <th>Min Level</th>
                  <th>Valuation</th>
                  <th>Health Status</th>
                  <th>Risk Analysis</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {summary?.items && summary.items.length > 0 ? (
                  summary.items.map((it) => (
                    <tr key={it.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--slate-900)' }}>{it.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--slate-400)', fontFamily: 'var(--font-mono)' }}>
                          {it.sku} • {it.category}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 800, fontSize: 15, color: it.current_stock <= it.minimum_stock ? 'var(--danger)' : 'var(--slate-900)' }}>
                          {it.current_stock} {it.uom}
                        </span>
                      </td>
                      <td>{it.minimum_stock}</td>
                      <td>{currency} {it.total_value?.toLocaleString()}</td>
                      <td>
                        <span className={`badge ${
                          it.status === 'Critical' ? 'badge-critical' :
                          it.status === 'Low Stock' ? 'badge-low' :
                          it.status === 'Overstocked' ? 'badge-overstocked' : 'badge-healthy'
                        }`}>
                          {it.status}
                        </span>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--slate-500)', maxWidth: 260 }}>
                        {it.risk_reason}
                      </td>
                      <td>
                        <button
                          className="btn-secondary"
                          style={{ padding: '6px 12px', fontSize: 12 }}
                          onClick={() => {
                            setSelectedProduct(it);
                            setShowAdjustModal(true);
                          }}
                        >
                          Adjust
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--slate-400)' }}>
                      No inventory items found. Add products to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Movement Ledger View */
        <div className="content-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Stock Movement Audit Trail</h2>
              <p className="card-subtitle">Every automated sale deduction, PO receipt and manual adjustment</p>
            </div>
          </div>

          <div className="table-responsive">
            <table className="saas-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Product</th>
                  <th>Transaction Type</th>
                  <th>Quantity Delta</th>
                  <th>Balance Before</th>
                  <th>Balance After</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length > 0 ? (
                  transactions.map((t) => {
                    const isPositive = t.quantity > 0;
                    return (
                      <tr key={t.id}>
                        <td style={{ fontSize: 12, color: 'var(--slate-500)' }}>
                          {new Date(t.created_at).toLocaleString()}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{t.product_name}</div>
                          <div style={{ fontSize: 11, color: 'var(--slate-400)' }}>{t.sku}</div>
                        </td>
                        <td>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: 600,
                            background: t.transaction_type === 'Sale' ? '#fee2e2' :
                                        t.transaction_type === 'Purchase Received' ? '#d1fae5' : '#f1f5f9',
                            color: t.transaction_type === 'Sale' ? '#991b1b' :
                                   t.transaction_type === 'Purchase Received' ? '#065f46' : '#334155'
                          }}>
                            {t.transaction_type}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontWeight: 700, color: isPositive ? 'var(--success)' : 'var(--danger)' }}>
                            {isPositive ? `+${t.quantity}` : t.quantity}
                          </span>
                        </td>
                        <td>{t.stock_before}</td>
                        <td style={{ fontWeight: 700 }}>{t.stock_after}</td>
                        <td style={{ fontSize: 12, color: 'var(--slate-400)', fontFamily: 'var(--font-mono)' }}>
                          {t.reference_id || 'N/A'}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--slate-400)' }}>
                      No inventory transactions recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {showAdjustModal && selectedProduct && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h2 className="modal-title">Adjust Inventory Stock</h2>
              <button onClick={() => setShowAdjustModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            <div style={{ marginBottom: 16, padding: 12, background: 'var(--slate-50)', borderRadius: 8 }}>
              <div style={{ fontWeight: 700 }}>{selectedProduct.name}</div>
              <div style={{ fontSize: 12, color: 'var(--slate-500)' }}>Current Stock: {selectedProduct.current_stock} {selectedProduct.uom}</div>
            </div>

            <form onSubmit={handleAdjustSubmit}>
              <div className="form-group">
                <label className="form-label">Adjustment Type</label>
                <select
                  className="form-input"
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value)}
                >
                  <option value="Stock Addition">Stock Addition (+)</option>
                  <option value="Damaged Stock">Damaged Stock (-)</option>
                  <option value="Returned Stock">Customer Return (+)</option>
                  <option value="Stock Adjustment">General Adjustment</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Quantity</label>
                <input
                  type="number"
                  className="form-input"
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Reason / Notes</label>
                <textarea
                  className="form-input"
                  rows={3}
                  placeholder="e.g. Warehouse count discrepancy or warehouse restock"
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowAdjustModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Confirm Adjustment</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
