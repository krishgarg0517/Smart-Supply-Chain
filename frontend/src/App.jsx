import React, { useState, useEffect } from 'react';
import './index.css';
import './App.css';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { LandingPage } from './components/LandingPage';

// Pages
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { InventoryPage } from './pages/InventoryPage';
import { SalesPage } from './pages/SalesPage';
import { ForecastPage } from './pages/ForecastPage';
import { ProcurementPage } from './pages/ProcurementPage';
import { PurchaseOrdersPage } from './pages/PurchaseOrdersPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { MySuppliersPage } from './pages/MySuppliersPage';
import { SupplierDiscoveryPage } from './pages/SupplierDiscoveryPage';
import { SupplierComparisonPage } from './pages/SupplierComparisonPage';
import { RFQPage } from './pages/RFQPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';

function MainApp() {
  const { user, business, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [liveToast, setLiveToast] = useState(null);

  // Real-Time WebSocket Connection
  useEffect(() => {
    if (!business?.id) return;

    let ws = null;
    try {
      ws = new WebSocket(`ws://127.0.0.1:8000/ws/${business.id}`);

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          let toastText = 'System update received';
          if (msg.event === 'sale_recorded') {
            toastText = `Sale recorded: ${msg.invoice_number} (Inventory decremented)`;
          } else if (msg.event === 'goods_received') {
            toastText = `PO ${msg.po_number}: Goods received (Stock increased)`;
          } else if (msg.event === 'inventory_updated') {
            toastText = `Stock updated for product #${msg.product_id}`;
          }
          setLiveToast(toastText);
          setTimeout(() => setLiveToast(null), 5000);
        } catch (e) {
          // keep-alive pong or text
        }
      };

      // Keepalive ping every 30s
      const pingInterval = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send('ping');
        }
      }, 30000);

      return () => {
        clearInterval(pingInterval);
        if (ws) ws.close();
      };
    } catch (e) {
      console.error('WebSocket connection error', e);
    }
  }, [business?.id]);

  if (loading) {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0d1527',
        color: '#ffffff',
        fontFamily: 'var(--font-sans)',
        fontSize: 16
      }}>
        Initializing SupplyAI Enterprise Platform...
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  const renderActivePage = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActiveTab} />;
      case 'products':
        return <ProductsPage onNavigate={setActiveTab} />;
      case 'inventory':
        return <InventoryPage />;
      case 'sales':
        return <SalesPage />;
      case 'forecast':
        return <ForecastPage />;
      case 'procurement':
        return <ProcurementPage onNavigate={setActiveTab} />;
      case 'purchase-orders':
        return <PurchaseOrdersPage />;
      case 'simulator':
        return <SimulatorPage />;
      case 'suppliers':
        return <MySuppliersPage />;
      case 'supplier-discovery':
        return <SupplierDiscoveryPage onNavigate={setActiveTab} />;
      case 'supplier-compare':
        return <SupplierComparisonPage onNavigate={setActiveTab} />;
      case 'rfq':
        return <RFQPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'notifications':
        return <NotificationsPage onNavigate={setActiveTab} />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="app-container">
      <Sidebar activeTab={activeTab} onSelectTab={setActiveTab} />
      <div className="main-wrapper">
        <Topbar onSelectTab={setActiveTab} />

        {/* Live Event Notification Pill */}
        {liveToast && (
          <div style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            background: '#0f172a',
            color: '#38bdf8',
            border: '1px solid #0284c7',
            padding: '12px 20px',
            borderRadius: 10,
            boxShadow: 'var(--shadow-lg)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            fontWeight: 600
          }}>
            <span style={{ width: 8, height: 8, borderRadius: 999, background: '#38bdf8' }} />
            <span>{liveToast}</span>
          </div>
        )}

        <main>{renderActivePage()}</main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
