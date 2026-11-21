import React, { useState, useEffect } from 'react';
import {
  Building, Settings as SettingsIcon, Plus, Save, Key,
  Mail, ShieldCheck, CheckCircle2
} from 'lucide-react';
import { businessAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const SettingsPage = () => {
  const { business, businesses, createBusiness, refreshBusiness } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    industry: 'Electronics',
    address: '',
    city: '',
    country: 'India',
    currency: 'INR',
    phone: '',
    email: ''
  });
  const [showNewBizModal, setShowNewBizModal] = useState(false);
  const [newBizData, setNewBizData] = useState({
    name: '',
    industry: 'Retail',
    city: '',
    currency: 'INR'
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (business) {
      setFormData({
        name: business.name || '',
        industry: business.industry || 'Retail',
        address: business.address || '',
        city: business.city || '',
        country: business.country || 'India',
        currency: business.currency || 'INR',
        phone: business.phone || '',
        email: business.email || ''
      });
    }
  }, [business?.id]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await businessAPI.updateCurrent(formData);
      setMsg('Business profile saved successfully!');
      refreshBusiness();
      setTimeout(() => setMsg(''), 3000);
    } catch (err) {
      alert('Failed to update: ' + (err.response?.data?.detail || err.message));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateNewBusiness = async (e) => {
    e.preventDefault();
    try {
      await createBusiness(newBizData);
      setShowNewBizModal(false);
      alert('New business profile created and activated!');
      window.location.reload();
    } catch (err) {
      alert('Failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Business Profile & Settings</h1>
          <p>Manage multi-business registration, default currency and regional credentials</p>
        </div>
        <div className="page-actions">
          <button className="btn-secondary" onClick={() => setShowNewBizModal(true)}>
            <Plus size={15} /> Create Another Business
          </button>
        </div>
      </div>

      {msg && (
        <div style={{ background: 'var(--success-light)', color: 'var(--success-dark)', padding: '12px 18px', borderRadius: 8, marginBottom: 16, fontWeight: 600 }}>
          {msg}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr', gap: 24 }}>
        {/* Business Edit Form */}
        <div className="content-card">
          <h2 className="card-title" style={{ marginBottom: 18 }}>Current Business Profile</h2>

          <form onSubmit={handleUpdate}>
            <div className="form-group">
              <label className="form-label">Business Name *</label>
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
                <label className="form-label">Industry / Business Type</label>
                <select
                  className="form-input"
                  value={formData.industry}
                  onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                >
                  <option value="Electronics">Electronics</option>
                  <option value="Clothing">Clothing & Apparel</option>
                  <option value="Grocery">Grocery & FMCG</option>
                  <option value="Industrial">Industrial Bearings & Machinery</option>
                  <option value="Wholesale">Wholesale & Distribution</option>
                  <option value="Retail">General Retail</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Operational Currency</label>
                <select
                  className="form-input"
                  value={formData.currency}
                  onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="AED">AED (د.إ)</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">City / Hub</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Country</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Contact Phone</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Business Email</label>
                <input
                  type="email"
                  className="form-input"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Warehouse Address</label>
              <textarea
                className="form-input"
                rows={2}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />
            </div>

            <button type="submit" className="btn-primary" disabled={saving}>
              <Save size={15} /> {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>
        </div>

        {/* Integration Instructions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="content-card">
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Key size={18} color="var(--primary)" /> Google Places API
            </h3>
            <p style={{ fontSize: 13, color: 'var(--slate-600)', lineHeight: 1.5, marginBottom: 12 }}>
              To search live Google Maps / Places API records globally, add your key to <code>.env</code>:
            </p>
            <div style={{ background: 'var(--slate-900)', color: '#38bdf8', padding: 10, borderRadius: 6, fontSize: 12, fontFamily: 'var(--font-mono)' }}>
              GOOGLE_PLACES_API_KEY=AIzaSy...
            </div>
            <p style={{ fontSize: 12, color: 'var(--slate-500)', marginTop: 8 }}>
              When left blank, SupplyAI automatically serves an authentic regional wholesale directory for sandbox testing.
            </p>
          </div>

          <div className="content-card">
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Mail size={18} color="var(--primary)" /> SMTP RFQ Email Settings
            </h3>
            <p style={{ fontSize: 13, color: 'var(--slate-600)', lineHeight: 1.5, marginBottom: 12 }}>
              For automatic email dispatch of RFQs to suppliers, set in <code>.env</code>:
            </p>
            <div style={{ background: 'var(--slate-900)', color: '#a7f3d0', padding: 10, borderRadius: 6, fontSize: 12, fontFamily: 'var(--font-mono)' }}>
              SMTP_HOST=smtp.mailgun.org<br/>
              SMTP_PORT=587<br/>
              SMTP_USER=postmaster@...<br/>
              SMTP_PASSWORD=...
            </div>
          </div>
        </div>
      </div>

      {/* New Business Modal */}
      {showNewBizModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <h2 className="modal-title">Create Additional Business</h2>
              <button onClick={() => setShowNewBizModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            <form onSubmit={handleCreateNewBusiness}>
              <div className="form-group">
                <label className="form-label">Business Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Fashion Hub Ludhiana"
                  value={newBizData.name}
                  onChange={(e) => setNewBizData({ ...newBizData, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Industry</label>
                  <select
                    className="form-input"
                    value={newBizData.industry}
                    onChange={(e) => setNewBizData({ ...newBizData, industry: e.target.value })}
                  >
                    <option value="Clothing">Clothing</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Grocery">Grocery</option>
                    <option value="Industrial">Industrial</option>
                    <option value="Wholesale">Wholesale</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">City</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Ludhiana"
                    value={newBizData.city}
                    onChange={(e) => setNewBizData({ ...newBizData, city: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowNewBizModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Create Business Account</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
