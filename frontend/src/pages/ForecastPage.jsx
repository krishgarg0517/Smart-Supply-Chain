import React, { useState, useEffect } from 'react';
import {
  TrendingUp, Calendar, Zap, AlertCircle, BarChart2, CheckCircle2,
  Cpu, Clock, Info
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip,
  CartesianGrid, Legend
} from 'recharts';
import { forecastAPI, productsAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const ForecastPage = () => {
  const { business } = useAuth();
  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [horizon, setHorizon] = useState(7);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await productsAPI.getAll();
      setProducts(res.data);
      if (res.data.length > 0 && !selectedProductId) {
        setSelectedProductId(res.data[0].id);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to fetch products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [business?.id]);

  const fetchForecast = async () => {
    if (!selectedProductId) return;
    try {
      setLoading(true);
      setError('');
      const res = await forecastAPI.getProductForecast(selectedProductId, horizon);
      setForecast(res.data);
    } catch (err) {
      console.error(err);
      setError('Forecast generation error: ' + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForecast();
  }, [selectedProductId, horizon]);

  const selectedProduct = products.find(p => String(p.id) === String(selectedProductId));

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>AI Demand Forecasting Engine</h1>
          <p>Product-specific multi-horizon time-series forecasting powered by XGBoost</p>
        </div>
        <div className="page-actions">
          {/* Horizon Toggle */}
          <div style={{ display: 'flex', background: 'var(--slate-200)', padding: 3, borderRadius: 8 }}>
            {[7, 14, 30].map(h => (
              <button
                key={h}
                onClick={() => setHorizon(h)}
                style={{
                  background: horizon === h ? '#ffffff' : 'transparent',
                  color: horizon === h ? 'var(--primary)' : 'var(--slate-600)',
                  border: 'none',
                  padding: '6px 14px',
                  borderRadius: 6,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {h}-Day Forecast
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Product Selector Bar */}
      <div className="content-card" style={{ padding: '16px 20px', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--slate-700)' }}>Select Product:</span>
          <select
            className="select-filter"
            style={{ minWidth: 280, fontWeight: 600 }}
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
          >
            {products.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </select>

          {forecast && (
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 10 }}>
              <span className={`badge ${forecast.is_provisional ? 'badge-low' : 'badge-healthy'}`}>
                {forecast.is_provisional ? 'Provisional Baseline (Cold Start)' : 'XGBoost Trained Model'}
              </span>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div style={{ background: 'var(--danger-light)', color: 'var(--danger-dark)', padding: '12px 18px', borderRadius: 8, marginBottom: 20, fontWeight: 600 }}>
          {error}
        </div>
      )}

      {/* Model Overview & Evaluation Stats */}
      <div className="kpi-grid">
        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Total Projected Demand</span>
            <TrendingUp size={18} color="var(--primary)" />
          </div>
          <div className="kpi-val">{forecast?.total_predicted_demand || 0}</div>
          <span className="kpi-subtext">Cumulative across next {horizon} days</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Average Daily Demand</span>
            <Zap size={18} color="#f59e0b" />
          </div>
          <div className="kpi-val">{forecast?.average_daily_demand || 0}</div>
          <span className="kpi-subtext">Units/day required</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Model MAE</span>
            <span style={{ fontSize: 11, background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>Error</span>
          </div>
          <div className="kpi-val">
            {forecast?.mae !== null && forecast?.mae !== undefined ? forecast.mae : 'N/A'}
          </div>
          <span className="kpi-subtext">Mean Absolute Error in units</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Model RMSE</span>
            <span style={{ fontSize: 11, background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>Variance</span>
          </div>
          <div className="kpi-val">
            {forecast?.rmse !== null && forecast?.rmse !== undefined ? forecast.rmse : 'N/A'}
          </div>
          <span className="kpi-subtext">Penalizes large errors</span>
        </div>
      </div>

      {/* Model Architecture Transparency Note */}
      <div style={{
        background: forecast?.is_provisional ? '#fffbeb' : '#eff6ff',
        border: `1px solid ${forecast?.is_provisional ? '#fde68a' : '#bfdbfe'}`,
        padding: '14px 18px',
        borderRadius: 10,
        marginBottom: 24,
        display: 'flex',
        alignItems: 'center',
        gap: 12
      }}>
        <Info size={20} color={forecast?.is_provisional ? '#d97706' : '#2563eb'} />
        <div style={{ fontSize: 13, color: forecast?.is_provisional ? '#92400e' : '#1e40af' }}>
          <b>Model Architecture:</b> {forecast?.model_description}
        </div>
      </div>

      {/* Chart: Future Daily Demand Curve */}
      <div className="content-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">{horizon}-Day Daily Demand Trajectory</h2>
            <p className="card-subtitle">Projected day-by-day unit demand incorporating weekday and weekend seasonality</p>
          </div>
        </div>

        <div style={{ height: 300, width: '100%' }}>
          {forecast?.daily_forecasts && forecast.daily_forecasts.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecast.daily_forecasts} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(val) => [`${val} units`, 'Predicted Demand']}
                  labelFormatter={(l) => `Date: ${l}`}
                  contentStyle={{ borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
                <Line
                  type="monotone"
                  dataKey="predicted_demand"
                  stroke="#2563eb"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#2563eb' }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state">
              <p>No forecast data available</p>
            </div>
          )}
        </div>
      </div>

      {/* Chart: Historical Actual vs Predicted Validation (if history exists) */}
      {forecast?.actual_vs_predicted && forecast.actual_vs_predicted.length > 0 && (
        <div className="content-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Chronological Evaluation: Actual Sales vs Predicted Demand</h2>
              <p className="card-subtitle">Test set evaluation on chronological out-of-sample data</p>
            </div>
          </div>

          <div style={{ height: 260, width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecast.actual_vs_predicted} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend verticalAlign="top" height={36} />
                <Line type="monotone" dataKey="actual" stroke="#10b981" strokeWidth={2} name="Actual Sales" dot={false} />
                <Line type="monotone" dataKey="predicted" stroke="#f59e0b" strokeWidth={2} strokeDasharray="5 5" name="Predicted Demand" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
