import React, { useState, useEffect } from 'react';
import {
  Users, Plus, Search, Edit2, Trash2, Phone, Mail, MapPin,
  Clock, Star, Link as LinkIcon, CheckCircle2, ShieldCheck
} from 'lucide-react';
import { suppliersAPI, productsAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const MySuppliersPage = () => {
  const { business } = useAuth();
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showMapModal, setShowMapModal] = useState(false);
  const [activeSupplier, setActiveSupplier] = useState(null);
  const [editingSupplier, setEditingSupplier] = useState(null);

  // Map Product State
  const [mapProductId, setMapProductId] = useState('');
  const [mapPrice, setMapPrice] = useState('');
  const [mapLeadTime, setMapLeadTime] = useState('3');
  const [mapPreferred, setMapPreferred] = useState(false);

  // Supplier Form
  const [formData, setFormData] = useState({
    name: '',
    contact_person: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    country: 'India',
    website: '',
    payment_terms: 'Net 30',
    delivery_days: '3',
    rating: '4.5',
    notes: ''
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [sRes, pRes] = await Promise.all([
        suppliersAPI.getAll({ search: search || undefined }),
        productsAPI.getAll()
      ]);
      setSuppliers(sRes.data);
      setProducts(pRes.data);
      if (pRes.data.length > 0 && !mapProductId) {
        setMapProductId(pRes.data[0].id);
        setMapPrice(pRes.data[0].cost_price);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [business?.id]);

  const handleOpenModal = (supp = null) => {
    if (supp) {
      setEditingSupplier(supp);
      setFormData({
        name: supp.name,
        contact_person: supp.contact_person || '',
        email: supp.email || '',
        phone: supp.phone || '',
        address: supp.address || '',
        city: supp.city || '',
        country: supp.country || 'India',
        website: supp.website || '',
        payment_terms: supp.payment_terms || 'Net 30',
        delivery_days: supp.delivery_days || '3',
        rating: supp.rating || '4.5',
        notes: supp.notes || ''
      });
    } else {
      setEditingSupplier(null);
      setFormData({
        name: '',
        contact_person: '',
        email: '',
        phone: '',
        address: '',
        city: business?.city || 'Delhi',
        country: 'India',
        website: '',
        payment_terms: 'Net 30',
        delivery_days: '3',
        rating: '4.5',
        notes: ''
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingSupplier) {
        await suppliersAPI.update(editingSupplier.id, {
          ...formData,
          delivery_days: parseInt(formData.delivery_days) || 3,
          rating: parseFloat(formData.rating) || 4.5
        });
      } else {
        await suppliersAPI.create({
          ...formData,
          delivery_days: parseInt(formData.delivery_days) || 3,
          rating: parseFloat(formData.rating) || 4.5
        });
      }
      setShowModal(false);
      fetchData();
    } catch (err) {
      alert('Operation failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleMapProduct = async (e) => {
    e.preventDefault();
    if (!activeSupplier || !mapProductId) return;
    try {
      await suppliersAPI.mapProduct(activeSupplier.id, {
        product_id: parseInt(mapProductId),
        price_per_unit: parseFloat(mapPrice) || 0,
        lead_time_days: parseInt(mapLeadTime) || 3,
        is_preferred: mapPreferred
      });
      alert(`Mapped product to ${activeSupplier.name}`);
      setShowMapModal(false);
      fetchData();
    } catch (err) {
      alert('Mapping failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleDelete = async (supp) => {
    if (!window.confirm(`Deactivate supplier "${supp.name}"?`)) return;
    try {
      await suppliersAPI.delete(supp.id);
      fetchData();
    } catch (err) {
      alert('Failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Supplier Directory</h1>
          <p>Manage verified vendors, catalog relationships, payment terms and lead times</p>
        </div>
        <div className="page-actions">
          <button className="btn-primary" onClick={() => handleOpenModal()}>
            <Plus size={16} /> Add Manual Supplier
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="content-card" style={{ padding: '16px 20px', marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <input
            type="text"
            className="form-input"
            placeholder="Search suppliers by company name, contact, city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchData()}
          />
          <button className="btn-secondary" onClick={fetchData}>
            <Search size={15} /> Search
          </button>
        </div>
      </div>

      {/* Supplier Cards List */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 20 }}>
        {suppliers.map((s) => (
          <div key={s.id} className="content-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 700, color: 'var(--slate-900)' }}>{s.name}</h3>
                  <div style={{ fontSize: 12, color: 'var(--slate-500)' }}>
                    Contact: <b>{s.contact_person || 'Sales Dept'}</b>
                  </div>
                </div>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  background: '#fef3c7',
                  color: '#b45309',
                  padding: '3px 8px',
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 700
                }}>
                  <Star size={12} fill="#f59e0b" color="#f59e0b" />
                  <span>{s.rating}</span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: 'var(--slate-600)', margin: '12px 0' }}>
                {s.email && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Mail size={14} color="var(--slate-400)" />
                    <span>{s.email}</span>
                  </div>
                )}
                {s.phone && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Phone size={14} color="var(--slate-400)" />
                    <span>{s.phone}</span>
                  </div>
                )}
                {s.city && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <MapPin size={14} color="var(--slate-400)" />
                    <span>{s.city}, {s.country}</span>
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Clock size={14} color="var(--slate-400)" />
                  <span>Lead Time: <b>{s.delivery_days} days</b> • Terms: <b>{s.payment_terms}</b></span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
                <span className="badge" style={{ background: '#f1f5f9', color: 'var(--slate-700)' }}>
                  {s.products_count || 0} Products Mapped
                </span>
                {s.google_place_id && (
                  <span className="badge" style={{ background: '#eff6ff', color: 'var(--primary)' }}>
                    Google Places Verified
                  </span>
                )}
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--slate-100)', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                className="btn-secondary"
                style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={() => {
                  setActiveSupplier(s);
                  setShowMapModal(true);
                }}
              >
                <LinkIcon size={12} /> Map Product
              </button>

              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  className="btn-secondary"
                  style={{ padding: '6px 10px', fontSize: 12 }}
                  onClick={() => handleOpenModal(s)}
                  title="Edit Supplier"
                >
                  <Edit2 size={13} />
                </button>
                <button
                  className="btn-danger"
                  style={{ padding: '6px 10px', fontSize: 12 }}
                  onClick={() => handleDelete(s)}
                  title="Deactivate Supplier"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Supplier Modal */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">{editingSupplier ? 'Edit Supplier' : 'Add Supplier'}</h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Company / Supplier Name *</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Contact Person</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.contact_person}
                    onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-input"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">City</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Payment Terms</label>
                  <select
                    className="form-input"
                    value={formData.payment_terms}
                    onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                  >
                    <option value="Net 30">Net 30 Days</option>
                    <option value="Net 45">Net 45 Days</option>
                    <option value="Net 15">Net 15 Days</option>
                    <option value="COD">Cash on Delivery (COD)</option>
                    <option value="Advance">100% Advance</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Delivery Lead Time (Days)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.delivery_days}
                    onChange={(e) => setFormData({ ...formData, delivery_days: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Supplier</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Map Product Modal */}
      {showMapModal && activeSupplier && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h2 className="modal-title">Map Product to Supplier</h2>
              <button onClick={() => setShowMapModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            <div style={{ padding: 12, background: 'var(--slate-50)', borderRadius: 8, marginBottom: 16 }}>
              Supplier: <b>{activeSupplier.name}</b>
            </div>

            <form onSubmit={handleMapProduct}>
              <div className="form-group">
                <label className="form-label">Select Product</label>
                <select
                  className="form-input"
                  value={mapProductId}
                  onChange={(e) => {
                    setMapProductId(e.target.value);
                    const prod = products.find(p => String(p.id) === String(e.target.value));
                    if (prod) setMapPrice(prod.cost_price);
                  }}
                  required
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Quoted Price per Unit</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={mapPrice}
                    onChange={(e) => setMapPrice(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Lead Time (Days)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={mapLeadTime}
                    onChange={(e) => setMapLeadTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={mapPreferred}
                    onChange={(e) => setMapPreferred(e.target.checked)}
                  />
                  Mark as Preferred Supplier for this product
                </label>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowMapModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Mapping</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
