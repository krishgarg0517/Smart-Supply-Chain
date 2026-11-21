import React, { useState, useEffect } from 'react';
import {
  ShoppingCart, Plus, Upload, Download, CheckCircle, AlertCircle,
  XCircle, Filter, Calendar, FileText
} from 'lucide-react';
import { salesAPI, productsAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const SalesPage = () => {
  const { business } = useAuth();
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importResults, setImportResults] = useState(null);
  const [csvFile, setCsvFile] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  // New Sale Form
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [notes, setNotes] = useState('');

  const fetchSalesAndProducts = async () => {
    try {
      setLoading(true);
      const [salesRes, prodsRes] = await Promise.all([
        salesAPI.getAll({ limit: 100 }),
        productsAPI.getAll()
      ]);
      setSales(salesRes.data);
      setProducts(prodsRes.data);
      if (prodsRes.data.length > 0 && !selectedProductId) {
        setSelectedProductId(prodsRes.data[0].id);
        setUnitPrice(prodsRes.data[0].selling_price);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to fetch sales');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSalesAndProducts();
  }, [business?.id]);

  const handleProductChange = (prodId) => {
    setSelectedProductId(prodId);
    const prod = products.find(p => String(p.id) === String(prodId));
    if (prod) {
      setUnitPrice(prod.selling_price);
    }
  };

  const handleRecordSale = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await salesAPI.record({
        customer_name: customerName,
        reference_number: invoiceNumber,
        notes,
        items: [
          {
            product_id: parseInt(selectedProductId),
            quantity: parseInt(quantity),
            unit_price: parseFloat(unitPrice)
          }
        ]
      });
      setMsg('Sale recorded successfully! Inventory has been automatically decremented.');
      setShowRecordModal(false);
      fetchSalesAndProducts();
      setTimeout(() => setMsg(''), 4000);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Sale failed');
    }
  };

  const handleCancelSale = async (sale) => {
    if (!window.confirm(`Are you sure you want to cancel sale ${sale.invoice_number}? Inventory will be safely restored.`)) return;
    try {
      await salesAPI.cancel(sale.id);
      setMsg(`Sale ${sale.invoice_number} cancelled and items returned to stock.`);
      fetchSalesAndProducts();
      setTimeout(() => setMsg(''), 4000);
    } catch (err) {
      alert('Cancellation failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleCSVUpload = async (e) => {
    e.preventDefault();
    if (!csvFile) {
      alert('Please select a CSV file first');
      return;
    }
    const formData = new FormData();
    formData.append('file', csvFile);

    try {
      setLoading(true);
      const res = await salesAPI.importCSV(formData);
      setImportResults(res.data);
      fetchSalesAndProducts();
    } catch (err) {
      alert('CSV import error: ' + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  const currency = business?.currency || 'INR';

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Sales Transactions & POS</h1>
          <p>Record customer sales, track order history and bulk import past sales CSVs</p>
        </div>
        <div className="page-actions">
          <a
            href={salesAPI.getSampleTemplateUrl()}
            download="sales_import_template.csv"
            className="btn-secondary"
          >
            <Download size={15} /> Download CSV Template
          </a>
          <button className="btn-secondary" onClick={() => setShowImportModal(true)}>
            <Upload size={15} /> Import CSV
          </button>
          <button className="btn-primary" onClick={() => setShowRecordModal(true)}>
            <Plus size={16} /> Record New Sale
          </button>
        </div>
      </div>

      {msg && (
        <div style={{ background: 'var(--success-light)', color: 'var(--success-dark)', padding: '12px 18px', borderRadius: 8, marginBottom: 16, fontWeight: 600 }}>
          {msg}
        </div>
      )}

      {/* Sales List Table */}
      <div className="content-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Completed Sales Ledger</h2>
            <p className="card-subtitle">Every sale reduces available inventory automatically</p>
          </div>
        </div>

        <div className="table-responsive">
          <table className="saas-table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Items Sold</th>
                <th>Total Revenue</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 40, color: 'var(--slate-400)' }}>
                    Loading sales records...
                  </td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <ShoppingCart size={36} className="empty-state-icon" />
                      <div className="empty-state-title">No sales recorded yet</div>
                      <div className="empty-state-desc">
                        Record a manual sale or upload a CSV file with your sales history to power AI demand forecasts.
                      </div>
                      <button className="btn-primary" onClick={() => setShowRecordModal(true)}>
                        <Plus size={15} /> Record First Sale
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                sales.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 700, color: 'var(--slate-900)', fontFamily: 'var(--font-mono)' }}>
                      {s.invoice_number}
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--slate-500)' }}>
                      {new Date(s.sale_date).toLocaleString()}
                    </td>
                    <td>{s.customer_name}</td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {s.items?.map((it, idx) => (
                          <span key={idx} style={{ fontSize: 13 }}>
                            <b>{it.quantity}x</b> {it.product_name} ({currency} {it.unit_price?.toLocaleString()})
                          </span>
                        ))}
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, fontSize: 15, color: 'var(--slate-900)' }}>
                      {currency} {s.total_amount?.toLocaleString()}
                    </td>
                    <td>
                      <span className={`badge ${s.status === 'Completed' ? 'badge-healthy' : 'badge-critical'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td>
                      {s.status === 'Completed' && (
                        <button
                          className="btn-danger"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() => handleCancelSale(s)}
                          title="Cancel sale and restore stock"
                        >
                          Cancel / Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Sale Modal */}
      {showRecordModal && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">Record New Customer Sale</h2>
              <button onClick={() => setShowRecordModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            {error && (
              <div style={{ background: 'var(--danger-light)', color: 'var(--danger-dark)', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13, fontWeight: 600 }}>
                {error}
              </div>
            )}

            <form onSubmit={handleRecordSale}>
              <div className="form-group">
                <label className="form-label">Select Product *</label>
                <select
                  className="form-input"
                  value={selectedProductId}
                  onChange={(e) => handleProductChange(e.target.value)}
                  required
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Stock: {p.current_stock} {p.uom} • Price: {currency} {p.selling_price})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Quantity Sold *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Selling Price ({currency}) *</label>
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

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Customer Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Custom Invoice # (Optional)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Auto-generated if empty"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Order Notes</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Counter POS or Online delivery"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div style={{ padding: '12px 16px', background: 'var(--slate-50)', borderRadius: 8, marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 16 }}>
                  <span>Total Order Amount:</span>
                  <span style={{ color: 'var(--primary)' }}>
                    {currency} {((parseInt(quantity) || 0) * (parseFloat(unitPrice) || 0)).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowRecordModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Record Sale & Decrement Stock</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {showImportModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: 560 }}>
            <div className="modal-header">
              <h2 className="modal-title">Bulk Import Sales via CSV</h2>
              <button onClick={() => { setShowImportModal(false); setImportResults(null); }} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            <p style={{ fontSize: 13, color: 'var(--slate-600)', marginBottom: 16 }}>
              Upload your historical sales data. Supported columns: <code>date, sku, product_name, quantity, selling_price</code>.
            </p>

            <form onSubmit={handleCSVUpload}>
              <div className="form-group">
                <input
                  type="file"
                  accept=".csv"
                  className="form-input"
                  onChange={(e) => setCsvFile(e.target.files[0])}
                  required
                />
              </div>

              <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginBottom: 16 }}>
                Upload & Process File
              </button>
            </form>

            {/* Validation Feedback */}
            {importResults && (
              <div style={{ borderTop: '1px solid var(--slate-200)', paddingTop: 16, marginTop: 16 }}>
                <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Import Results Summary:</h4>
                <div style={{ display: 'flex', gap: 16, marginBottom: 12 }}>
                  <span style={{ color: 'var(--success)', fontWeight: 700 }}>
                    ✓ {importResults.successful_imports} Rows Imported
                  </span>
                  <span style={{ color: importResults.failed_count > 0 ? 'var(--danger)' : 'var(--slate-400)', fontWeight: 700 }}>
                    ✕ {importResults.failed_count} Rows Failed
                  </span>
                </div>

                {importResults.failed_rows && importResults.failed_rows.length > 0 && (
                  <div style={{ maxHeight: 180, overflowY: 'auto', background: '#fef2f2', padding: 12, borderRadius: 8, fontSize: 12 }}>
                    <b>Validation Failure Reasons:</b>
                    <ul style={{ paddingLeft: 16, marginTop: 6 }}>
                      {importResults.failed_rows.map((f, i) => (
                        <li key={i} style={{ color: '#991b1b', marginBottom: 4 }}>
                          Row {f.row} ({f.sku || 'No SKU'}): {f.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
