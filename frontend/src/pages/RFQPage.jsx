import React, { useState, useEffect } from 'react';
import {
  FileText, Plus, CheckCircle, Clock, Mail, AlertCircle,
  Eye, DollarSign, Send
} from 'lucide-react';
import { rfqAPI, productsAPI, suppliersAPI, quotationsAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const RFQPage = () => {
  const { business } = useAuth();
  const [rfqs, setRfqs] = useState([]);
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [selectedRFQ, setSelectedRFQ] = useState(null);
  const [msg, setMsg] = useState('');

  // RFQ Creation Form
  const [rfqProdId, setRfqProdId] = useState('');
  const [rfqQty, setRfqQty] = useState('50');
  const [selectedSuppliers, setSelectedSuppliers] = useState([]);
  const [sendEmail, setSendEmail] = useState(true);
  const [rfqNotes, setRfqNotes] = useState('');

  // Quotation Recording Form
  const [quoteSuppId, setQuoteSuppId] = useState('');
  const [quotePrice, setQuotePrice] = useState('');
  const [quoteDays, setQuoteDays] = useState('3');
  const [quoteTerms, setQuoteTerms] = useState('Net 30');
  const [quoteNotes, setQuoteNotes] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [rRes, pRes, sRes] = await Promise.all([
        rfqAPI.getAll(),
        productsAPI.getAll(),
        suppliersAPI.getAll()
      ]);
      setRfqs(rRes.data);
      setProducts(pRes.data);
      setSuppliers(sRes.data);
      if (pRes.data.length > 0 && !rfqProdId) setRfqProdId(pRes.data[0].id);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [business?.id]);

  const handleCreateRFQ = async (e) => {
    e.preventDefault();
    if (selectedSuppliers.length === 0) {
      alert('Please select at least one supplier to invite');
      return;
    }
    try {
      const res = await rfqAPI.create({
        product_id: parseInt(rfqProdId),
        quantity_required: parseInt(rfqQty),
        supplier_ids: selectedSuppliers.map(Number),
        send_email: sendEmail,
        notes: rfqNotes
      });
      setMsg(res.data.message);
      setShowCreateModal(false);
      fetchData();
      setTimeout(() => setMsg(''), 4000);
    } catch (err) {
      alert('Failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleRecordQuote = async (e) => {
    e.preventDefault();
    if (!selectedRFQ) return;
    try {
      await quotationsAPI.record({
        rfq_id: selectedRFQ.id,
        supplier_id: parseInt(quoteSuppId),
        product_id: selectedRFQ.product_id,
        unit_price: parseFloat(quotePrice),
        delivery_days: parseInt(quoteDays),
        payment_terms: quoteTerms,
        notes: quoteNotes
      });
      setMsg('Supplier quotation recorded successfully!');
      setShowQuoteModal(false);
      fetchData();
      setTimeout(() => setMsg(''), 4000);
    } catch (err) {
      alert('Failed to record quote: ' + (err.response?.data?.detail || err.message));
    }
  };

  const toggleSupplier = (sId) => {
    setSelectedSuppliers(prev =>
      prev.includes(sId) ? prev.filter(id => id !== sId) : [...prev, sId]
    );
  };

  const currency = business?.currency || 'INR';

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Request For Quotation (RFQ) Workflow</h1>
          <p>Solicit bids from multiple suppliers, record responses, and compare incoming quotations</p>
        </div>
        <div className="page-actions">
          <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={16} /> Create RFQ
          </button>
        </div>
      </div>

      {msg && (
        <div style={{ background: 'var(--success-light)', color: 'var(--success-dark)', padding: '12px 18px', borderRadius: 8, marginBottom: 16, fontWeight: 600 }}>
          {msg}
        </div>
      )}

      {/* RFQ List */}
      <div className="content-card">
        <div className="table-responsive">
          <table className="saas-table">
            <thead>
              <tr>
                <th>RFQ #</th>
                <th>Product</th>
                <th>Required Qty</th>
                <th>Suppliers Invited</th>
                <th>Quotes Received</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 40, color: 'var(--slate-400)' }}>
                    Loading RFQs...
                  </td>
                </tr>
              ) : rfqs.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <FileText size={36} className="empty-state-icon" />
                      <div className="empty-state-title">No RFQs initiated yet</div>
                      <div className="empty-state-desc">
                        Create an RFQ to invite suppliers to bid on your target products.
                      </div>
                      <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
                        <Plus size={15} /> Create First RFQ
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                rfqs.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{r.rfq_number}</td>
                    <td style={{ fontWeight: 600 }}>{r.product_name}</td>
                    <td><b>{r.quantity_required}</b> units</td>
                    <td>{r.invited_count} suppliers</td>
                    <td>
                      <span style={{ fontWeight: 700, color: r.quotes_count > 0 ? 'var(--success)' : 'var(--slate-400)' }}>
                        {r.quotes_count} quotes
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${r.status === 'Open' ? 'badge-healthy' : 'badge-draft'}`}>
                        {r.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          className="btn-primary"
                          style={{ padding: '5px 12px', fontSize: 12 }}
                          onClick={() => {
                            setSelectedRFQ(r);
                            setShowQuoteModal(true);
                          }}
                        >
                          + Record Quote
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create RFQ Modal */}
      {showCreateModal && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">Create Request For Quotation (RFQ)</h2>
              <button onClick={() => setShowCreateModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            <form onSubmit={handleCreateRFQ}>
              <div className="form-group">
                <label className="form-label">Select Target Product *</label>
                <select
                  className="form-input"
                  value={rfqProdId}
                  onChange={(e) => setRfqProdId(e.target.value)}
                  required
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Quantity Required *</label>
                <input
                  type="number"
                  min="1"
                  className="form-input"
                  value={rfqQty}
                  onChange={(e) => setRfqQty(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Select Suppliers to Invite ({selectedSuppliers.length} selected) *</label>
                <div style={{ maxHeight: 150, overflowY: 'auto', border: '1px solid var(--slate-200)', borderRadius: 8, padding: 10 }}>
                  {suppliers.map(s => (
                    <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', fontSize: 13, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={selectedSuppliers.includes(s.id)}
                        onChange={() => toggleSupplier(s.id)}
                      />
                      <span><b>{s.name}</b> ({s.city}) • Lead: {s.delivery_days}d</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                  />
                  Send RFQ notification email (simulated if SMTP not configured)
                </label>
              </div>

              <div className="form-group">
                <label className="form-label">Requirements / Specs Notes</label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="e.g. Need batch dispatch by next Friday"
                  value={rfqNotes}
                  onChange={(e) => setRfqNotes(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Issue RFQ to Suppliers</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Quote Modal */}
      {showQuoteModal && selectedRFQ && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h2 className="modal-title">Record Supplier Quotation Response</h2>
              <button onClick={() => setShowQuoteModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            <div style={{ padding: 12, background: 'var(--slate-50)', borderRadius: 8, marginBottom: 16 }}>
              <div>RFQ: <b>{selectedRFQ.rfq_number}</b></div>
              <div style={{ fontSize: 12, color: 'var(--slate-500)' }}>Product: {selectedRFQ.product_name} • Qty: {selectedRFQ.quantity_required}</div>
            </div>

            <form onSubmit={handleRecordQuote}>
              <div className="form-group">
                <label className="form-label">Responding Supplier *</label>
                <select
                  className="form-input"
                  value={quoteSuppId}
                  onChange={(e) => setQuoteSuppId(e.target.value)}
                  required
                >
                  <option value="">-- Choose Supplier --</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.city})</option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Quoted Price ({currency}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={quotePrice}
                    onChange={(e) => setQuotePrice(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Delivery Days</label>
                  <input
                    type="number"
                    className="form-input"
                    value={quoteDays}
                    onChange={(e) => setQuoteDays(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Payment Terms</label>
                <input
                  type="text"
                  className="form-input"
                  value={quoteTerms}
                  onChange={(e) => setQuoteTerms(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowQuoteModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Quotation</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
