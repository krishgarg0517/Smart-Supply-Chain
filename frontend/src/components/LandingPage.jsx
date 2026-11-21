import React, { useState } from 'react';
import {
  Cpu, ArrowRight, ShieldCheck, TrendingUp, Boxes, Compass,
  Layers, CheckCircle2, Sliders, ShoppingBag, BarChart3, Building
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LandingPage = () => {
  const { login, register, createBusiness } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [bizName, setBizName] = useState('');
  const [industry, setIndustry] = useState('Electronics');
  const [city, setCity] = useState('Delhi');
  const [currency, setCurrency] = useState('INR');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegister) {
        if (!fullName || !email || !password) {
          throw new Error('Please fill all user registration fields');
        }
        await register(email, fullName, password);

        // After register, create the business
        if (bizName) {
          await createBusiness({
            name: bizName,
            industry,
            city,
            currency,
            country: 'India'
          });
        }
      } else {
        await login(email, password);
      }
      setShowAuthModal(false);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async () => {
    setLoading(true);
    try {
      // Auto register a quick demo account
      const demoEmail = `demo_user_${Date.now()}@supplyai.com`;
      await register(demoEmail, 'SaaS Evaluator', 'DemoPass123!');
      await createBusiness({
        name: 'Omni Retail & Electronics Hub',
        industry: 'Electronics',
        city: 'Delhi',
        currency: 'INR'
      });
      setShowAuthModal(false);
    } catch (e) {
      console.error(e);
      setError('Could not initialize demo account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0a0f1d', color: '#f8fafc', overflowX: 'hidden' }}>
      {/* Navbar */}
      <header style={{
        maxWidth: 1280,
        margin: '0 auto',
        padding: '24px 32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid rgba(255,255,255,0.08)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 40,
            height: 40,
            background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
            borderRadius: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            boxShadow: '0 0 20px rgba(37,99,235,0.5)'
          }}>
            <Cpu size={24} />
          </div>
          <div>
            <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.5 }}>SupplyAI</span>
            <span style={{
              marginLeft: 8,
              fontSize: 11,
              background: 'rgba(37,99,235,0.3)',
              color: '#60a5fa',
              padding: '2px 8px',
              borderRadius: 4,
              fontWeight: 700
            }}>Enterprise</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button
            onClick={() => { setIsRegister(false); setShowAuthModal(true); }}
            style={{
              background: 'transparent',
              color: '#cbd5e1',
              border: 'none',
              fontSize: 14,
              fontWeight: 600,
              padding: '8px 16px',
              cursor: 'pointer'
            }}
          >
            Sign In
          </button>
          <button
            onClick={() => { setIsRegister(true); setShowAuthModal(true); }}
            style={{
              background: '#2563eb',
              color: 'white',
              border: 'none',
              fontSize: 14,
              fontWeight: 700,
              padding: '10px 20px',
              borderRadius: 8,
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(37,99,235,0.4)'
            }}
          >
            Get Started
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section style={{ maxWidth: 1100, margin: '80px auto 60px', padding: '0 24px', textAlign: 'center' }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          background: 'rgba(37,99,235,0.15)',
          border: '1px solid rgba(59,130,246,0.3)',
          borderRadius: 9999,
          padding: '6px 16px',
          fontSize: 13,
          color: '#93c5fd',
          marginBottom: 24,
          fontWeight: 600
        }}>
          <ShieldCheck size={16} /> Real-Time AI Supply Chain & Multi-Tenant Inventory Platform
        </div>

        <h1 style={{
          fontSize: 'clamp(36px, 5vw, 62px)',
          fontWeight: 800,
          lineHeight: 1.15,
          letterSpacing: '-1.5px',
          marginBottom: 24,
          background: 'linear-gradient(180deg, #ffffff 0%, #cbd5e1 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          Transform Inventory Operations with <br />
          <span style={{ color: '#3b82f6', WebkitTextFillColor: '#3b82f6' }}>AI Demand Forecasting & Supplier Intelligence</span>
        </h1>

        <p style={{
          fontSize: 18,
          color: '#94a3b8',
          maxWidth: 780,
          margin: '0 auto 40px',
          lineHeight: 1.6
        }}>
          Built for retail stores, electronics distributors, clothing wholesalers, and warehouses.
          Predict customer demand using machine learning, prevent stockouts before they happen,
          and discover verified suppliers via Google Places.
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 16, flexWrap: 'wrap' }}>
          <button
            onClick={() => { setIsRegister(true); setShowAuthModal(true); }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
              color: 'white',
              border: 'none',
              padding: '14px 28px',
              borderRadius: 10,
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 8px 24px rgba(37,99,235,0.4)'
            }}
          >
            Launch Platform Now <ArrowRight size={18} />
          </button>
          <button
            onClick={handleQuickDemo}
            disabled={loading}
            style={{
              background: 'rgba(255,255,255,0.06)',
              color: '#f8fafc',
              border: '1px solid rgba(255,255,255,0.15)',
              padding: '14px 28px',
              borderRadius: 10,
              fontSize: 16,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            {loading ? 'Starting Demo...' : 'Instant 1-Click Sandbox Demo'}
          </button>
        </div>
      </section>

      {/* Feature Grid */}
      <section style={{ maxWidth: 1200, margin: '80px auto', padding: '0 24px' }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 24
        }}>
          {[
            {
              icon: TrendingUp,
              title: 'Sales-Driven XGBoost Forecasting',
              desc: '7, 14, and 30-day product-specific demand forecasts engineered on historical rolling averages, day-of-week seasonality, and lag patterns with MAE & RMSE evaluation.'
            },
            {
              icon: Boxes,
              title: 'Dynamic Multi-Business Stock',
              desc: 'Strict multi-tenant tenant isolation. Every sale decrements inventory; PO goods receipts increment stock; complete immutable transaction ledger.'
            },
            {
              icon: Compass,
              title: 'Google Places Supplier Discovery',
              desc: 'Locate verified regional wholesalers and manufacturers by product category, radius, and city. Inspect ratings, reviews, and add to directory with duplicate prevention.'
            },
            {
              icon: Sliders,
              title: 'What-If Supply Chain Simulator',
              desc: 'Simulate scenario impacts (+20% demand spikes, 5-day supplier delays, 10% price hikes) to see projected stockouts and costs without altering database stock.'
            },
            {
              icon: ShoppingBag,
              title: 'Automated Procurement & POs',
              desc: 'Calculates reorder points and safety stock factoring incoming orders to avoid duplicate purchasing. Complete Goods-Receiving workflow with partial delivery support.'
            },
            {
              icon: BarChart3,
              title: 'Live Real-Time SaaS Analytics',
              desc: 'Interactive KPI dashboards, stock health breakdown, revenue velocity, RFQ quotation matrices, and 1-click CSV export.'
            }
          ].map((f, i) => {
            const Icon = f.icon;
            return (
              <div
                key={i}
                style={{
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 16,
                  padding: 28,
                  transition: 'all 0.2s'
                }}
              >
                <div style={{
                  width: 44,
                  height: 44,
                  background: 'rgba(37,99,235,0.2)',
                  color: '#60a5fa',
                  borderRadius: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 16
                }}>
                  <Icon size={22} />
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: '#f1f5f9' }}>{f.title}</h3>
                <p style={{ fontSize: 14, color: '#94a3b8', lineHeight: 1.6 }}>{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Auth Modal */}
      {showAuthModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: 460, color: 'var(--slate-800)' }}>
            <div className="modal-header">
              <h2 className="modal-title">{isRegister ? 'Create Business Account' : 'Sign In to SupplyAI'}</h2>
              <button
                onClick={() => setShowAuthModal(false)}
                style={{ background: 'none', border: 'none', fontSize: 20, color: 'var(--slate-400)', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {error && (
              <div style={{
                background: 'var(--danger-light)',
                color: 'var(--danger-dark)',
                padding: '10px 14px',
                borderRadius: 8,
                fontSize: 13,
                marginBottom: 16,
                fontWeight: 600
              }}>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {isRegister && (
                <>
                  <div className="form-group">
                    <label className="form-label">Full Name</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Vikram Malhotra"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="name@business.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {isRegister && (
                <>
                  <div style={{ borderTop: '1px solid var(--slate-200)', margin: '20px 0 16px', paddingTop: 16 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)', marginBottom: 12 }}>
                      Initial Business Details
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Business Name</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Apex Electronics Hub"
                      value={bizName}
                      onChange={(e) => setBizName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Industry</label>
                      <select
                        className="form-input"
                        value={industry}
                        onChange={(e) => setIndustry(e.target.value)}
                      >
                        <option value="Electronics">Electronics</option>
                        <option value="Clothing">Clothing</option>
                        <option value="Grocery">Grocery</option>
                        <option value="Industrial">Industrial Bearings</option>
                        <option value="Wholesale">Wholesale & Distribution</option>
                        <option value="Retail">General Retail</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">City</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. Delhi"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}

              <div style={{ marginTop: 24 }}>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '12px 0' }}
                >
                  {loading ? 'Processing...' : (isRegister ? 'Register & Create Business' : 'Sign In')}
                </button>
              </div>

              <div style={{ textAlign: 'center', marginTop: 16, fontSize: 13, color: 'var(--slate-500)' }}>
                {isRegister ? (
                  <>Already have an account? <span onClick={() => { setIsRegister(false); setError(''); }} style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }}>Sign In</span></>
                ) : (
                  <>New to SupplyAI? <span onClick={() => { setIsRegister(true); setError(''); }} style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }}>Create an account</span></>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
