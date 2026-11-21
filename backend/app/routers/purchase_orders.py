from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models import (
    PurchaseOrder, PurchaseOrderItem, Product, Supplier, Business, InventoryTransaction
)
from backend.app.schemas import (
    POCreate, POResponse, POStatusUpdate, POReceiveRequest, POItemResponse
)
from backend.app.services.auth_service import get_current_business
from backend.app.services.inventory_service import InventoryService
from backend.app.services.notification_service import ws_manager, NotificationService

router = APIRouter(prefix="/api/purchase-orders", tags=["Purchase Orders"])

@router.get("", response_model=List[POResponse])
def list_purchase_orders(
    status_filter: Optional[str] = Query(None),
    supplier_id: Optional[int] = Query(None),
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    query = db.query(PurchaseOrder).filter(PurchaseOrder.business_id == business.id)

    if status_filter and status_filter != "All":
        query = query.filter(PurchaseOrder.status == status_filter)
    if supplier_id:
        query = query.filter(PurchaseOrder.supplier_id == supplier_id)

    orders = query.order_by(PurchaseOrder.created_at.desc()).all()

    results = []
    for po in orders:
        items_data = []
        for it in po.items:
            items_data.append({
                "id": it.id,
                "product_id": it.product_id,
                "product_name": it.product.name if it.product else "",
                "sku": it.product.sku if it.product else "",
                "quantity_ordered": it.quantity_ordered,
                "quantity_received": it.quantity_received,
                "unit_price": it.unit_price,
                "total_price": it.total_price
            })
        results.append({
            "id": po.id,
            "po_number": po.po_number,
            "supplier_id": po.supplier_id,
            "supplier_name": po.supplier.name if po.supplier else "",
            "order_date": po.order_date,
            "expected_delivery_date": po.expected_delivery_date,
            "status": po.status,
            "total_amount": po.total_amount,
            "notes": po.notes or "",
            "created_at": po.created_at,
            "updated_at": po.updated_at,
            "items": items_data
        })
    return results

@router.post("", response_model=POResponse)
async def create_purchase_order(
    req: POCreate,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    if not req.items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Purchase order must contain at least one item"
        )

    supplier = db.query(Supplier).filter(
        Supplier.id == req.supplier_id,
        Supplier.business_id == business.id
    ).first()

    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    count = db.query(PurchaseOrder).filter(PurchaseOrder.business_id == business.id).count()
    po_no = f"PO-{business.id}-{datetime.utcnow().year}-{count + 1:04d}"

    expected_delivery = req.expected_delivery_date or (datetime.utcnow() + timedelta(days=supplier.delivery_days or 3))

    po = PurchaseOrder(
        business_id=business.id,
        po_number=po_no,
        supplier_id=supplier.id,
        order_date=datetime.utcnow(),
        expected_delivery_date=expected_delivery,
        status="Draft",
        total_amount=0.0,
        notes=req.notes or "",
        created_at=datetime.utcnow()
    )
    db.add(po)
    db.flush()

    total_cost = 0.0
    items_out = []

    for it in req.items:
        product = db.query(Product).filter(
            Product.id == it.product_id,
            Product.business_id == business.id
        ).first()

        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product ID {it.product_id} not found"
            )

        item_total = round(it.quantity_ordered * it.unit_price, 2)
        total_cost += item_total

        po_item = PurchaseOrderItem(
            po_id=po.id,
            product_id=product.id,
            quantity_ordered=it.quantity_ordered,
            quantity_received=0,
            unit_price=it.unit_price,
            total_price=item_total
        )
        db.add(po_item)
        items_out.append({
            "id": 0,
            "product_id": product.id,
            "product_name": product.name,
            "sku": product.sku,
            "quantity_ordered": it.quantity_ordered,
            "quantity_received": 0,
            "unit_price": it.unit_price,
            "total_price": item_total
        })

    po.total_amount = round(total_cost, 2)
    db.commit()
    db.refresh(po)

    return {
        "id": po.id,
        "po_number": po.po_number,
        "supplier_id": po.supplier_id,
        "supplier_name": supplier.name,
        "order_date": po.order_date,
        "expected_delivery_date": po.expected_delivery_date,
        "status": po.status,
        "total_amount": po.total_amount,
        "notes": po.notes or "",
        "created_at": po.created_at,
        "updated_at": po.updated_at,
        "items": items_out
    }

@router.put("/{id}/status")
async def update_po_status(
    id: int,
    req: POStatusUpdate,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    po = db.query(PurchaseOrder).filter(
        PurchaseOrder.id == id,
        PurchaseOrder.business_id == business.id
    ).first()

    if not po:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase order not found")

    allowed_statuses = ["Draft", "Pending Approval", "Approved", "Ordered", "Cancelled"]
    if req.status not in allowed_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status '{req.status}'. Use goods-receipt endpoint for receiving orders."
        )

    old_status = po.status
    po.status = req.status
    po.updated_at = datetime.utcnow()
    db.commit()

    NotificationService.create_notification(
        db=db,
        business_id=business.id,
        title="PO Status Updated",
        message=f"Purchase order {po.po_number} status changed from {old_status} to {po.status}.",
        type="po_status",
        link="/purchase-orders"
    )

    await ws_manager.broadcast_to_business(
        business.id,
        {
            "event": "po_status_updated",
            "po_number": po.po_number,
            "new_status": po.status
        }
    )

    return {"status": "success", "message": f"PO {po.po_number} status updated to {po.status}"}

@router.post("/{id}/receive")
async def receive_goods(
    id: int,
    req: POReceiveRequest,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    """
    Receives goods against a Purchase Order.
    Increases inventory stock automatically and records an InventoryTransaction for each item.
    Supports partial deliveries.
    """
    po = db.query(PurchaseOrder).filter(
        PurchaseOrder.id == id,
        PurchaseOrder.business_id == business.id
    ).first()

    if not po:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase order not found")

    if po.status in ["Draft", "Cancelled"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot receive items on a {po.status} purchase order. It must be Approved or Ordered first."
        )

    received_items_log = []

    for item_input in req.received_items:
        if item_input.quantity_received <= 0:
            continue

        po_item = db.query(PurchaseOrderItem).filter(
            PurchaseOrderItem.id == item_input.item_id,
            PurchaseOrderItem.po_id == po.id
        ).first()

        if not po_item:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"PO line item {item_input.item_id} not found on order {po.po_number}"
            )

        max_remaining = po_item.quantity_ordered - po_item.quantity_received
        if item_input.quantity_received > max_remaining:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot receive {item_input.quantity_received} units. Max outstanding for this item is {max_remaining}."
            )

        po_item.quantity_received += item_input.quantity_received

        # Automatically increase inventory stock and log transaction!
        txn = InventoryService.record_stock_change(
            db=db,
            business_id=business.id,
            product_id=po_item.product_id,
            transaction_type="Purchase Received",
            quantity_delta=item_input.quantity_received,
            reference_id=po.po_number,
            notes=f"Goods received from PO {po.po_number} ({req.notes or 'Standard delivery'})"
        )

        received_items_log.append({
            "product_id": po_item.product_id,
            "quantity_received": item_input.quantity_received,
            "stock_after": txn.stock_after
        })

    # Determine new PO status: Received or Partially Received
    total_ordered = sum(it.quantity_ordered for it in po.items)
    total_received = sum(it.quantity_received for it in po.items)

    if total_received >= total_ordered:
        po.status = "Received"
    elif total_received > 0:
        po.status = "Partially Received"

    po.updated_at = datetime.utcnow()
    db.commit()

    NotificationService.create_notification(
        db=db,
        business_id=business.id,
        title="Goods Received & Stock Updated",
        message=f"Received shipments for PO {po.po_number}. Status is now {po.status}. Inventory updated automatically.",
        type="delivery",
        link="/inventory"
    )

    await ws_manager.broadcast_to_business(
        business.id,
        {
            "event": "goods_received",
            "po_number": po.po_number,
            "po_status": po.status,
            "received_items": received_items_log
        }
    )

    return {
        "status": "success",
        "message": f"Successfully received goods for {po.po_number}. New PO status: {po.status}",
        "po_status": po.status,
        "total_ordered": total_ordered,
        "total_received": total_received,
        "received_items": received_items_log
    }
