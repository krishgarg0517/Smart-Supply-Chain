import React, { useState, useEffect } from 'react';
import {
  Bell, CheckCheck, Clock, AlertTriangle, ShieldAlert,
  ShoppingBag, CheckCircle, Filter
} from 'lucide-react';
import { notificationsAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const NotificationsPage = ({ onNavigate }) => {
  const { business } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const fetchNotifs = async () => {
    try {
      setLoading(true);
      const res = await notificationsAPI.getAll(100);
      setNotifications(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifs();
  }, [business?.id]);

  const handleMarkRead = async (id) => {
    try {
      await notificationsAPI.markRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationsAPI.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const filtered = notifications.filter(n => {
    if (filter === 'Unread') return !n.is_read;
    if (filter === 'Low Stock') return n.type === 'low_stock' || n.type === 'critical_stock';
    if (filter === 'Purchase Orders') return n.type === 'po_status' || n.type === 'delivery';
    return true;
  });

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Notification Center</h1>
          <p>Real-time system events, shortage alerts, and procurement milestones</p>
        </div>
        <div className="page-actions">
          <button className="btn-secondary" onClick={handleMarkAll}>
            <CheckCheck size={15} /> Mark All as Read
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="content-card" style={{ padding: '12px 20px', marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          {['All', 'Unread', 'Low Stock', 'Purchase Orders'].map(tab => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              style={{
                background: filter === tab ? 'var(--primary)' : 'transparent',
                color: filter === tab ? 'white' : 'var(--slate-600)',
                border: 'none',
                padding: '6px 14px',
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Notifications List */}
      <div className="content-card" style={{ padding: 0 }}>
        {filtered.length === 0 ? (
          <div className="empty-state">
            <Bell size={36} className="empty-state-icon" />
            <div className="empty-state-title">No notifications</div>
            <div className="empty-state-desc">You are completely up to date.</div>
          </div>
        ) : (
          <div>
            {filtered.map(n => (
              <div
                key={n.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  padding: '16px 24px',
                  borderBottom: '1px solid var(--slate-100)',
                  background: n.is_read ? '#ffffff' : '#f8faff',
                  transition: 'background 0.15s'
                }}
              >
                <div style={{ display: 'flex', gap: 14 }}>
                  <div style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: n.type.includes('stock') ? '#fef2f2' : n.type.includes('po') ? '#ede9fe' : '#eff6ff',
                    color: n.type.includes('stock') ? '#dc2626' : n.type.includes('po') ? '#7c3aed' : '#2563eb',
                    flexShrink: 0
                  }}>
                    {n.type.includes('stock') ? <AlertTriangle size={18} /> :
                     n.type.includes('po') ? <ShoppingBag size={18} /> : <Bell size={18} />}
                  </div>

                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--slate-900)' }}>
                      {n.title} {!n.is_read && <span style={{ color: 'var(--primary)', fontSize: 12 }}>● New</span>}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--slate-600)', marginTop: 4 }}>
                      {n.message}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--slate-400)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Clock size={11} /> {new Date(n.created_at).toLocaleString()}
                    </div>
                  </div>
                </div>

                {!n.is_read && (
                  <button
                    className="btn-secondary"
                    style={{ fontSize: 11, padding: '4px 10px', flexShrink: 0 }}
                    onClick={() => handleMarkRead(n.id)}
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
