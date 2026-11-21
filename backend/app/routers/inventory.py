from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.database import get_db
from backend.app.models import Product, Business, InventoryTransaction
from backend.app.schemas import InventoryAdjustment, InventoryTransactionResponse
from backend.app.services.auth_service import get_current_business
from backend.app.services.inventory_service import InventoryService
from backend.app.services.notification_service import ws_manager, NotificationService

router = APIRouter(prefix="/api/inventory", tags=["Inventory"])

@router.get("")
def get_inventory_summary(
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    products = db.query(Product).filter(Product.business_id == business.id).all()

    items = []
    total_qty = 0
    total_valuation = 0.0
    low_stock_count = 0
    critical_count = 0

    for p in products:
        total_qty += p.current_stock
        total_valuation += p.current_stock * p.cost_price

        health = InventoryService.get_stock_classification(p)
        if health["status"] in ["Low Stock", "Critical", "Stockout Risk"]:
            low_stock_count += 1
        if health["status"] == "Critical":
            critical_count += 1

        items.append({
            "id": p.id,
            "name": p.name,
            "sku": p.sku,
            "category": p.category,
            "current_stock": p.current_stock,
            "minimum_stock": p.minimum_stock,
            "lead_time_days": p.lead_time_days,
            "safety_stock_level": p.safety_stock_level,
            "cost_price": p.cost_price,
            "selling_price": p.selling_price,
            "total_value": round(p.current_stock * p.cost_price, 2),
            "status": health["status"],
            "risk_reason": health["reason"],
            "uom": p.uom
        })

    return {
        "total_products": len(products),
        "total_quantity": total_qty,
        "total_valuation": round(total_valuation, 2),
        "low_stock_count": low_stock_count,
        "critical_count": critical_count,
        "items": items
    }

@router.post("/adjust")
async def adjust_stock(
    req: InventoryAdjustment,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    txn = InventoryService.adjust_stock(
        db=db,
        business_id=business.id,
        product_id=req.product_id,
        transaction_type=req.transaction_type,
        quantity=req.quantity,
        notes=req.notes or ""
    )

    # Check if this adjustment made stock critically low
    prod = db.query(Product).filter(Product.id == req.product_id).first()
    if prod and prod.current_stock <= prod.minimum_stock:
        NotificationService.create_notification(
            db=db,
            business_id=business.id,
            title="Stock Adjustment Alert",
            message=f"Stock for '{prod.name}' adjusted to {prod.current_stock} (below minimum threshold of {prod.minimum_stock}).",
            type="low_stock",
            link="/inventory"
        )

    # Real-time WebSocket broadcast
    await ws_manager.broadcast_to_business(
        business.id,
        {
            "event": "inventory_updated",
            "product_id": req.product_id,
            "stock_after": txn.stock_after,
            "transaction_type": txn.transaction_type
        }
    )

    return {
        "status": "success",
        "message": f"Inventory updated successfully. New stock: {txn.stock_after}",
        "transaction": {
            "id": txn.id,
            "product_id": txn.product_id,
            "transaction_type": txn.transaction_type,
            "quantity": txn.quantity,
            "stock_before": txn.stock_before,
            "stock_after": txn.stock_after,
            "created_at": txn.created_at
        }
    }

@router.get("/transactions")
def get_inventory_transactions(
    product_id: Optional[int] = Query(None),
    transaction_type: Optional[str] = Query(None),
    limit: int = Query(100),
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    query = (
        db.query(InventoryTransaction, Product.name, Product.sku)
        .join(Product, Product.id == InventoryTransaction.product_id)
        .filter(InventoryTransaction.business_id == business.id)
    )

    if product_id:
        query = query.filter(InventoryTransaction.product_id == product_id)
    if transaction_type and transaction_type != "All":
        query = query.filter(InventoryTransaction.transaction_type == transaction_type)

    query = query.order_by(InventoryTransaction.created_at.desc()).limit(limit)

    results = []
    for txn, p_name, p_sku in query.all():
        results.append({
            "id": txn.id,
            "product_id": txn.product_id,
            "product_name": p_name,
            "sku": p_sku,
            "transaction_type": txn.transaction_type,
            "quantity": txn.quantity,
            "stock_before": txn.stock_before,
            "stock_after": txn.stock_after,
            "reference_id": txn.reference_id,
            "notes": txn.notes,
            "created_at": txn.created_at
        })
    return results
