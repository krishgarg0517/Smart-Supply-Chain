# SupplyAI — Real-Time AI Supply Chain, Inventory & Supplier Intelligence Platform

**SupplyAI** is a multi-business, AI-powered supply chain management and inventory intelligence SaaS platform. It transforms manual inventory records into a real-time, automated transactional system powered by machine learning demand forecasting, intelligent replenishment calculations, multi-criteria vendor scoring, RFQs, and what-if simulation.

---

## 🌟 Key Product Differentiators

1. **Multi-Business Architecture & Data Isolation**: Strict tenant isolation across registered businesses (Retail, Electronics, Apparel, Grocery, Warehouses). Users cannot see or modify other businesses' data.
2. **Sales-Driven AI Demand Forecasting**: Multi-horizon (7, 14, 30 days) demand predictions engineered on actual chronological sales time-series using XGBoost (lags, rolling 7d/14d means, seasonality) with MAE & RMSE evaluation metrics and transparent cold-start baselines.
3. **Dynamic Transactional Inventory**: Eliminates fixed stock numbers. All inventory changes are driven by an immutable audit trail (`Sale`, `Purchase Received`, `Stock Addition`, `Adjustment`, `Damaged`, `Return`).
4. **Safety Stock & Reorder Point Calculations**:
   $$\text{Reorder Point} = \text{Demand During Lead Time} + \text{Safety Stock}$$
   $$\text{Recommended Purchase} = \max(0, \text{Target Stock} - \text{Available Stock} - \text{Incoming Stock})$$
   Deduplicates pending Purchase Orders to avoid over-purchasing.
5. **Multi-Criteria Supplier Intelligence**: Configurable scoring algorithm evaluating Price (35%), Delivery Speed (30%), Rating (20%), and Payment Terms (15%) with badges (*Best Price*, *Fastest Delivery*, *Highest Rating*, *Best Overall Match*).
6. **Request for Quotation (RFQ) Workflow**: Solicit vendor bids for items, send emails when SMTP is configured, and log vendor quotations.
7. **Purchase Order & Goods-Receiving Lifecycle**: Track statuses from `Draft` $\rightarrow$ `Approved` $\rightarrow$ `Ordered` $\rightarrow$ `Partially Received` $\rightarrow$ `Received`. Inventory automatically increases only upon goods receipt.
8. **What-If Supply Chain Simulator**: In-memory digital twin allowing managers to test demand spikes (+20%), supplier delivery delays (+5 days), and price hikes (+10%) without altering live database stock.
9. **Real-Time WebSockets & Notifications**: In-app notifications and WebSocket broadcasts trigger live dashboard updates when sales are recorded or shipments received.

---

## 🏗️ Technology Stack

- **Backend**: Python 3.11+, FastAPI, SQLAlchemy, Pydantic v2, PyJWT, Bcrypt, WebSockets, HTTPX.
- **Frontend**: React 19, Vite, Lucide React, Recharts, Axios, bespoke modern SaaS CSS design tokens.
- **Machine Learning**: XGBoost, Scikit-learn, Pandas, NumPy.
- **Database**: PostgreSQL (primary production) / SQLite with WAL mode (local zero-setup development).
- **Integrations**: SMTP email gateway.

---

## 📂 Project Structure

```
Smart-Supply-Chain/
├── backend/
│   ├── app/
│   │   ├── config.py                 # Environment settings
│   │   ├── database.py               # SQLAlchemy engine & SQLite WAL config
│   │   ├── main.py                   # FastAPI app, CORS, WebSockets
│   │   ├── models/                   # 18 Normalized database entities
│   │   ├── schemas/                  # Pydantic v2 schemas
│   │   ├── routers/                  # 16 REST API route modules
│   │   └── services/                 # Forecasting, Inventory, Places, Demo, POs
│   ├── tests/
│   │   ├── run_tests.py              # 22 Comprehensive automated test suites
│   │   └── run_e2e_suite.py          # End-to-end server test runner
│   ├── Dockerfile
│   └── main.py                       # Top-level backend entrypoint
├── frontend/
│   ├── src/
│   │   ├── components/               # Sidebar, Topbar, LandingPage
│   │   ├── context/                  # AuthContext (JWT, active business switcher)
│   │   ├── pages/                    # 14 SaaS feature pages
│   │   ├── api.js                    # Axios client & route helpers
│   │   ├── App.jsx                   # Application layout & WebSocket receiver
│   │   └── App.css / index.css       # Complete modern SaaS design system
│   ├── package.json
│   └── vite.config.js
├── data/
│   ├── train.csv                     # Historical benchmark dataset
│   ├── inventory.csv
│   └── suppliers.csv
├── ml/
│   ├── train_model.py
│   └── demand_forecasting_model.json
├── docker-compose.yml
├── requirements.txt
├── .env.example
└── README.md
```

---

## 🚀 Quick Start Guide

### 1. Backend Setup

```bash
# Clone or navigate to the repository
cd Smart-Supply-Chain

# Activate your virtual environment (Windows PowerShell)
.\venv\Scripts\Activate.ps1
# On Linux/macOS: source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start the FastAPI backend server
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

The interactive Swagger API documentation is available at: **http://127.0.0.1:8000/docs**

### 2. Frontend Setup

In a new terminal window:

```bash
cd Smart-Supply-Chain/frontend

# Install dependencies (if not already installed)
npm install

# Start Vite development server
npm run dev
```

The SupplyAI web application will run at: **http://localhost:5173**

---

## 🧪 Running the Automated Verification Test Suite

SupplyAI includes an end-to-end test suite testing all 22 core workflows:

```bash
python -u backend/tests/run_e2e_suite.py
```

### Verified Test Workflows:
1. `Root status API online check`
2. `User registration with Bcrypt hashing`
3. `User login and JWT bearer token issuance`
4. `Business profile creation & membership initialization`
5. `Multi-tenant onboarding (User B / Business B)`
6. `Strict cross-tenant data isolation (User B 403 Forbidden on Business A)`
7. `Product creation with unique SKU per business`
8. `Sales recording with automatic stock deduction`
9. `Insufficient stock protection (prevent selling more than available)`
10. `Safe sale cancellation & automatic stock restoration`
11. `Inventory adjustments & immutable movement ledger`
12. `Manual supplier creation & product-supplier mapping`
13. `Supplier comparison with configurable weights & badges`
14. `Request For Quotation (RFQ) creation & quotation response logging`
15. `AI demand forecasting with rolling lag features and cold-start baseline`
16. `Procurement engine calculations (reorder point, safety stock, incoming POs)`
17. `Purchase Order lifecycle, partial goods receipt & automated stock increment`
18. `What-If simulator (in-memory scenario testing without database mutation)`
19. `Executive dashboard KPI aggregation and sales velocity charts`
20. `Realistic 45-day demo data seeding for showcasing`
21. `Safe demo reset (clearing single business without affecting others)`

---

## ⚡ 1-Click Sandbox Demo Data

To showcase the platform with realistic, enterprise-grade data:
1. Open the application at `http://localhost:5173`.
2. Click **"Instant 1-Click Sandbox Demo"** on the landing page (or click **"Load Demo Data"** in the top navigation bar).
3. The platform instantly populates:
   - 6 Realistic Products (Samsung 55" TV, Dell Inspiron Laptop, HP LaserJet, Cotton Shirt, Coca-Cola pack, SKF Industrial Bearings)
   - 45 days of daily continuous sales transactions
   - 4 Regional Suppliers
   - Active quotations and purchase orders
   - Real-time stockout alerts
4. Click the **Reset** icon anytime to safely clear sample data.

---

## 🔑 External Integrations Setup

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

### SMTP Email for RFQs (Optional)
```env
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USER=postmaster@yourdomain.com
SMTP_PASSWORD=your_smtp_password
SMTP_FROM=procurement@supplyai.internal
```

---

## 🐳 Docker Deployment

To launch the full production stack using Docker Compose:

```bash
docker-compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8000`
- Swagger Docs: `http://localhost:8000/docs`

---

## 📄 License
MIT License. Built for enterprise supply chain and inventory intelligence.
