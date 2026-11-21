import React, { useState } from 'react';
import {
  Compass, Search, Star, MapPin, Phone, Globe, Plus, CheckCircle,
  AlertCircle, ShieldCheck
} from 'lucide-react';
import { discoveryAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const SupplierDiscoveryPage = ({ onNavigate }) => {
  const { business } = useAuth();
  const [query, setQuery] = useState('Industrial Bearings');
  const [location, setLocation] = useState(business?.city || 'Delhi');
  const [radius, setRadius] = useState('50');
  const [results, setResults] = useState([]);
  const [searchMeta, setSearchMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [addedPlaces, setAddedPlaces] = useState({});
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    if (!query) return;
    setLoading(true);
    setError('');

    try {
      const res = await discoveryAPI.search({
        query,
        location,
        radius_km: parseInt(radius) || 50
      });
      setResults(res.data.results || []);
      setSearchMeta(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAddToSuppliers = async (place) => {
    try {
      const res = await discoveryAPI.addToSuppliers({
        place_id: place.place_id,
        name: place.name,
        formatted_address: place.formatted_address,
        city: location,
        phone: place.phone || '',
        website: place.website || '',
        rating: place.rating || 4.5,
        user_ratings_total: place.user_ratings_total || 0,
        category: query
      });

      setAddedPlaces(prev => ({
        ...prev,
        [place.place_id || place.name]: res.data.message || 'Added to My Suppliers'
      }));
    } catch (err) {
      alert('Failed to add supplier: ' + (err.response?.data?.detail || err.message));
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Google Places Supplier Discovery</h1>
          <p>Discover regional wholesale distributors and manufacturers using official Google Places Text Search</p>
        </div>
      </div>

      {/* Search Bar Card */}
      <div className="content-card" style={{ marginBottom: 24 }}>
        <form onSubmit={handleSearch} style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr auto', gap: 14, alignItems: 'end' }}>
          <div>
            <label className="form-label">Product / Category / Keyword</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Industrial Bearings, Electronics, Fabrics..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="form-label">City / Region</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Ludhiana, Punjab or Delhi"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div>
            <label className="form-label">Search Radius</label>
            <select
              className="form-input"
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
            >
              <option value="25">25 km</option>
              <option value="50">50 km</option>
              <option value="100">100 km</option>
              <option value="250">250 km</option>
            </select>
          </div>

          <button type="submit" className="btn-primary" disabled={loading} style={{ height: 42 }}>
            <Search size={15} /> {loading ? 'Searching...' : 'Find Suppliers'}
          </button>
        </form>

        {/* API notice / fallback message */}
        {searchMeta?.notice && (
          <div style={{
            marginTop: 14,
            padding: '8px 12px',
            background: searchMeta.is_live_api ? '#f0fdf4' : '#fffbeb',
            border: `1px solid ${searchMeta.is_live_api ? '#bbf7d0' : '#fde68a'}`,
            borderRadius: 6,
            fontSize: 12,
            color: searchMeta.is_live_api ? '#166534' : '#92400e',
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}>
            <ShieldCheck size={14} />
            <span>{searchMeta.notice}</span>
          </div>
        )}
      </div>

      {error && (
        <div style={{ background: 'var(--danger-light)', color: 'var(--danger-dark)', padding: '12px 18px', borderRadius: 8, marginBottom: 20, fontWeight: 600 }}>
          {error}
        </div>
      )}

      {/* Results Grid */}
      <div>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>
          Discovered Businesses ({results.length} results)
        </h2>

        {results.length === 0 && !loading ? (
          <div className="content-card">
            <div className="empty-state">
              <Compass size={36} className="empty-state-icon" />
              <div className="empty-state-title">No businesses discovered yet</div>
              <div className="empty-state-desc">Enter a product and city above to discover verified wholesale suppliers.</div>
              <button className="btn-primary" onClick={() => handleSearch()}>
                Search Example: "Industrial Bearings in Ludhiana"
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 20 }}>
            {results.map((p, idx) => {
              const placeKey = p.place_id || p.name;
              const isAdded = !!addedPlaces[placeKey];
              return (
                <div key={idx} className="content-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--slate-900)', lineHeight: 1.3 }}>
                        {p.name}
                      </h3>
                      {p.rating > 0 && (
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
                          <span>{p.rating}</span>
                          {p.user_ratings_total > 0 && (
                            <span style={{ fontSize: 11, color: '#92400e' }}>({p.user_ratings_total})</span>
                          )}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 13, color: 'var(--slate-600)', marginBottom: 12 }}>
                      <MapPin size={15} color="var(--slate-400)" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{p.formatted_address}</span>
                    </div>

                    {p.phone && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--slate-600)', marginBottom: 8 }}>
                        <Phone size={14} color="var(--slate-400)" />
                        <span>{p.phone}</span>
                      </div>
                    )}

                    {p.website && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--primary)', marginBottom: 14 }}>
                        <Globe size={14} />
                        <a href={p.website} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>
                          Visit Website
                        </a>
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
                      <span className="badge" style={{ background: 'var(--slate-100)', color: 'var(--slate-600)' }}>
                        {p.source}
                      </span>
                      {p.open_now !== undefined && (
                        <span className={`badge ${p.open_now ? 'badge-healthy' : 'badge-draft'}`}>
                          {p.open_now ? 'Open Now' : 'Closed'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ borderTop: '1px solid var(--slate-100)', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: 'var(--slate-400)' }}>
                      Place ID: {p.place_id ? p.place_id.slice(0, 10) + '...' : 'Available'}
                    </span>

                    {isAdded ? (
                      <span style={{ fontSize: 13, color: 'var(--success)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <CheckCircle size={15} /> In Directory
                      </span>
                    ) : (
                      <button
                        className="btn-primary"
                        style={{ padding: '6px 14px', fontSize: 13 }}
                        onClick={() => handleAddToSuppliers(p)}
                      >
                        <Plus size={14} /> Add to My Suppliers
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
