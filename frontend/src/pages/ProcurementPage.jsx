import React, { useState, useEffect } from 'react';
import {
  Cpu, ShoppingBag, ArrowRight, ShieldAlert, CheckCircle2,
  Clock, DollarSign, Filter, RefreshCw
} from 'lucide-react';
import { procurementAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const ProcurementPage = ({ onNavigate }) => {
  const { business } = useAuth();
  const [recommendations, setRecommendations] = useState([]);
  const [stats, setStats] = useState({});
  const [onlyNeeded, setOnlyNeeded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showPOModal, setShowPOModal] = useState(false);
  const [activeRec, setActiveRec] = useState(null);
  const [orderQty, setOrderQty] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [deliveryDays, setDeliveryDays] = useState('3');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState('');

  const fetchRecommendations = async () => {
    try {
      setLoading(true);
      const res = await procurementAPI.getRecommendations(onlyNeeded);
      setRecommendations(res.data.recommendations);
      setStats({
        totalAnalyzed: res.data.total_analyzed,
        needingReorder: res.data.items_needing_reorder,
        estimatedSpend: res.data.estimated_procurement_spend
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommendations();
  }, [onlyNeeded, business?.id]);

  const handleOpenPOModal = (rec) => {
    setActiveRec(rec);
    setOrderQty(rec.recommended_purchase_quantity || rec.target_stock_level - rec.current_stock);
    setUnitPrice(rec.unit_cost || 0);
    setDeliveryDays(rec.recommended_supplier?.delivery_days || 3);
    setNotes(`Replenishment order for ${rec.product_name}`);
    setShowPOModal(true);
  };

  const handleCreatePO = async (e) => {
    e.preventDefault();
    if (!activeRec?.recommended_supplier?.id) {
      alert('Cannot create PO: No supplier assigned. Please add or map a supplier to this product first.');
      return;
    }
    try {
      const res = await procurementAPI.createPOFromRec({
        product_id: activeRec.product_id,
        supplier_id: activeRec.recommended_supplier.id,
        purchase_quantity: parseInt(orderQty),
        unit_price: parseFloat(unitPrice),
        expected_delivery_days: parseInt(deliveryDays),
        notes
      });
      setMsg(res.data.message);
      setShowPOModal(false);
      fetchRecommendations();
      setTimeout(() => setMsg(''), 4000);
    } catch (err) {
      alert('Failed to generate PO: ' + (err.response?.data?.detail || err.message));
    }
  };

  const currency = business?.currency || 'INR';

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Smart Procurement & Replenishment</h1>
          <p>AI calculated reorder points, safety stock buffers and incoming PO deduplication</p>
        </div>
        <div className="page-actions">
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={onlyNeeded}
              onChange={(e) => setOnlyNeeded(e.target.checked)}
            />
            Show only low stock items
          </label>
        </div>
      </div>

      {msg && (
        <div style={{ background: 'var(--success-light)', color: 'var(--success-dark)', padding: '12px 18px', borderRadius: 8, marginBottom: 16, fontWeight: 600 }}>
          {msg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Items Analyzed</span>
            <Cpu size={18} color="var(--primary)" />
          </div>
          <div className="kpi-val">{stats.totalAnalyzed || 0}</div>
          <span className="kpi-subtext">Active catalog SKUs</span>
        </div>

        <div className="kpi-card-saas" style={{ borderColor: stats.needingReorder > 0 ? '#fde68a' : 'var(--slate-200)' }}>
          <div className="kpi-top">
            <span className="kpi-label" style={{ color: stats.needingReorder > 0 ? '#b45309' : 'var(--slate-500)' }}>
              Reorder Needed
            </span>
            <ShieldAlert size={18} color="var(--warning)" />
          </div>
          <div className="kpi-val" style={{ color: stats.needingReorder > 0 ? '#b45309' : 'inherit' }}>
            {stats.needingReorder || 0}
          </div>
          <span className="kpi-subtext">Stock below reorder point</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Estimated Spend</span>
            <DollarSign size={18} color="#16a34a" />
          </div>
          <div className="kpi-val">{currency} {stats.estimatedSpend?.toLocaleString() || 0}</div>
          <span className="kpi-subtext">Optimal restock investment</span>
        </div>
      </div>

      {/* Recommendations Table */}
      <div className="content-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Intelligent Replenishment Matrix</h2>
            <p className="card-subtitle">
              Reorder Point = (Lead Time Demand + Safety Stock). Factors incoming POs to prevent duplicate orders.
            </p>
          </div>
        </div>

        <div className="table-responsive">
          <table className="saas-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Stock (Live + Incoming)</th>
                <th>Reorder Point</th>
                <th>Days to Stockout</th>
                <th>Recommended Purchase</th>
                <th>Preferred Supplier</th>
                <th>Est. Cost</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--slate-400)' }}>
                    Running procurement formulas...
                  </td>
                </tr>
              ) : recommendations.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--slate-400)' }}>
                    No products found. Add products to catalog.
                  </td>
                </tr>
              ) : (
                recommendations.map((rec) => {
                  const needsOrder = rec.recommended_purchase_quantity > 0;
                  return (
                    <tr key={rec.product_id} style={{ background: needsOrder ? '#fffdf7' : 'transparent' }}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--slate-900)' }}>{rec.product_name}</div>
                        <div style={{ fontSize: 11, color: 'var(--slate-400)' }}>{rec.sku} • {rec.category}</div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 700 }}>{rec.current_stock}</span>
                        {rec.incoming_stock > 0 && (
                          <span style={{ fontSize: 11, color: '#8b5cf6', marginLeft: 4, fontWeight: 600 }}>
                            (+{rec.incoming_stock} incoming)
                          </span>
                        )}
                      </td>
                      <td>
                        <span style={{ fontWeight: 600 }}>{rec.reorder_point}</span>
                        <div style={{ fontSize: 10, color: 'var(--slate-400)' }}>Lead: {rec.lead_time_days}d | Buffer: {rec.safety_stock}</div>
                      </td>
                      <td>
                        <span style={{
                          fontWeight: 700,
                          color: rec.days_until_stockout < 5 ? 'var(--danger)' :
                                 rec.days_until_stockout < 14 ? 'var(--warning)' : 'var(--slate-700)'
                        }}>
                          {rec.days_until_stockout < 365 ? `${rec.days_until_stockout} days` : '365+ days'}
                        </span>
                      </td>
                      <td>
                        {needsOrder ? (
                          <span style={{ fontWeight: 800, color: 'var(--primary)', fontSize: 15 }}>
                            +{rec.recommended_purchase_quantity}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--success)', fontWeight: 600, fontSize: 13 }}>
                            Sufficient
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{rec.recommended_supplier?.name || 'No supplier'}</div>
                        {rec.recommended_supplier?.rating && (
                          <div style={{ fontSize: 11, color: '#f59e0b' }}>★ {rec.recommended_supplier.rating}</div>
                        )}
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {currency} {rec.estimated_total_cost?.toLocaleString()}
                      </td>
                      <td>
                        {needsOrder && (
                          <button
                            className="btn-primary"
                            style={{ padding: '6px 12px', fontSize: 12 }}
                            onClick={() => handleOpenPOModal(rec)}
                          >
                            Create PO
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PO Creation Modal */}
      {showPOModal && activeRec && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">Generate Purchase Order</h2>
              <button onClick={() => setShowPOModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            <div style={{ padding: 14, background: 'var(--slate-50)', borderRadius: 8, marginBottom: 16 }}>
              <div style={{ fontWeight: 700 }}>{activeRec.product_name}</div>
              <div style={{ fontSize: 12, color: 'var(--slate-600)' }}>
                Supplier: <b>{activeRec.recommended_supplier?.name}</b>
              </div>
            </div>

            <form onSubmit={handleCreatePO}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Order Quantity</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={orderQty}
                    onChange={(e) => setOrderQty(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Unit Price ({currency})</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Expected Delivery Days</label>
                <input
                  type="number"
                  className="form-input"
                  value={deliveryDays}
                  onChange={(e) => setDeliveryDays(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Notes</label>
                <input
                  type="text"
                  className="form-input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div style={{ padding: 12, background: '#eff6ff', borderRadius: 8, margin: '16px 0', display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>Total PO Amount:</span>
                <span style={{ color: 'var(--primary)' }}>
                  {currency} {((parseInt(orderQty) || 0) * (parseFloat(unitPrice) || 0)).toLocaleString()}
                </span>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowPOModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Generate Purchase Order</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
