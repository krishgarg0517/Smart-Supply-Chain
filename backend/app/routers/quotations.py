from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models import SupplierQuotation, Supplier, Product, Business, RFQ, RFQSupplier
from backend.app.schemas import QuotationCreate, QuotationResponse
from backend.app.services.auth_service import get_current_business

router = APIRouter(prefix="/api/quotations", tags=["Supplier Quotations"])

@router.get("", response_model=List[QuotationResponse])
def list_quotations(
    product_id: Optional[int] = Query(None),
    supplier_id: Optional[int] = Query(None),
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    query = db.query(SupplierQuotation).filter(SupplierQuotation.business_id == business.id)

    if product_id:
        query = query.filter(SupplierQuotation.product_id == product_id)
    if supplier_id:
        query = query.filter(SupplierQuotation.supplier_id == supplier_id)

    quotes = query.order_by(SupplierQuotation.created_at.desc()).all()
    results = []

    for q in quotes:
        results.append({
            "id": q.id,
            "rfq_id": q.rfq_id,
            "supplier_id": q.supplier_id,
            "supplier_name": q.supplier.name if q.supplier else "",
            "product_id": q.product_id,
            "product_name": q.product.name if q.product else "",
            "unit_price": q.unit_price,
            "delivery_days": q.delivery_days,
            "availability_status": q.availability_status,
            "valid_until": q.valid_until,
            "payment_terms": q.payment_terms or "Net 30",
            "notes": q.notes or "",
            "created_at": q.created_at
        })
    return results

@router.post("", response_model=QuotationResponse)
def record_quotation(
    req: QuotationCreate,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    supplier = db.query(Supplier).filter(
        Supplier.id == req.supplier_id,
        Supplier.business_id == business.id
    ).first()

    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    product = db.query(Product).filter(
        Product.id == req.product_id,
        Product.business_id == business.id
    ).first()

    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    # If RFQ is specified, update RFQSupplier status to 'Quoted'
    if req.rfq_id:
        rfq_supp = db.query(RFQSupplier).filter(
            RFQSupplier.rfq_id == req.rfq_id,
            RFQSupplier.supplier_id == req.supplier_id
        ).first()
        if rfq_supp:
            rfq_supp.status = "Quoted"

    quote = SupplierQuotation(
        business_id=business.id,
        rfq_id=req.rfq_id,
        supplier_id=req.supplier_id,
        product_id=req.product_id,
        unit_price=float(req.unit_price),
        delivery_days=int(req.delivery_days),
        availability_status=req.availability_status or "In Stock",
        valid_until=req.valid_until,
        payment_terms=req.payment_terms or "Net 30",
        notes=req.notes or "",
        created_at=datetime.utcnow()
    )
    db.add(quote)
    db.commit()
    db.refresh(quote)

    return {
        "id": quote.id,
        "rfq_id": quote.rfq_id,
        "supplier_id": quote.supplier_id,
        "supplier_name": supplier.name,
        "product_id": quote.product_id,
        "product_name": product.name,
        "unit_price": quote.unit_price,
        "delivery_days": quote.delivery_days,
        "availability_status": quote.availability_status,
        "valid_until": quote.valid_until,
        "payment_terms": quote.payment_terms,
        "notes": quote.notes,
        "created_at": quote.created_at
    }
