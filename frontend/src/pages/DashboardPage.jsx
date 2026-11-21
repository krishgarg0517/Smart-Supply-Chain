import React, { useState, useEffect } from 'react';
import {
  Package, Boxes, DollarSign, AlertTriangle, AlertCircle, ShoppingBag,
  TrendingUp, RefreshCw, ArrowUpRight, ArrowDownRight, Clock, ShieldCheck
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  CartesianGrid, PieChart, Pie, Cell, Legend
} from 'recharts';
import { analyticsAPI, procurementAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const DashboardPage = ({ onNavigate }) => {
  const { business } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    try {
      setError('');
      const res = await analyticsAPI.getDashboard();
      setData(res.data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch dashboard metrics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [business?.id]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchDashboard();
  };

  if (loading && !data) {
    return (
      <div className="page-container" style={{ textAlign: 'center', padding: '100px 0' }}>
        <RefreshCw size={32} className="spin" color="var(--primary)" />
        <p style={{ marginTop: 16, color: 'var(--slate-500)' }}>Aggregating live supply chain intelligence...</p>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const health = data?.inventory_health || {};
  const currency = data?.business?.currency || 'INR';

  // Format health data for Pie Chart
  const pieData = [
    { name: 'Healthy', value: health['Healthy'] || 0, color: '#10b981' },
    { name: 'Low Stock', value: health['Low Stock'] || 0, color: '#f59e0b' },
    { name: 'Critical', value: health['Critical'] || 0, color: '#ef4444' },
    { name: 'Overstocked', value: health['Overstocked'] || 0, color: '#0284c7' },
  ].filter(d => d.value > 0);

  return (
    <div className="page-container">
      {/* Header */}
      <div className="page-header">
        <div className="page-title-group">
          <h1>Executive Supply Chain Dashboard</h1>
          <p>Real-time analytics, AI stock predictions, and procurement alerts for {business?.name}</p>
        </div>
        <div className="page-actions">
          <button
            className="btn-secondary"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            <span>{refreshing ? 'Updating...' : 'Refresh Metrics'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div style={{
          background: 'var(--danger-light)',
          color: 'var(--danger-dark)',
          padding: '12px 18px',
          borderRadius: 8,
          marginBottom: 20,
          fontWeight: 600
        }}>
          {error}
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="kpi-grid">
        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Total Products</span>
            <div className="kpi-icon-wrap" style={{ background: '#eff6ff', color: '#2563eb' }}>
              <Package size={20} />
            </div>
          </div>
          <div className="kpi-val">{kpis.total_products || 0}</div>
          <span className="kpi-subtext">Active SKUs in catalog</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Inventory Quantity</span>
            <div className="kpi-icon-wrap" style={{ background: '#f0fdf4', color: '#16a34a' }}>
              <Boxes size={20} />
            </div>
          </div>
          <div className="kpi-val">{kpis.total_inventory_quantity?.toLocaleString() || 0}</div>
          <span className="kpi-subtext">Units across warehouse</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Inventory Valuation</span>
            <div className="kpi-icon-wrap" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
              <DollarSign size={20} />
            </div>
          </div>
          <div className="kpi-val">{currency} {kpis.total_inventory_value?.toLocaleString() || '0'}</div>
          <span className="kpi-subtext">Cost valuation of live stock</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Total Sales Revenue</span>
            <div className="kpi-icon-wrap" style={{ background: '#ecfdf5', color: '#059669' }}>
              <TrendingUp size={20} />
            </div>
          </div>
          <div className="kpi-val">{currency} {kpis.total_sales_revenue?.toLocaleString() || '0'}</div>
          <span className="kpi-subtext">Completed sales transactions</span>
        </div>

        <div className="kpi-card-saas" style={{ borderColor: kpis.low_stock_products > 0 ? '#fde68a' : 'var(--slate-200)' }}>
          <div className="kpi-top">
            <span className="kpi-label" style={{ color: kpis.low_stock_products > 0 ? '#b45309' : 'var(--slate-500)' }}>
              Low Stock Products
            </span>
            <div className="kpi-icon-wrap" style={{ background: '#fffbeb', color: '#d97706' }}>
              <AlertTriangle size={20} />
            </div>
          </div>
          <div className="kpi-val" style={{ color: kpis.low_stock_products > 0 ? '#b45309' : 'inherit' }}>
            {kpis.low_stock_products || 0}
          </div>
          <span className="kpi-subtext">At or below reorder threshold</span>
        </div>

        <div className="kpi-card-saas" style={{ borderColor: kpis.products_at_stockout_risk > 0 ? '#fca5a5' : 'var(--slate-200)' }}>
          <div className="kpi-top">
            <span className="kpi-label" style={{ color: kpis.products_at_stockout_risk > 0 ? '#b91c1c' : 'var(--slate-500)' }}>
              Stockout Risk
            </span>
            <div className="kpi-icon-wrap" style={{ background: '#fef2f2', color: '#dc2626' }}>
              <AlertCircle size={20} />
            </div>
          </div>
          <div className="kpi-val" style={{ color: kpis.products_at_stockout_risk > 0 ? '#b91c1c' : 'inherit' }}>
            {kpis.products_at_stockout_risk || 0}
          </div>
          <span className="kpi-subtext">Exhaustion before lead time</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Pending Purchase Orders</span>
            <div className="kpi-icon-wrap" style={{ background: '#f8fafc', color: '#475569' }}>
              <ShoppingBag size={20} />
            </div>
          </div>
          <div className="kpi-val">{kpis.pending_purchase_orders || 0}</div>
          <span className="kpi-subtext">Awaiting delivery / receipt</span>
        </div>

        <div className="kpi-card-saas">
          <div className="kpi-top">
            <span className="kpi-label">Est. Procurement Spend</span>
            <div className="kpi-icon-wrap" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
              <DollarSign size={20} />
            </div>
          </div>
          <div className="kpi-val">{currency} {kpis.estimated_procurement_spending?.toLocaleString() || '0'}</div>
          <span className="kpi-subtext">AI recommended replenishment</span>
        </div>
      </div>

      {/* Row 1: Sales Trend Chart & Stock Health Pie */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 24, marginBottom: 24 }}>
        {/* Sales Trend */}
        <div className="content-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">14-Day Sales Velocity & Trends</h2>
              <p className="card-subtitle">Daily actual sales revenue recorded across all channels</p>
            </div>
          </div>

          <div style={{ height: 280, width: '100%' }}>
            {data?.sales_trend && data.sales_trend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.sales_trend} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${currency} ${val.toLocaleString()}`, 'Revenue']}
                    labelFormatter={(l) => `Date: ${l}`}
                    contentStyle={{ borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#salesGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state">
                <p>No sales recorded yet. Record a sale or load demo data to view trends.</p>
              </div>
            )}
          </div>
        </div>

        {/* Stock Health */}
        <div className="content-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Inventory Health</h2>
              <p className="card-subtitle">Stock level segmentation</p>
            </div>
          </div>

          <div style={{ height: 240, width: '100%', position: 'relative' }}>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state">
                <p>No product inventory records</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Inventory Alerts & Top Procurement Recs */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 24, marginBottom: 24 }}>
        {/* Inventory Alerts */}
        <div className="content-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Inventory Shortage & Stockout Alerts</h2>
              <p className="card-subtitle">Items requiring immediate purchasing attention</p>
            </div>
            <button
              className="btn-secondary"
              style={{ fontSize: 12, padding: '6px 12px' }}
              onClick={() => onNavigate('inventory')}
            >
              View All
            </button>
          </div>

          <div className="table-responsive">
            <table className="saas-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Current</th>
                  <th>Min</th>
                  <th>Status</th>
                  <th>Risk Detail</th>
                </tr>
              </thead>
              <tbody>
                {data?.inventory_alerts && data.inventory_alerts.length > 0 ? (
                  data.inventory_alerts.map((item) => (
                    <tr key={item.product_id}>
                      <td style={{ fontWeight: 600 }}>{item.name}</td>
                      <td>{item.current_stock}</td>
                      <td>{item.minimum_stock}</td>
                      <td>
                        <span className={`badge ${
                          item.status === 'Critical' ? 'badge-critical' :
                          item.status === 'Low Stock' ? 'badge-low' : 'badge-overstocked'
                        }`}>
                          {item.status}
                        </span>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--slate-500)', maxWidth: 220 }}>
                        {item.reason}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--slate-400)', padding: 24 }}>
                      <ShieldCheck size={24} color="var(--success)" style={{ display: 'block', margin: '0 auto 6px' }} />
                      All inventory products are currently healthy!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Procurement Recs */}
        <div className="content-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">AI Procurement Actions</h2>
              <p className="card-subtitle">Recommended orders based on lead time & demand</p>
            </div>
            <button
              className="btn-secondary"
              style={{ fontSize: 12, padding: '6px 12px' }}
              onClick={() => onNavigate('procurement')}
            >
              Procurement Hub
            </button>
          </div>

          <div className="table-responsive">
            <table className="saas-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Order Qty</th>
                  <th>Supplier</th>
                  <th>Est. Cost</th>
                </tr>
              </thead>
              <tbody>
                {data?.top_procurement_recommendations && data.top_procurement_recommendations.length > 0 ? (
                  data.top_procurement_recommendations.map((rec) => (
                    <tr key={rec.product_id}>
                      <td style={{ fontWeight: 600 }}>{rec.product_name}</td>
                      <td>
                        <span style={{ fontWeight: 700, color: 'var(--primary)' }}>
                          +{rec.recommended_purchase_quantity}
                        </span>
                      </td>
                      <td>{rec.recommended_supplier?.name || 'Unassigned'}</td>
                      <td style={{ fontWeight: 600 }}>
                        {currency} {rec.estimated_total_cost?.toLocaleString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--slate-400)', padding: 24 }}>
                      No urgent purchase orders recommended right now.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 3: Recent Activity Stream */}
      <div className="content-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Live Business Activity Ledger</h2>
            <p className="card-subtitle">Recent sales, purchase orders, and stock movements</p>
          </div>
        </div>

        <div>
          {data?.recent_activity && data.recent_activity.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.recent_activity.map((act) => (
                <div
                  key={act.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    borderRadius: 8,
                    background: 'var(--slate-50)',
                    border: '1px solid var(--slate-100)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                      width: 8,
                      height: 8,
                      borderRadius: 9999,
                      background: act.type === 'sale' ? 'var(--success)' : act.type === 'po' ? '#8b5cf6' : 'var(--primary)'
                    }} />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--slate-900)' }}>{act.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--slate-500)' }}>{act.detail}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--slate-400)', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={12} />
                    {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <p>No recent activity recorded yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
