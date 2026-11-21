from typing import List, Optional
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel

from backend.app.database import get_db
from backend.app.models import Business, Product, Supplier, PurchaseOrder, PurchaseOrderItem
from backend.app.services.auth_service import get_current_business
from backend.app.services.procurement_service import ProcurementService
from backend.app.services.notification_service import ws_manager, NotificationService

router = APIRouter(prefix="/api/procurement", tags=["Procurement Engine"])

class CreatePOFromRec(BaseModel):
    product_id: int
    supplier_id: int
    purchase_quantity: int
    unit_price: float
    expected_delivery_days: Optional[int] = 3
    notes: Optional[str] = ""

@router.get("/recommendations")
def get_procurement_recommendations(
    only_needed: bool = Query(False),
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    recs = ProcurementService.get_all_recommendations(
        db=db,
        business_id=business.id,
        only_low_stock=only_needed
    )

    total_est_cost = sum(r["estimated_total_cost"] for r in recs if r["recommended_purchase_quantity"] > 0)
    items_to_order = sum(1 for r in recs if r["recommended_purchase_quantity"] > 0)

    return {
        "total_analyzed": len(recs),
        "items_needing_reorder": items_to_order,
        "estimated_procurement_spend": round(total_est_cost, 2),
        "recommendations": recs
    }

@router.post("/create-po-from-rec")
async def create_po_from_recommendation(
    req: CreatePOFromRec,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    if req.purchase_quantity <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Purchase quantity must be greater than 0"
        )

    product = db.query(Product).filter(
        Product.id == req.product_id,
        Product.business_id == business.id
    ).first()

    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    supplier = db.query(Supplier).filter(
        Supplier.id == req.supplier_id,
        Supplier.business_id == business.id
    ).first()

    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    # Generate PO number
    po_count = db.query(PurchaseOrder).filter(PurchaseOrder.business_id == business.id).count()
    po_number = f"PO-{business.id}-{datetime.utcnow().year}-{po_count + 1:04d}"

    expected_delivery = datetime.utcnow() + timedelta(days=req.expected_delivery_days or supplier.delivery_days or 3)
    total_cost = round(req.purchase_quantity * req.unit_price, 2)

    po = PurchaseOrder(
        business_id=business.id,
        po_number=po_number,
        supplier_id=supplier.id,
        order_date=datetime.utcnow(),
        expected_delivery_date=expected_delivery,
        status="Ordered",
        total_amount=total_cost,
        notes=req.notes or f"Generated automatically from AI procurement recommendation for {product.name}",
        created_at=datetime.utcnow()
    )
    db.add(po)
    db.flush()

    po_item = PurchaseOrderItem(
        po_id=po.id,
        product_id=product.id,
        quantity_ordered=req.purchase_quantity,
        quantity_received=0,
        unit_price=req.unit_price,
        total_price=total_cost
    )
    db.add(po_item)
    db.commit()
    db.refresh(po)

    NotificationService.create_notification(
        db=db,
        business_id=business.id,
        title="Purchase Order Created",
        message=f"Purchase order {po_number} created for {req.purchase_quantity} {product.uom} of '{product.name}' with {supplier.name}.",
        type="procurement",
        link="/purchase-orders"
    )

    await ws_manager.broadcast_to_business(
        business.id,
        {
            "event": "po_created",
            "po_number": po_number,
            "total_amount": total_cost
        }
    )

    return {
        "status": "success",
        "message": f"Purchase order {po_number} created successfully",
        "purchase_order": {
            "id": po.id,
            "po_number": po.po_number,
            "supplier_name": supplier.name,
            "product_name": product.name,
            "quantity_ordered": req.purchase_quantity,
            "total_amount": total_cost,
            "status": po.status
        }
    }
