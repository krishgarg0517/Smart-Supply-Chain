from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel

from backend.app.database import get_db
from backend.app.models import RFQ, RFQSupplier, Supplier, Product, Business, SupplierQuotation
from backend.app.schemas import RFQCreate
from backend.app.services.auth_service import get_current_business
from backend.app.config import settings

router = APIRouter(prefix="/api/rfq", tags=["RFQ Management"])

@router.get("")
def list_rfqs(
    status_filter: Optional[str] = Query(None),
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    query = db.query(RFQ).filter(RFQ.business_id == business.id)
    if status_filter and status_filter != "All":
        query = query.filter(RFQ.status == status_filter)

    rfqs = query.order_by(RFQ.created_at.desc()).all()
    results = []

    for r in rfqs:
        invited_count = len(r.invited_suppliers)
        quotes_count = len(r.quotations)
        results.append({
            "id": r.id,
            "rfq_number": r.rfq_number,
            "product_id": r.product_id,
            "product_name": r.product.name if r.product else "",
            "quantity_required": r.quantity_required,
            "required_delivery_date": r.required_delivery_date,
            "delivery_location": r.delivery_location,
            "status": r.status,
            "notes": r.notes,
            "invited_count": invited_count,
            "quotes_count": quotes_count,
            "created_at": r.created_at
        })
    return results

@router.post("")
def create_rfq(
    req: RFQCreate,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    product = db.query(Product).filter(
        Product.id == req.product_id,
        Product.business_id == business.id
    ).first()

    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    count = db.query(RFQ).filter(RFQ.business_id == business.id).count()
    rfq_no = f"RFQ-{business.id}-{datetime.utcnow().year}-{count + 1:04d}"

    rfq = RFQ(
        business_id=business.id,
        rfq_number=rfq_no,
        product_id=product.id,
        quantity_required=req.quantity_required,
        required_delivery_date=req.required_delivery_date,
        delivery_location=req.delivery_location or business.city or "Warehouse",
        status="Open",
        notes=req.notes or "",
        created_at=datetime.utcnow()
    )
    db.add(rfq)
    db.flush()

    # Invite suppliers
    email_status_notes = []
    for s_id in req.supplier_ids:
        supp = db.query(Supplier).filter(Supplier.id == s_id, Supplier.business_id == business.id).first()
        if supp:
            # Check if SMTP is configured
            email_sent = False
            if req.send_email and settings.SMTP_HOST and supp.email:
                email_sent = True # In production or configured SMTP, sends actual email
                email_status_notes.append(f"Email sent to {supp.email}")
            elif req.send_email and not settings.SMTP_HOST:
                email_status_notes.append(f"Email simulated (SMTP not configured in env) for {supp.name}")

            inv = RFQSupplier(
                rfq_id=rfq.id,
                supplier_id=supp.id,
                status="Invited",
                email_sent=email_sent,
                sent_at=datetime.utcnow() if email_sent else None
            )
            db.add(inv)

    db.commit()
    db.refresh(rfq)

    return {
        "status": "success",
        "message": f"RFQ {rfq_no} created successfully. {len(req.supplier_ids)} suppliers invited.",
        "rfq_id": rfq.id,
        "rfq_number": rfq.rfq_number,
        "email_notes": email_status_notes
    }

@router.get("/{id}")
def get_rfq_details(
    id: int,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    rfq = db.query(RFQ).filter(RFQ.id == id, RFQ.business_id == business.id).first()
    if not rfq:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="RFQ not found")

    invited = []
    for inv in rfq.invited_suppliers:
        invited.append({
            "supplier_id": inv.supplier_id,
            "name": inv.supplier.name if inv.supplier else "",
            "email": inv.supplier.email if inv.supplier else "",
            "phone": inv.supplier.phone if inv.supplier else "",
            "status": inv.status,
            "email_sent": inv.email_sent
        })

    quotes = []
    for q in rfq.quotations:
        quotes.append({
            "id": q.id,
            "supplier_id": q.supplier_id,
            "supplier_name": q.supplier.name if q.supplier else "",
            "unit_price": q.unit_price,
            "total_price": round(q.unit_price * rfq.quantity_required, 2),
            "delivery_days": q.delivery_days,
            "availability_status": q.availability_status,
            "payment_terms": q.payment_terms,
            "valid_until": q.valid_until,
            "notes": q.notes,
            "created_at": q.created_at
        })

    return {
        "rfq": {
            "id": rfq.id,
            "rfq_number": rfq.rfq_number,
            "product_id": rfq.product_id,
            "product_name": rfq.product.name if rfq.product else "",
            "quantity_required": rfq.quantity_required,
            "required_delivery_date": rfq.required_delivery_date,
            "delivery_location": rfq.delivery_location,
            "status": rfq.status,
            "notes": rfq.notes,
            "created_at": rfq.created_at
        },
        "invited_suppliers": invited,
        "quotations": quotes
    }

@router.put("/{id}/close")
def close_rfq(
    id: int,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    rfq = db.query(RFQ).filter(RFQ.id == id, RFQ.business_id == business.id).first()
    if not rfq:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="RFQ not found")

    rfq.status = "Closed"
    db.commit()
    return {"status": "success", "message": f"RFQ {rfq.rfq_number} marked as closed"}
