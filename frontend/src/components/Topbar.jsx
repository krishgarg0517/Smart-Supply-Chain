import React, { useState, useEffect } from 'react';
import { Search, Bell, Sparkles, RefreshCw, LogOut, Building, CheckCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { notificationsAPI, demoAPI } from '../api';

export const Topbar = ({ onSelectTab }) => {
  const { user, business, businesses, switchBusiness, logout, refreshBusiness } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchNotifs = async () => {
    try {
      const res = await notificationsAPI.getAll(8);
      setNotifications(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 15000);
    return () => clearInterval(interval);
  }, [business?.id]);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const handleMarkAllRead = async () => {
    try {
      await notificationsAPI.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const handleSeedDemo = async () => {
    if (!window.confirm('Populate realistic products, 45-day sales history, suppliers and purchase orders for this business?')) return;
    setSeeding(true);
    try {
      await demoAPI.seed();
      setMsg('Demo data loaded successfully!');
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (e) {
      alert('Failed to seed demo data: ' + (e.response?.data?.detail || e.message));
      setSeeding(false);
    }
  };

  const handleResetDemo = async () => {
    if (!window.confirm('Reset and clear data for THIS business account? Other accounts are untouched.')) return;
    setSeeding(true);
    try {
      await demoAPI.reset();
      setMsg('Business data cleared.');
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (e) {
      alert('Failed to reset data');
      setSeeding(false);
    }
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        {/* Business Selector */}
        {businesses && businesses.length > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Building size={16} color="var(--slate-500)" />
            <select
              className="select-filter"
              value={business?.id || ''}
              onChange={(e) => switchBusiness(e.target.value)}
              style={{ fontWeight: 600 }}
            >
              {businesses.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="search-input-wrapper">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Quick search products, SKUs, suppliers, orders..."
            onKeyDown={(e) => {
              if (e.key === 'Enter') onSelectTab('products');
            }}
          />
        </div>
      </div>

      <div className="topbar-right">
        {msg && <span style={{ fontSize: 12, color: 'var(--success)', fontWeight: 600 }}>{msg}</span>}

        <button
          className="demo-seed-btn"
          onClick={handleSeedDemo}
          disabled={seeding}
          title="Seed realistic 45-day sales time-series, suppliers and products"
        >
          <Sparkles size={14} />
          <span>{seeding ? 'Seeding...' : 'Load Demo Data'}</span>
        </button>

        <button
          className="icon-btn"
          onClick={handleResetDemo}
          title="Clear data for this business"
          style={{ width: 34, height: 34 }}
        >
          <RefreshCw size={14} />
        </button>

        {/* Notifications */}
        <div style={{ position: 'relative' }}>
          <button
            className="icon-btn"
            onClick={() => setShowNotifs(!showNotifs)}
            title="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="badge-dot" />}
          </button>

          {showNotifs && (
            <div className="notif-dropdown">
              <div className="notif-header">
                <span>Notifications ({unreadCount} new)</span>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}
                  >
                    <CheckCheck size={14} /> Mark all read
                  </button>
                )}
              </div>
              <div className="notif-list">
                {notifications.length === 0 ? (
                  <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--slate-400)', fontSize: 13 }}>
                    No notifications yet
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`notif-item ${!n.is_read ? 'unread' : ''}`}
                      onClick={() => {
                        setShowNotifs(false);
                        onSelectTab('notifications');
                      }}
                    >
                      <div className="notif-item-title">{n.title}</div>
                      <div className="notif-item-msg">{n.message}</div>
                      <div className="notif-item-time">{new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div className="user-profile-menu" onClick={logout} title="Click to logout">
          <div className="user-avatar">
            {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
          </div>
          <div className="user-info">
            <span className="user-name">{user?.full_name || 'Business User'}</span>
            <span className="user-role">{business?.name || 'Owner'} • Logout</span>
          </div>
          <LogOut size={16} color="var(--slate-400)" style={{ marginLeft: 6 }} />
        </div>
      </div>
    </header>
  );
};
