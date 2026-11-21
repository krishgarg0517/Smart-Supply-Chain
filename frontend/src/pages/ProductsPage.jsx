import React, { useState, useEffect } from 'react';
import {
  Plus, Search, Edit2, Trash2, Package, Tag, Filter, CheckCircle2,
  AlertCircle, ExternalLink, RefreshCw
} from 'lucide-react';
import { productsAPI, suppliersAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const ProductsPage = ({ onNavigate }) => {
  const { business } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('All');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    barcode: '',
    category: 'Electronics',
    brand: '',
    description: '',
    cost_price: '',
    selling_price: '',
    current_stock: '',
    minimum_stock: '10',
    lead_time_days: '3',
    safety_stock_level: '5',
    uom: 'Units',
    preferred_supplier_id: ''
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [prodRes, catRes, suppRes] = await Promise.all([
        productsAPI.getAll({ search: search || undefined, category: selectedCat !== 'All' ? selectedCat : undefined }),
        productsAPI.getCategories(),
        suppliersAPI.getAll()
      ]);
      setProducts(prodRes.data);
      setCategories(['All', ...catRes.data]);
      setSuppliers(suppRes.data);
    } catch (err) {
      console.error(err);
      setError('Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedCat, business?.id]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchData();
  };

  const handleOpenModal = (prod = null) => {
    if (prod) {
      setEditingProduct(prod);
      setFormData({
        name: prod.name,
        sku: prod.sku,
        barcode: prod.barcode || '',
        category: prod.category || 'General',
        brand: prod.brand || '',
        description: prod.description || '',
        cost_price: prod.cost_price,
        selling_price: prod.selling_price,
        current_stock: prod.current_stock,
        minimum_stock: prod.minimum_stock,
        lead_time_days: prod.lead_time_days,
        safety_stock_level: prod.safety_stock_level,
        uom: prod.uom || 'Units',
        preferred_supplier_id: ''
      });
    } else {
      setEditingProduct(null);
      setFormData({
        name: '',
        sku: `SKU-${Date.now().toString().slice(-6)}`,
        barcode: '',
        category: 'Electronics',
        brand: '',
        description: '',
        cost_price: '500',
        selling_price: '799',
        current_stock: '25',
        minimum_stock: '10',
        lead_time_days: '3',
        safety_stock_level: '5',
        uom: 'Units',
        preferred_supplier_id: suppliers.length > 0 ? suppliers[0].id : ''
      });
    }
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingProduct) {
        await productsAPI.update(editingProduct.id, {
          ...formData,
          cost_price: parseFloat(formData.cost_price) || 0,
          selling_price: parseFloat(formData.selling_price) || 0,
          current_stock: parseInt(formData.current_stock) || 0,
          minimum_stock: parseInt(formData.minimum_stock) || 0,
          lead_time_days: parseInt(formData.lead_time_days) || 3,
          safety_stock_level: parseInt(formData.safety_stock_level) || 5
        });
        setSuccess('Product updated successfully!');
      } else {
        await productsAPI.create({
          ...formData,
          cost_price: parseFloat(formData.cost_price) || 0,
          selling_price: parseFloat(formData.selling_price) || 0,
          current_stock: parseInt(formData.current_stock) || 0,
          minimum_stock: parseInt(formData.minimum_stock) || 0,
          lead_time_days: parseInt(formData.lead_time_days) || 3,
          safety_stock_level: parseInt(formData.safety_stock_level) || 5,
          preferred_supplier_id: formData.preferred_supplier_id ? parseInt(formData.preferred_supplier_id) : undefined
        });
        setSuccess('Product created successfully!');
      }
      setShowModal(false);
      fetchData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Operation failed');
    }
  };

  const handleDelete = async (prod) => {
    if (!window.confirm(`Are you sure you want to delete product "${prod.name}"?`)) return;
    try {
      await productsAPI.delete(prod.id);
      setSuccess(`Deleted ${prod.name}`);
      fetchData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      alert('Delete failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  const currency = business?.currency || 'INR';

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Product Catalog</h1>
          <p>Manage product master data, SKUs, pricing and stock parameters</p>
        </div>
        <div className="page-actions">
          <button className="btn-primary" onClick={() => handleOpenModal()}>
            <Plus size={16} /> Add New Product
          </button>
        </div>
      </div>

      {success && (
        <div style={{ background: 'var(--success-light)', color: 'var(--success-dark)', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontWeight: 600 }}>
          {success}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="content-card" style={{ padding: '16px 20px', marginBottom: 20 }}>
        <form onSubmit={handleSearch} className="filter-bar" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', flex: 1, gap: 10, minWidth: 260 }}>
            <input
              type="text"
              className="form-input"
              placeholder="Search product name, SKU, brand..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit" className="btn-secondary" style={{ padding: '8px 14px' }}>
              <Search size={15} />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Filter size={15} color="var(--slate-500)" />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--slate-600)' }}>Category:</span>
            <select
              className="select-filter"
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </form>
      </div>

      {/* Products Table */}
      <div className="content-card">
        <div className="table-responsive">
          <table className="saas-table">
            <thead>
              <tr>
                <th>Product / SKU</th>
                <th>Category</th>
                <th>Cost Price</th>
                <th>Selling Price</th>
                <th>Current Stock</th>
                <th>Min Reorder</th>
                <th>Lead Time</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--slate-400)' }}>
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">
                      <Package size={36} className="empty-state-icon" />
                      <div className="empty-state-title">No products found</div>
                      <div className="empty-state-desc">
                        Create custom products or click "Load Demo Data" above to initialize your catalog.
                      </div>
                      <button className="btn-primary" onClick={() => handleOpenModal()}>
                        <Plus size={15} /> Add First Product
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const isLow = p.current_stock <= p.minimum_stock;
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--slate-900)' }}>{p.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--slate-400)', fontFamily: 'var(--font-mono)' }}>
                          SKU: {p.sku} {p.brand ? `• ${p.brand}` : ''}
                        </div>
                      </td>
                      <td>
                        <span style={{ background: 'var(--slate-100)', padding: '3px 8px', borderRadius: 4, fontSize: 12, fontWeight: 600 }}>
                          {p.category}
                        </span>
                      </td>
                      <td>{currency} {p.cost_price?.toLocaleString()}</td>
                      <td style={{ fontWeight: 600 }}>{currency} {p.selling_price?.toLocaleString()}</td>
                      <td>
                        <span style={{ fontWeight: 700, color: isLow ? 'var(--danger)' : 'var(--slate-800)' }}>
                          {p.current_stock} {p.uom}
                        </span>
                      </td>
                      <td>{p.minimum_stock}</td>
                      <td>{p.lead_time_days} days</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            className="btn-secondary"
                            style={{ padding: '6px 10px', fontSize: 12 }}
                            onClick={() => handleOpenModal(p)}
                            title="Edit Product"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            className="btn-danger"
                            style={{ padding: '6px 10px', fontSize: 12 }}
                            onClick={() => handleDelete(p)}
                            title="Delete Product"
                          >
                            <Trash2 size={13} />
                          </button>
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

      {/* Modal: Add/Edit Product */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">{editingProduct ? 'Edit Product' : 'Add New Product'}</h2>
              <button
                onClick={() => setShowModal(false)}
                style={{ background: 'none', border: 'none', fontSize: 20, color: 'var(--slate-400)', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {error && (
              <div style={{ background: 'var(--danger-light)', color: 'var(--danger-dark)', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13, fontWeight: 600 }}>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Product Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Samsung 55-inch 4K TV"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">SKU (Unique within business) *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Category *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Electronics, Clothing, Grocery..."
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Cost Price ({currency}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={formData.cost_price}
                    onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Selling Price ({currency}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={formData.selling_price}
                    onChange={(e) => setFormData({ ...formData, selling_price: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Current Stock *</label>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.current_stock}
                    onChange={(e) => setFormData({ ...formData, current_stock: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Minimum Safety Threshold *</label>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.minimum_stock}
                    onChange={(e) => setFormData({ ...formData, minimum_stock: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Supplier Lead Time (Days)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.lead_time_days}
                    onChange={(e) => setFormData({ ...formData, lead_time_days: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Unit of Measure (UOM)</label>
                  <select
                    className="form-input"
                    value={formData.uom}
                    onChange={(e) => setFormData({ ...formData, uom: e.target.value })}
                  >
                    <option value="Units">Units</option>
                    <option value="Pcs">Pcs</option>
                    <option value="Box">Box</option>
                    <option value="Kg">Kg</option>
                    <option value="Liters">Liters</option>
                  </select>
                </div>
              </div>

              {!editingProduct && suppliers.length > 0 && (
                <div className="form-group">
                  <label className="form-label">Preferred Supplier (Optional)</label>
                  <select
                    className="form-input"
                    value={formData.preferred_supplier_id}
                    onChange={(e) => setFormData({ ...formData, preferred_supplier_id: e.target.value })}
                  >
                    <option value="">-- No Preferred Supplier --</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name} ({s.city})</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
