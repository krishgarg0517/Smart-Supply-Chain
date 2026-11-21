import csv
import io
from datetime import datetime, timedelta
from typing import Optional, Dict, Any, List
from fastapi import APIRouter, Depends, HTTPException, status, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session
from sqlalchemy import func, desc

from backend.app.database import get_db
from backend.app.models import (
    Business, Product, Sale, SaleItem, InventoryTransaction, Supplier,
    PurchaseOrder, PurchaseOrderItem, Notification
)
from backend.app.services.auth_service import get_current_business
from backend.app.services.inventory_service import InventoryService
from backend.app.services.procurement_service import ProcurementService
from backend.app.services.forecasting_service import ForecastingService

router = APIRouter(prefix="/api/analytics", tags=["Analytics & Dashboard"])

@router.get("/dashboard")
def get_dashboard_data(
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    """
    Returns aggregated live data from the database for all SaaS dashboard widgets.
    """
    # 1. Products & Inventory Stats
    products = db.query(Product).filter(Product.business_id == business.id).all()
    total_products = len(products)
    total_inventory_qty = sum(p.current_stock for p in products)
    total_inventory_val = sum(p.current_stock * p.cost_price for p in products)

    # Health categorization
    health_counts = {"Healthy": 0, "Low Stock": 0, "Critical": 0, "Stockout Risk": 0, "Overstocked": 0}
    inventory_alerts = []

    for p in products:
        health = InventoryService.get_stock_classification(p)
        status_key = health["status"]
        if status_key in health_counts:
            health_counts[status_key] += 1

        if status_key in ["Critical", "Low Stock", "Stockout Risk"]:
            inventory_alerts.append({
                "product_id": p.id,
                "name": p.name,
                "sku": p.sku,
                "current_stock": p.current_stock,
                "minimum_stock": p.minimum_stock,
                "status": status_key,
                "reason": health["reason"]
            })

    # 2. Sales Metrics
    total_sales_val = (
        db.query(func.sum(Sale.total_amount))
        .filter(Sale.business_id == business.id, Sale.status == "Completed")
        .scalar() or 0.0
    )

    # Sales trend over past 14 days
    fourteen_days_ago = datetime.utcnow() - timedelta(days=14)
    daily_sales_query = (
        db.query(
            func.date(Sale.sale_date).label("s_date"),
            func.sum(Sale.total_amount).label("daily_amount"),
            func.count(Sale.id).label("transactions_count")
        )
        .filter(
            Sale.business_id == business.id,
            Sale.status == "Completed",
            Sale.sale_date >= fourteen_days_ago
        )
        .group_by(func.date(Sale.sale_date))
        .order_by("s_date")
        .all()
    )

    sales_trend_map = {str(r.s_date): {"amount": float(r.daily_amount or 0.0), "orders": int(r.transactions_count)} for r in daily_sales_query}
    sales_trend = []
    for d in range(14):
        target = (fourteen_days_ago + timedelta(days=d+1)).strftime("%Y-%m-%d")
        entry = sales_trend_map.get(target, {"amount": 0.0, "orders": 0})
        sales_trend.append({
            "date": target,
            "revenue": round(entry["amount"], 2),
            "orders": entry["orders"]
        })

    # Category performance
    cat_query = (
        db.query(
            Product.category,
            func.sum(SaleItem.total_price).label("cat_revenue"),
            func.sum(SaleItem.quantity).label("cat_units")
        )
        .join(SaleItem, SaleItem.product_id == Product.id)
        .join(Sale, Sale.id == SaleItem.sale_id)
        .filter(Product.business_id == business.id, Sale.status == "Completed")
        .group_by(Product.category)
        .all()
    )
    category_sales = []
    for c_name, c_rev, c_units in cat_query:
        category_sales.append({
            "category": c_name or "General",
            "revenue": round(float(c_rev or 0.0), 2),
            "units_sold": int(c_units or 0)
        })

    # 3. Procurement & Purchase Orders
    pending_pos = (
        db.query(PurchaseOrder)
        .filter(
            PurchaseOrder.business_id == business.id,
            PurchaseOrder.status.in_(["Draft", "Pending Approval", "Approved", "Ordered", "Partially Received"])
        )
        .all()
    )
    pending_po_count = len(pending_pos)
    pending_po_val = sum(po.total_amount for po in pending_pos)

    # Fast Procurement Recommendations (top 5 critical)
    recs = ProcurementService.get_all_recommendations(db, business.id, only_low_stock=True)
    est_procurement_spend = sum(r["estimated_total_cost"] for r in recs)

    # 4. Recent Activity Feed (Unified from Transactions, Sales, and POs)
    activities = []
    recent_sales = (
        db.query(Sale)
        .filter(Sale.business_id == business.id)
        .order_by(Sale.created_at.desc())
        .limit(5)
        .all()
    )
    for s in recent_sales:
        activities.append({
            "id": f"sale-{s.id}",
            "type": "sale",
            "title": f"Sale Recorded: {s.invoice_number}",
            "detail": f"{s.customer_name} • {business.currency} {s.total_amount:,.2f}",
            "timestamp": s.sale_date.isoformat(),
            "status": s.status
        })

    recent_txns = (
        db.query(InventoryTransaction, Product.name)
        .join(Product, Product.id == InventoryTransaction.product_id)
        .filter(
            InventoryTransaction.business_id == business.id,
            InventoryTransaction.transaction_type.in_(["Stock Addition", "Stock Adjustment", "Purchase Received", "Damaged Stock"])
        )
        .order_by(InventoryTransaction.created_at.desc())
        .limit(5)
        .all()
    )
    for txn, p_name in recent_txns:
        sign = "+" if txn.quantity > 0 else ""
        activities.append({
            "id": f"txn-{txn.id}",
            "type": "inventory",
            "title": f"{txn.transaction_type}: {p_name}",
            "detail": f"{sign}{txn.quantity} units (Stock: {txn.stock_before} → {txn.stock_after})",
            "timestamp": txn.created_at.isoformat(),
            "status": "Completed"
        })

    recent_pos = (
        db.query(PurchaseOrder, Supplier.name)
        .join(Supplier, Supplier.id == PurchaseOrder.supplier_id)
        .filter(PurchaseOrder.business_id == business.id)
        .order_by(PurchaseOrder.created_at.desc())
        .limit(5)
        .all()
    )
    for po, s_name in recent_pos:
        activities.append({
            "id": f"po-{po.id}",
            "type": "po",
            "title": f"Purchase Order {po.po_number}",
            "detail": f"Supplier: {s_name} • {business.currency} {po.total_amount:,.2f}",
            "timestamp": po.created_at.isoformat(),
            "status": po.status
        })

    activities.sort(key=lambda x: x["timestamp"], reverse=True)
    activities = activities[:10]

    return {
        "kpis": {
            "total_products": total_products,
            "total_inventory_quantity": total_inventory_qty,
            "total_inventory_value": round(total_inventory_val, 2),
            "total_sales_revenue": round(total_sales_val, 2),
            "low_stock_products": health_counts["Low Stock"] + health_counts["Critical"],
            "products_at_stockout_risk": health_counts["Stockout Risk"] + health_counts["Critical"],
            "pending_purchase_orders": pending_po_count,
            "estimated_procurement_spending": round(est_procurement_spend, 2)
        },
        "inventory_health": health_counts,
        "sales_trend": sales_trend,
        "category_sales": category_sales,
        "inventory_alerts": inventory_alerts[:8],
        "top_procurement_recommendations": recs[:5],
        "recent_activity": activities,
        "business": {
            "name": business.name,
            "currency": business.currency,
            "industry": business.industry,
            "city": business.city
        }
    }

@router.get("/export/inventory")
def export_inventory_csv(
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    products = db.query(Product).filter(Product.business_id == business.id).all()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Product ID", "Name", "SKU", "Barcode", "Category", "Brand",
        "Cost Price", "Selling Price", "Current Stock", "Minimum Stock",
        "Lead Time Days", "Safety Stock", "Total Valuation", "Status"
    ])

    for p in products:
        health = InventoryService.get_stock_classification(p)
        writer.writerow([
            p.id, p.name, p.sku, p.barcode, p.category, p.brand,
            p.cost_price, p.selling_price, p.current_stock, p.minimum_stock,
            p.lead_time_days, p.safety_stock_level,
            round(p.current_stock * p.cost_price, 2),
            health["status"]
        ])

    return PlainTextResponse(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=inventory_report_{business.name.replace(' ', '_')}.csv"}
    )

@router.get("/export/sales")
def export_sales_csv(
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    sales = db.query(Sale).filter(Sale.business_id == business.id).order_by(Sale.sale_date.desc()).all()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Invoice Number", "Date", "Customer Name", "Total Amount", "Status", "Items Count", "Notes"
    ])

    for s in sales:
        writer.writerow([
            s.invoice_number, s.sale_date.strftime("%Y-%m-%d %H:%M"), s.customer_name,
            s.total_amount, s.status, len(s.items), s.notes
        ])

    return PlainTextResponse(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=sales_report_{business.name.replace(' ', '_')}.csv"}
    )
