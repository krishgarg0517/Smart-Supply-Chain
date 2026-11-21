import React, { useState, useEffect } from 'react';
import {
  Sliders, Play, ShieldAlert, ArrowUpRight, ArrowDownRight,
  TrendingUp, Clock, DollarSign, RefreshCw, AlertCircle
} from 'lucide-react';
import { simulatorAPI, productsAPI } from '../api';
import { useAuth } from '../context/AuthContext';

export const SimulatorPage = () => {
  const { business } = useAuth();
  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [demandChange, setDemandChange] = useState(20);
  const [leadTimeDelay, setLeadTimeDelay] = useState(5);
  const [priceChange, setPriceChange] = useState(10);
  const [safetyStockChange, setSafetyStockChange] = useState(25);
  const [simResult, setSimResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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

  const runSim = async () => {
    if (!selectedProductId) return;
    setLoading(true);
    setError('');
    try {
      const res = await simulatorAPI.run({
        product_id: parseInt(selectedProductId),
        demand_change_percent: parseFloat(demandChange),
        lead_time_delay_days: parseInt(leadTimeDelay),
        supplier_price_change_percent: parseFloat(priceChange),
        safety_stock_change_percent: parseFloat(safetyStockChange)
      });
      setSimResult(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Simulation failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedProductId) {
      runSim();
    }
  }, [selectedProductId]);

  const currency = business?.currency || 'INR';

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>What-If Supply Chain Simulator</h1>
          <p>Model demand shocks, supplier delays, and pricing shifts in an isolated digital twin sandbox</p>
        </div>
        <div className="page-actions">
          <button className="btn-primary" onClick={runSim} disabled={loading}>
            <Play size={15} /> Run Scenario
          </button>
        </div>
      </div>

      {/* Safety Notice */}
      <div style={{
        background: '#eff6ff',
        border: '1px solid #bfdbfe',
        padding: '12px 18px',
        borderRadius: 10,
        marginBottom: 24,
        display: 'flex',
        alignItems: 'center',
        gap: 12
      }}>
        <AlertCircle size={20} color="var(--primary)" />
        <span style={{ fontSize: 13, color: '#1e40af' }}>
          <b>Digital Twin Mode:</b> Simulations calculate projected stockouts and procurement impacts completely in-memory. Live inventory, purchase orders, and database balances remain strictly untouched.
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 24 }}>
        {/* Controls Column */}
        <div className="content-card">
          <h2 className="card-title" style={{ marginBottom: 16 }}>Scenario Parameters</h2>

          <div className="form-group">
            <label className="form-label">Target Product</label>
            <select
              className="form-input"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
            >
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </div>

          {/* Slider 1: Demand Change */}
          <div className="slider-group">
            <div className="slider-header">
              <span>Customer Demand Shift</span>
              <span style={{ color: demandChange > 0 ? 'var(--danger)' : 'var(--success)' }}>
                {demandChange > 0 ? `+${demandChange}%` : `${demandChange}%`}
              </span>
            </div>
            <input
              type="range"
              min="-50"
              max="100"
              step="5"
              className="range-slider"
              value={demandChange}
              onChange={(e) => setDemandChange(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--slate-400)', marginTop: 4 }}>
              <span>-50% (Slump)</span>
              <span>0% (Base)</span>
              <span>+100% (Surge)</span>
            </div>
          </div>

          {/* Slider 2: Lead Time Delay */}
          <div className="slider-group">
            <div className="slider-header">
              <span>Supplier Delivery Delay</span>
              <span style={{ color: leadTimeDelay > 0 ? 'var(--danger)' : 'var(--slate-700)' }}>
                +{leadTimeDelay} Days
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="20"
              step="1"
              className="range-slider"
              value={leadTimeDelay}
              onChange={(e) => setLeadTimeDelay(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--slate-400)', marginTop: 4 }}>
              <span>On-time</span>
              <span>+10 days</span>
              <span>+20 days</span>
            </div>
          </div>

          {/* Slider 3: Price Shift */}
          <div className="slider-group">
            <div className="slider-header">
              <span>Supplier Price Increase</span>
              <span style={{ color: priceChange > 0 ? 'var(--danger)' : 'var(--success)' }}>
                {priceChange > 0 ? `+${priceChange}%` : `${priceChange}%`}
              </span>
            </div>
            <input
              type="range"
              min="-20"
              max="50"
              step="5"
              className="range-slider"
              value={priceChange}
              onChange={(e) => setPriceChange(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--slate-400)', marginTop: 4 }}>
              <span>-20% (Discount)</span>
              <span>0%</span>
              <span>+50% (Inflation)</span>
            </div>
          </div>

          {/* Slider 4: Safety Stock */}
          <div className="slider-group">
            <div className="slider-header">
              <span>Safety Stock Buffer</span>
              <span style={{ color: 'var(--primary)' }}>
                +{safetyStockChange}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              className="range-slider"
              value={safetyStockChange}
              onChange={(e) => setSafetyStockChange(e.target.value)}
            />
          </div>

          <button
            className="btn-primary"
            style={{ width: '100%', justifyContent: 'center', marginTop: 12 }}
            onClick={runSim}
            disabled={loading}
          >
            {loading ? 'Simulating...' : 'Recalculate Impact'}
          </button>
        </div>

        {/* Results Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {simResult && (
            <>
              {/* Impact Callout Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
                <div className="kpi-card-saas" style={{ padding: 18 }}>
                  <div className="kpi-top">
                    <span className="kpi-label">Days to Stockout</span>
                    <Clock size={16} color="var(--primary)" />
                  </div>
                  <div className="kpi-val" style={{ fontSize: 24, color: simResult.simulation.days_until_stockout < 5 ? 'var(--danger)' : 'inherit' }}>
                    {simResult.simulation.days_until_stockout} days
                  </div>
                  <span className="kpi-subtext" style={{ color: simResult.impact.days_to_stockout_change < 0 ? 'var(--danger)' : 'var(--success)', fontWeight: 600 }}>
                    {simResult.impact.days_to_stockout_change} days vs baseline
                  </span>
                </div>

                <div className="kpi-card-saas" style={{ padding: 18 }}>
                  <div className="kpi-top">
                    <span className="kpi-label">Extra Units Required</span>
                    <TrendingUp size={16} color="#f59e0b" />
                  </div>
                  <div className="kpi-val" style={{ fontSize: 24 }}>
                    +{simResult.impact.additional_units_needed} units
                  </div>
                  <span className="kpi-subtext">To maintain target safety level</span>
                </div>

                <div className="kpi-card-saas" style={{ padding: 18 }}>
                  <div className="kpi-top">
                    <span className="kpi-label">Procurement Cost Delta</span>
                    <DollarSign size={16} color="#16a34a" />
                  </div>
                  <div className="kpi-val" style={{ fontSize: 24, color: simResult.impact.procurement_cost_delta > 0 ? 'var(--danger)' : 'inherit' }}>
                    {currency} {simResult.impact.procurement_cost_delta?.toLocaleString()}
                  </div>
                  <span className="kpi-subtext">Estimated budget shift</span>
                </div>
              </div>

              {/* Side by side comparison table */}
              <div className="content-card">
                <h3 className="card-title" style={{ fontSize: 16, marginBottom: 14 }}>
                  Baseline vs Scenario Comparison Matrix
                </h3>

                <div className="table-responsive">
                  <table className="saas-table">
                    <thead>
                      <tr>
                        <th>Metric</th>
                        <th>Baseline (Actual)</th>
                        <th>Simulated Scenario</th>
                        <th>Delta Impact</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ fontWeight: 600 }}>Average Daily Demand</td>
                        <td>{simResult.baseline.avg_daily_demand} units/day</td>
                        <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{simResult.simulation.avg_daily_demand} units/day</td>
                        <td>{simResult.impact.demand_delta > 0 ? `+${simResult.impact.demand_delta}` : simResult.impact.demand_delta} units/day</td>
                      </tr>
                      <tr>
                        <td style={{ fontWeight: 600 }}>Supplier Lead Time</td>
                        <td>{simResult.baseline.lead_time_days} days</td>
                        <td style={{ fontWeight: 700 }}>{simResult.simulation.lead_time_days} days</td>
                        <td style={{ color: leadTimeDelay > 0 ? 'var(--danger)' : 'inherit' }}>+{leadTimeDelay} days</td>
                      </tr>
                      <tr>
                        <td style={{ fontWeight: 600 }}>Calculated Reorder Point</td>
                        <td>{simResult.baseline.reorder_point} units</td>
                        <td style={{ fontWeight: 700 }}>{simResult.simulation.reorder_point} units</td>
                        <td>+{simResult.simulation.reorder_point - simResult.baseline.reorder_point} units</td>
                      </tr>
                      <tr>
                        <td style={{ fontWeight: 600 }}>Projected Stockout Date</td>
                        <td>{simResult.baseline.expected_stockout_date || 'N/A'}</td>
                        <td style={{ fontWeight: 700, color: 'var(--danger)' }}>{simResult.simulation.expected_stockout_date || 'N/A'}</td>
                        <td>{simResult.impact.days_to_stockout_change} days difference</td>
                      </tr>
                      <tr>
                        <td style={{ fontWeight: 600 }}>Supplier Unit Price</td>
                        <td>{currency} {simResult.baseline.unit_price}</td>
                        <td style={{ fontWeight: 700 }}>{currency} {simResult.simulation.unit_price}</td>
                        <td>+{priceChange}%</td>
                      </tr>
                      <tr>
                        <td style={{ fontWeight: 600 }}>Total Purchase Cost</td>
                        <td>{currency} {simResult.baseline.estimated_procurement_cost?.toLocaleString()}</td>
                        <td style={{ fontWeight: 800, color: 'var(--primary)', fontSize: 15 }}>
                          {currency} {simResult.simulation.estimated_procurement_cost?.toLocaleString()}
                        </td>
                        <td style={{ fontWeight: 700, color: simResult.impact.procurement_cost_delta > 0 ? 'var(--danger)' : 'var(--success)' }}>
                          +{currency} {simResult.impact.procurement_cost_delta?.toLocaleString()}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
