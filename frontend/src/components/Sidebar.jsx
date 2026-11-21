import React from 'react';
import {
  LayoutDashboard, Package, Boxes, ShoppingCart, TrendingUp,
  Compass, Users, Scale, FileText, Cpu, ShoppingBag, Sliders,
  BarChart3, Bell, Settings
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard, section: 'Core' },
  { id: 'products', label: 'Products', icon: Package, section: 'Catalog & Stock' },
  { id: 'inventory', label: 'Inventory', icon: Boxes, section: 'Catalog & Stock' },
  { id: 'sales', label: 'Sales History', icon: ShoppingCart, section: 'Catalog & Stock' },
  { id: 'forecast', label: 'Demand Forecast', icon: TrendingUp, section: 'Intelligence' },
  { id: 'simulator', label: 'What-If Simulator', icon: Sliders, section: 'Intelligence' },
  { id: 'procurement', label: 'Procurement AI', icon: Cpu, section: 'Procurement' },
  { id: 'purchase-orders', label: 'Purchase Orders', icon: ShoppingBag, section: 'Procurement' },
  { id: 'rfq', label: 'RFQ Management', icon: FileText, section: 'Procurement' },
  { id: 'suppliers', label: 'My Suppliers', icon: Users, section: 'Suppliers' },
  { id: 'supplier-discovery', label: 'Discover Places', icon: Compass, section: 'Suppliers' },
  { id: 'supplier-compare', label: 'Compare Suppliers', icon: Scale, section: 'Suppliers' },
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3, section: 'System' },
  { id: 'notifications', label: 'Notifications', icon: Bell, section: 'System' },
  { id: 'settings', label: 'Business Profile', icon: Settings, section: 'System' },
];

export const Sidebar = ({ activeTab, onSelectTab }) => {
  const { business } = useAuth();

  const grouped = NAV_ITEMS.reduce((acc, item) => {
    if (!acc[item.section]) acc[item.section] = [];
    acc[item.section].push(item);
    return acc;
  }, {});

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="brand-icon">
          <Cpu size={22} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <span className="brand-title">SupplyAI</span>
          <span className="brand-badge">SaaS</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {Object.entries(grouped).map(([section, items]) => (
          <div key={section} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div className="nav-section-label">{section}</div>
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <div
                  key={item.id}
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectTab(item.id)}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="active-business-card">
          <span className="biz-name">{business?.name || 'My Business'}</span>
          <div className="biz-meta">
            <span>{business?.industry || 'Retail'}</span>
            <span>{business?.currency || 'INR'}</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
