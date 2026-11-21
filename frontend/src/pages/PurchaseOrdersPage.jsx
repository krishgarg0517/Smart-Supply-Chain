import React, { useState, useEffect } from 'react';
import {
  ShoppingBag, Plus, CheckCircle, PackageCheck, Truck, Clock,
  DollarSign, AlertCircle, FileText, XCircle
} from 'lucide-react';
import { purchaseOrdersAPI, suppliersAPI, productsAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const PurchaseOrdersPage = () => {
  const { business } = useAuth();
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [activePO, setActivePO] = useState(null);
  const [receiveInputs, setReceiveInputs] = useState({});
  const [msg, setMsg] = useState('');

  // Create Form State
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [orderQuantity, setOrderQuantity] = useState('20');
  const [unitPrice, setUnitPrice] = useState('500');
  const [notes, setNotes] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [poRes, sRes, pRes] = await Promise.all([
        purchaseOrdersAPI.getAll(),
        suppliersAPI.getAll(),
        productsAPI.getAll()
      ]);
      setOrders(poRes.data);
      setSuppliers(sRes.data);
      setProducts(pRes.data);
      if (sRes.data.length > 0 && !selectedSupplierId) setSelectedSupplierId(sRes.data[0].id);
      if (pRes.data.length > 0 && !selectedProductId) {
        setSelectedProductId(pRes.data[0].id);
        setUnitPrice(pRes.data[0].cost_price);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [business?.id]);

  const handleProductSelect = (pId) => {
    setSelectedProductId(pId);
    const prod = products.find(p => String(p.id) === String(pId));
    if (prod) setUnitPrice(prod.cost_price);
  };

  const handleCreatePO = async (e) => {
    e.preventDefault();
    try {
      await purchaseOrdersAPI.create({
        supplier_id: parseInt(selectedSupplierId),
        items: [
          {
            product_id: parseInt(selectedProductId),
            quantity_ordered: parseInt(orderQuantity),
            unit_price: parseFloat(unitPrice)
          }
        ],
        notes
      });
      setMsg('Purchase order created in Draft status.');
      setShowCreateModal(false);
      fetchData();
      setTimeout(() => setMsg(''), 4000);
    } catch (err) {
      alert('Failed to create PO: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleStatusUpdate = async (poId, nextStatus) => {
    try {
      await purchaseOrdersAPI.updateStatus(poId, nextStatus);
      setMsg(`PO status updated to ${nextStatus}`);
      fetchData();
      setTimeout(() => setMsg(''), 4000);
    } catch (err) {
      alert('Status update failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleOpenReceive = (po) => {
    setActivePO(po);
    const initialInputs = {};
    po.items?.forEach(it => {
      const remaining = it.quantity_ordered - it.quantity_received;
      initialInputs[it.id] = remaining > 0 ? remaining : 0;
    });
    setReceiveInputs(initialInputs);
    setShowReceiveModal(true);
  };

  const handleReceiveGoods = async (e) => {
    e.preventDefault();
    if (!activePO) return;
    try {
      const itemsPayload = Object.entries(receiveInputs).map(([itemId, qty]) => ({
        item_id: parseInt(itemId),
        quantity_received: parseInt(qty) || 0
      })).filter(i => i.quantity_received > 0);

      if (itemsPayload.length === 0) {
        alert('Please enter a quantity greater than 0 to receive.');
        return;
      }

      const res = await purchaseOrdersAPI.receiveGoods(activePO.id, {
        received_items: itemsPayload,
        notes: 'Warehouse receiving slip'
      });
      setMsg(res.data.message);
      setShowReceiveModal(false);
      fetchData();
      setTimeout(() => setMsg(''), 4000);
    } catch (err) {
      alert('Receiving failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  const currency = business?.currency || 'INR';

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Purchase Order & Receiving Workflow</h1>
          <p>End-to-end procurement lifecycle from Approval and Ordering to automated Goods Receipt</p>
        </div>
        <div className="page-actions">
          <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={16} /> Create Purchase Order
          </button>
        </div>
      </div>

      {msg && (
        <div style={{ background: 'var(--success-light)', color: 'var(--success-dark)', padding: '12px 18px', borderRadius: 8, marginBottom: 16, fontWeight: 600 }}>
          {msg}
        </div>
      )}

      {/* PO Table */}
      <div className="content-card">
        <div className="table-responsive">
          <table className="saas-table">
            <thead>
              <tr>
                <th>PO Number</th>
                <th>Supplier</th>
                <th>Items Ordered</th>
                <th>Total Value</th>
                <th>Status</th>
                <th>Fulfillment</th>
                <th>Lifecycle Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 40, color: 'var(--slate-400)' }}>
                    Loading purchase orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <ShoppingBag size={36} className="empty-state-icon" />
                      <div className="empty-state-title">No purchase orders found</div>
                      <div className="empty-state-desc">
                        Create purchase orders manually or convert AI procurement recommendations into approved orders.
                      </div>
                      <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
                        <Plus size={15} /> Create First PO
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                orders.map((po) => {
                  const totalOrd = po.items?.reduce((s, i) => s + i.quantity_ordered, 0) || 0;
                  const totalRecv = po.items?.reduce((s, i) => s + i.quantity_received, 0) || 0;
                  return (
                    <tr key={po.id}>
                      <td style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{po.po_number}</td>
                      <td><b>{po.supplier_name}</b></td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          {po.items?.map((it, i) => (
                            <span key={i} style={{ fontSize: 13 }}>
                              {it.quantity_ordered}x {it.product_name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td style={{ fontWeight: 700 }}>{currency} {po.total_amount?.toLocaleString()}</td>
                      <td>
                        <span className={`badge ${
                          po.status === 'Received' ? 'badge-healthy' :
                          po.status === 'Partially Received' ? 'badge-low' :
                          po.status === 'Ordered' ? 'badge-ordered' :
                          po.status === 'Approved' ? 'badge-overstocked' : 'badge-draft'
                        }`}>
                          {po.status}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: 13, fontWeight: 600 }}>
                          {totalRecv} / {totalOrd} Units
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {po.status === 'Draft' && (
                            <button
                              className="btn-secondary"
                              style={{ padding: '4px 10px', fontSize: 12 }}
                              onClick={() => handleStatusUpdate(po.id, 'Approved')}
                            >
                              Approve
                            </button>
                          )}

                          {po.status === 'Approved' && (
                            <button
                              className="btn-primary"
                              style={{ padding: '4px 10px', fontSize: 12 }}
                              onClick={() => handleStatusUpdate(po.id, 'Ordered')}
                            >
                              Mark Ordered
                            </button>
                          )}

                          {(po.status === 'Ordered' || po.status === 'Partially Received') && (
                            <button
                              className="btn-primary"
                              style={{ padding: '5px 12px', fontSize: 12, background: '#059669' }}
                              onClick={() => handleOpenReceive(po)}
                            >
                              <PackageCheck size={14} /> Receive Goods
                            </button>
                          )}

                          {po.status !== 'Received' && po.status !== 'Cancelled' && (
                            <button
                              className="btn-danger"
                              style={{ padding: '4px 8px', fontSize: 11 }}
                              onClick={() => handleStatusUpdate(po.id, 'Cancelled')}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create PO Modal */}
      {showCreateModal && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">Create Purchase Order</h2>
              <button onClick={() => setShowCreateModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            <form onSubmit={handleCreatePO}>
              <div className="form-group">
                <label className="form-label">Select Vendor / Supplier *</label>
                <select
                  className="form-input"
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  required
                >
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.city}) • Lead: {s.delivery_days}d</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Select Product Item *</label>
                <select
                  className="form-input"
                  value={selectedProductId}
                  onChange={(e) => handleProductSelect(e.target.value)}
                  required
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name} (Stock: {p.current_stock})</option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Quantity to Order *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={orderQuantity}
                    onChange={(e) => setOrderQuantity(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Unit Cost ({currency}) *</label>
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
                <label className="form-label">Notes</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Warehouse dock delivery instructions"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div style={{ padding: 12, background: 'var(--slate-50)', borderRadius: 8, margin: '16px 0', display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>Total PO Valuation:</span>
                <span style={{ color: 'var(--primary)' }}>
                  {currency} {((parseInt(orderQuantity) || 0) * (parseFloat(unitPrice) || 0)).toLocaleString()}
                </span>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Create Draft Purchase Order</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Goods Receiving Modal */}
      {showReceiveModal && activePO && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <h2 className="modal-title">Record Received Goods (Stock Increment)</h2>
              <button onClick={() => setShowReceiveModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            <div style={{ padding: 12, background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, marginBottom: 16 }}>
              <div style={{ fontSize: 13, color: '#166534' }}>
                <b>Automatic Inventory Update:</b> Received units are immediately verified and added to your live inventory stock with an audit trail transaction.
              </div>
            </div>

            <form onSubmit={handleReceiveGoods}>
              <div style={{ marginBottom: 16 }}>
                {activePO.items?.map((it) => {
                  const remaining = it.quantity_ordered - it.quantity_received;
                  return (
                    <div key={it.id} style={{ padding: 12, border: '1px solid var(--slate-200)', borderRadius: 8, marginBottom: 10 }}>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>{it.product_name}</div>
                      <div style={{ fontSize: 12, color: 'var(--slate-500)', marginBottom: 8 }}>
                        Ordered: <b>{it.quantity_ordered}</b> • Already Received: <b>{it.quantity_received}</b> • Outstanding: <b>{remaining}</b>
                      </div>
                      <div>
                        <label className="form-label">Units Received in This Shipment</label>
                        <input
                          type="number"
                          min="0"
                          max={remaining}
                          className="form-input"
                          value={receiveInputs[it.id] || ''}
                          onChange={(e) => setReceiveInputs({ ...receiveInputs, [it.id]: e.target.value })}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowReceiveModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary" style={{ background: '#059669' }}>
                  <CheckCircle size={15} /> Confirm Receipt & Increase Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
