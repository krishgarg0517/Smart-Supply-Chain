import React, { useState, useEffect } from 'react';
import {
  BarChart3, Download, TrendingUp, DollarSign, Calendar,
  PieChart as PieIcon, RefreshCw, FileSpreadsheet
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, PieChart, Pie, Cell, Legend
} from 'recharts';
import { analyticsAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const AnalyticsPage = () => {
  const { business } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const res = await analyticsAPI.getDashboard();
        setData(res.data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, [business?.id]);

  const currency = business?.currency || 'INR';

  const handleExportCSV = async (type) => {
    try {
      const res = type === 'inventory'
        ? await analyticsAPI.exportInventoryCSV()
        : await analyticsAPI.exportSalesCSV();
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', type === 'inventory' ? 'inventory_report.csv' : 'sales_report.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      alert('Failed to export CSV: ' + (e.response?.data?.detail || e.message));
    }
  };

  const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Analytics & Enterprise Reporting</h1>
          <p>Comprehensive category performance, revenue velocity and one-click data exports</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            onClick={() => handleExportCSV('inventory')}
            className="btn-secondary"
          >
            <Download size={15} /> Export Inventory CSV
          </button>
          <button
            type="button"
            onClick={() => handleExportCSV('sales')}
            className="btn-secondary"
          >
            <FileSpreadsheet size={15} /> Export Sales CSV
          </button>
        </div>
      </div>

      {/* Row 1: Category Revenue Breakdown */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 24, marginBottom: 24 }}>
        <div className="content-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Revenue Contribution by Category</h2>
              <p className="card-subtitle">Aggregated sales performance across product lines</p>
            </div>
          </div>

          <div style={{ height: 280, width: '100%' }}>
            {data?.category_sales && data.category_sales.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.category_sales} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(val) => [`${currency} ${val.toLocaleString()}`, 'Revenue']}
                  />
                  <Bar dataKey="revenue" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state">
                <p>No sales recorded yet across categories</p>
              </div>
            )}
          </div>
        </div>

        <div className="content-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Units Sold by Category</h2>
              <p className="card-subtitle">Volume share</p>
            </div>
          </div>

          <div style={{ height: 260, width: '100%' }}>
            {data?.category_sales && data.category_sales.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.category_sales}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    dataKey="units_sold"
                    nameKey="category"
                  >
                    {data.category_sales.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state">
                <p>No volume data</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Category Details Table */}
      <div className="content-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Category Sales & Turnover Summary</h2>
          </div>
        </div>

        <div className="table-responsive">
          <table className="saas-table">
            <thead>
              <tr>
                <th>Product Category</th>
                <th>Units Sold</th>
                <th>Total Revenue Generated</th>
                <th>Revenue Share</th>
              </tr>
            </thead>
            <tbody>
              {data?.category_sales && data.category_sales.length > 0 ? (
                (() => {
                  const totalRev = data.category_sales.reduce((s, c) => s + c.revenue, 0) || 1;
                  return data.category_sales.map((c, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 700 }}>{c.category}</td>
                      <td><b>{c.units_sold}</b> units</td>
                      <td style={{ fontWeight: 700 }}>{currency} {c.revenue?.toLocaleString()}</td>
                      <td>
                        <span style={{ fontWeight: 600, color: 'var(--primary)' }}>
                          {((c.revenue / totalRev) * 100).toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  ));
                })()
              ) : (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: 32, color: 'var(--slate-400)' }}>
                    No category data available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
