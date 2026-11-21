import React, { useState, useEffect } from 'react';
import {
  Scale, Award, CheckCircle2, Star, Clock, DollarSign,
  TrendingUp, ShieldCheck, AlertCircle, Sliders
} from 'lucide-react';
import { suppliersAPI, productsAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const SupplierComparisonPage = ({ onNavigate }) => {
  const { business } = useAuth();
  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(false);

  // Weights
  const [priceWeight, setPriceWeight] = useState(0.35);
  const [delivWeight, setDelivWeight] = useState(0.30);
  const [ratingWeight, setRatingWeight] = useState(0.20);
  const [termsWeight, setTermsWeight] = useState(0.15);

  useEffect(() => {
    const fetchProds = async () => {
      try {
        const res = await productsAPI.getAll();
        setProducts(res.data);
        if (res.data.length > 0) {
          setSelectedProductId(res.data[0].id);
        }
      } catch (e) {
        console.error(e);
      }
    };
    fetchProds();
  }, [business?.id]);

  const runComparison = async () => {
    if (!selectedProductId) return;
    try {
      setLoading(true);
      const res = await suppliersAPI.compare(selectedProductId, {
        price_weight: priceWeight,
        delivery_weight: delivWeight,
        rating_weight: ratingWeight,
        terms_weight: termsWeight
      });
      setCandidates(res.data.candidates || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedProductId) {
      runComparison();
    }
  }, [selectedProductId, priceWeight, delivWeight, ratingWeight, termsWeight]);

  const currency = business?.currency || 'INR';

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Supplier Intelligence & Comparison</h1>
          <p>Multi-criteria decision matrix with transparent scoring weights and verified reliability</p>
        </div>
      </div>

      {/* Select Product & Weight Controls */}
      <div className="content-card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>Compare Suppliers For:</span>
          <select
            className="select-filter"
            style={{ minWidth: 280, fontWeight: 600 }}
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
          >
            {products.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
            ))}
          </select>
        </div>

        {/* Weights sliders */}
        <div style={{ borderTop: '1px solid var(--slate-100)', paddingTop: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, marginBottom: 12 }}>
            <Sliders size={15} color="var(--primary)" />
            <span>Configurable Scoring Algorithm Weights:</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span>Price Competitiveness:</span>
                <b>{Math.round(priceWeight * 100)}%</b>
              </div>
              <input
                type="range"
                min="0.1"
                max="0.7"
                step="0.05"
                className="range-slider"
                value={priceWeight}
                onChange={(e) => setPriceWeight(parseFloat(e.target.value))}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span>Delivery Speed:</span>
                <b>{Math.round(delivWeight * 100)}%</b>
              </div>
              <input
                type="range"
                min="0.1"
                max="0.7"
                step="0.05"
                className="range-slider"
                value={delivWeight}
                onChange={(e) => setDelivWeight(parseFloat(e.target.value))}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span>Public Rating / Reviews:</span>
                <b>{Math.round(ratingWeight * 100)}%</b>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.5"
                step="0.05"
                className="range-slider"
                value={ratingWeight}
                onChange={(e) => setRatingWeight(parseFloat(e.target.value))}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span>Payment Terms Flexibility:</span>
                <b>{Math.round(termsWeight * 100)}%</b>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.4"
                step="0.05"
                className="range-slider"
                value={termsWeight}
                onChange={(e) => setTermsWeight(parseFloat(e.target.value))}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Comparison Cards Grid */}
      <div>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>
          Candidate Suppliers Ranked ({candidates.length})
        </h2>

        {candidates.length === 0 ? (
          <div className="content-card">
            <div className="empty-state">
              <Scale size={36} className="empty-state-icon" />
              <div className="empty-state-title">No supplier records or quotes found for this product</div>
              <div className="empty-state-desc">
                Go to "My Suppliers" or "Discover Places" and map suppliers to this product to see comparison rankings.
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
            {candidates.map((c, idx) => {
              const isWinner = idx === 0;
              return (
                <div
                  key={c.supplier_id}
                  className="content-card"
                  style={{
                    borderColor: isWinner ? 'var(--primary)' : 'var(--slate-200)',
                    boxShadow: isWinner ? '0 4px 16px rgba(37,99,235,0.15)' : 'var(--shadow-sm)',
                    position: 'relative'
                  }}
                >
                  {/* Badge */}
                  {c.badge && (
                    <div style={{
                      position: 'absolute',
                      top: 14,
                      right: 14,
                      background: c.badge === 'Best Overall Match' ? '#2563eb' :
                                  c.badge === 'Best Price' ? '#10b981' :
                                  c.badge === 'Fastest Delivery' ? '#8b5cf6' : '#f59e0b',
                      color: 'white',
                      padding: '4px 10px',
                      borderRadius: 20,
                      fontSize: 11,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4
                    }}>
                      <Award size={12} /> {c.badge}
                    </div>
                  )}

                  <div style={{ marginBottom: 12, paddingRight: 80 }}>
                    <div style={{ fontSize: 12, color: 'var(--slate-400)', fontWeight: 600 }}>Rank #{idx + 1}</div>
                    <h3 style={{ fontSize: 17, fontWeight: 800, color: 'var(--slate-900)' }}>{c.name}</h3>
                    <div style={{ fontSize: 12, color: 'var(--slate-500)' }}>{c.city}, {c.country}</div>
                  </div>

                  {/* Overall Score */}
                  <div style={{ padding: '12px 16px', background: 'var(--slate-50)', borderRadius: 10, margin: '12px 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--slate-700)' }}>Composite Score</span>
                      <span style={{ fontSize: 22, fontWeight: 800, color: 'var(--primary)' }}>
                        {c.scores.composite_score} / 100
                      </span>
                    </div>
                    {c.recommendation_reason && (
                      <div style={{ fontSize: 12, color: 'var(--slate-600)', marginTop: 4, fontStyle: 'italic' }}>
                        "{c.recommendation_reason}"
                      </div>
                    )}
                  </div>

                  {/* Metrics breakdown */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, margin: '14px 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--slate-500)' }}>Quoted Price:</span>
                      <b style={{ color: 'var(--slate-900)' }}>
                        {c.unit_price ? `${currency} ${c.unit_price}` : 'Price Unavailable'}
                      </b>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--slate-500)' }}>Delivery Lead Time:</span>
                      <b>{c.delivery_days} days</b>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--slate-500)' }}>Public Rating:</span>
                      <span style={{ color: '#b45309', fontWeight: 700 }}>★ {c.public_rating}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--slate-500)' }}>Payment Terms:</span>
                      <b>{c.payment_terms || 'Net 30'}</b>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--slate-500)' }}>Verified Delivery Performance:</span>
                      <b style={{ color: c.performance?.verified_performance ? 'var(--success)' : 'var(--slate-400)' }}>
                        {c.performance?.verified_performance ? `${c.performance.on_time_delivery_rate}% On-Time` : 'No past POs'}
                      </b>
                    </div>
                  </div>

                  <div style={{ borderTop: '1px solid var(--slate-100)', paddingTop: 14 }}>
                    <button
                      className="btn-primary"
                      style={{ width: '100%', justifyContent: 'center', fontSize: 13 }}
                      onClick={() => onNavigate('rfq')}
                    >
                      Request Formal RFQ Quote
                    </button>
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
