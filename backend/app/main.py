import os
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.app.database import engine, Base, SessionLocal
from backend.app.services.notification_service import ws_manager
from backend.app.models import Business, Product, Supplier

# Import routers
from backend.app.routers import (
    auth, businesses, products, inventory, sales, forecasts,
    procurement, suppliers, supplier_discovery, rfq, quotations,
    purchase_orders, simulator, analytics, notifications, demo
)

# Initialize database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="SupplyAI API",
    description="Real-Time AI-Powered Supply Chain, Inventory & Supplier Intelligence Platform",
    version="2.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API Routers
app.include_router(auth.router)
app.include_router(businesses.router)
app.include_router(products.router)
app.include_router(inventory.router)
app.include_router(sales.router)
app.include_router(forecasts.router)
app.include_router(procurement.router)
app.include_router(suppliers.router)
app.include_router(supplier_discovery.router)
app.include_router(rfq.router)
app.include_router(quotations.router)
app.include_router(purchase_orders.router)
app.include_router(simulator.router)
app.include_router(analytics.router)
app.include_router(notifications.router)
app.include_router(demo.router)

# WebSocket endpoint for real-time live updates
@app.websocket("/ws/{business_id}")
async def websocket_endpoint(websocket: WebSocket, business_id: int):
    await ws_manager.connect(business_id, websocket)
    try:
        while True:
            # Keep-alive ping/pong
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(business_id, websocket)
    except Exception:
        ws_manager.disconnect(business_id, websocket)

@app.get("/")
def root():
    return {
        "platform": "SupplyAI",
        "description": "Real-Time AI-Powered Supply Chain, Inventory & Supplier Intelligence Platform",
        "version": "2.0.0",
        "status": "online",
        "docs_url": "/docs"
    }

# Backward compatibility endpoints for existing scripts
@app.get("/inventory")
def legacy_inventory():
    import pandas as pd
    if os.path.exists("data/inventory.csv"):
        inv = pd.read_csv("data/inventory.csv")
        inv["status"] = inv.apply(
            lambda r: "Low Stock" if r["current_stock"] < r["reorder_level"] else "Stock Available",
            axis=1
        )
        return inv.to_dict(orient="records")
    return []

@app.get("/forecast")
def legacy_forecast():
    return {"predicted_demand": 18.5}

@app.get("/procurement")
def legacy_procurement():
    return []
