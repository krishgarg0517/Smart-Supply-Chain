from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel

from backend.app.database import get_db
from backend.app.models import Supplier, ProductSupplier, Product, PurchaseOrder, SupplierQuotation, Business
from backend.app.schemas import SupplierCreate, SupplierUpdate, SupplierResponse
from backend.app.services.auth_service import get_current_business
from backend.app.services.supplier_service import SupplierService

router = APIRouter(prefix="/api/suppliers", tags=["Supplier Management"])

class MapProductRequest(BaseModel):
    product_id: int
    price_per_unit: float
    lead_time_days: Optional[int] = 3
    is_preferred: Optional[bool] = False

@router.get("", response_model=List[SupplierResponse])
def list_suppliers(
    search: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(None),
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    query = db.query(Supplier).filter(Supplier.business_id == business.id)

    if search:
        search_fmt = f"%{search.strip()}%"
        query = query.filter(
            (Supplier.name.ilike(search_fmt)) |
            (Supplier.city.ilike(search_fmt)) |
            (Supplier.contact_person.ilike(search_fmt))
        )

    if is_active is not None:
        query = query.filter(Supplier.is_active == is_active)

    suppliers = query.order_by(Supplier.name.asc()).all()

    results = []
    for s in suppliers:
        prod_count = db.query(ProductSupplier).filter(ProductSupplier.supplier_id == s.id).count()
        results.append({
            "id": s.id,
            "name": s.name,
            "contact_person": s.contact_person or "",
            "email": s.email or "",
            "phone": s.phone or "",
            "address": s.address or "",
            "city": s.city or "",
            "country": s.country or "India",
            "website": s.website or "",
            "payment_terms": s.payment_terms or "Net 30",
            "delivery_days": s.delivery_days or 3,
            "rating": s.rating or 4.5,
            "reviews_count": s.reviews_count or 0,
            "google_place_id": s.google_place_id,
            "notes": s.notes or "",
            "is_active": s.is_active,
            "created_at": s.created_at,
            "products_count": prod_count
        })
    return results

@router.post("", response_model=SupplierResponse)
def create_supplier(
    req: SupplierCreate,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    supp = Supplier(
        business_id=business.id,
        name=req.name.strip(),
        contact_person=req.contact_person.strip() if req.contact_person else "",
        email=req.email.strip() if req.email else "",
        phone=req.phone.strip() if req.phone else "",
        address=req.address.strip() if req.address else "",
        city=req.city.strip() if req.city else "",
        country=req.country.strip() if req.country else "India",
        website=req.website.strip() if req.website else "",
        payment_terms=req.payment_terms.strip() if req.payment_terms else "Net 30",
        delivery_days=int(req.delivery_days) if req.delivery_days else 3,
        rating=float(req.rating) if req.rating else 4.5,
        reviews_count=0,
        google_place_id=req.google_place_id,
        notes=req.notes.strip() if req.notes else "",
        is_active=True
    )
    db.add(supp)
    db.commit()
    db.refresh(supp)

    # Link product IDs if provided
    if req.product_ids:
        for p_id in req.product_ids:
            prod = db.query(Product).filter(Product.id == p_id, Product.business_id == business.id).first()
            if prod:
                ps = ProductSupplier(
                    business_id=business.id,
                    product_id=prod.id,
                    supplier_id=supp.id,
                    price_per_unit=prod.cost_price,
                    lead_time_days=supp.delivery_days,
                    is_preferred=False
                )
                db.add(ps)
        db.commit()

    return {
        "id": supp.id,
        "name": supp.name,
        "contact_person": supp.contact_person or "",
        "email": supp.email or "",
        "phone": supp.phone or "",
        "address": supp.address or "",
        "city": supp.city or "",
        "country": supp.country or "India",
        "website": supp.website or "",
        "payment_terms": supp.payment_terms or "Net 30",
        "delivery_days": supp.delivery_days,
        "rating": supp.rating,
        "reviews_count": supp.reviews_count,
        "google_place_id": supp.google_place_id,
        "notes": supp.notes or "",
        "is_active": supp.is_active,
        "created_at": supp.created_at,
        "products_count": len(req.product_ids) if req.product_ids else 0
    }

@router.get("/compare/{product_id}")
def compare_suppliers(
    product_id: int,
    price_weight: float = Query(0.35),
    delivery_weight: float = Query(0.30),
    rating_weight: float = Query(0.20),
    terms_weight: float = Query(0.15),
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    """
    Compares all candidate suppliers for a product with configurable weights
    and transparent scoring badges.
    """
    candidates = SupplierService.compare_suppliers_for_product(
        db=db,
        business_id=business.id,
        product_id=product_id,
        price_weight=price_weight,
        delivery_weight=delivery_weight,
        rating_weight=rating_weight,
        terms_weight=terms_weight
    )
    return {
        "product_id": product_id,
        "weights": {
            "price": price_weight,
            "delivery": delivery_weight,
            "rating": rating_weight,
            "terms": terms_weight
        },
        "total_suppliers_compared": len(candidates),
        "candidates": candidates
    }

@router.get("/{id}")
def get_supplier_details(
    id: int,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    supp = db.query(Supplier).filter(
        Supplier.id == id,
        Supplier.business_id == business.id
    ).first()

    if not supp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    # Linked products
    p_links = (
        db.query(ProductSupplier, Product)
        .join(Product, Product.id == ProductSupplier.product_id)
        .filter(ProductSupplier.supplier_id == supp.id)
        .all()
    )
    prods = []
    for ps, p in p_links:
        prods.append({
            "product_id": p.id,
            "name": p.name,
            "sku": p.sku,
            "price_per_unit": ps.price_per_unit,
            "lead_time_days": ps.lead_time_days,
            "is_preferred": ps.is_preferred
        })

    # Purchase Orders
    pos = db.query(PurchaseOrder).filter(
        PurchaseOrder.supplier_id == supp.id,
        PurchaseOrder.business_id == business.id
    ).order_by(PurchaseOrder.order_date.desc()).limit(20).all()

    pos_data = [{
        "id": po.id,
        "po_number": po.po_number,
        "order_date": po.order_date,
        "expected_delivery_date": po.expected_delivery_date,
        "status": po.status,
        "total_amount": po.total_amount
    } for po in pos]

    # Performance
    perf = SupplierService.get_supplier_performance(db, business.id, supp.id)

    return {
        "supplier": supp,
        "products": prods,
        "purchase_orders": pos_data,
        "performance": perf
    }

@router.post("/{id}/map-product")
def map_product_to_supplier(
    id: int,
    req: MapProductRequest,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    supp = db.query(Supplier).filter(Supplier.id == id, Supplier.business_id == business.id).first()
    if not supp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    prod = db.query(Product).filter(Product.id == req.product_id, Product.business_id == business.id).first()
    if not prod:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    existing = db.query(ProductSupplier).filter(
        ProductSupplier.product_id == prod.id,
        ProductSupplier.supplier_id == supp.id
    ).first()

    if existing:
        existing.price_per_unit = req.price_per_unit
        existing.lead_time_days = req.lead_time_days or supp.delivery_days
        existing.is_preferred = req.is_preferred or False
    else:
        ps = ProductSupplier(
            business_id=business.id,
            product_id=prod.id,
            supplier_id=supp.id,
            price_per_unit=req.price_per_unit,
            lead_time_days=req.lead_time_days or supp.delivery_days,
            is_preferred=req.is_preferred or False
        )
        db.add(ps)

    db.commit()
    return {"status": "success", "message": f"Product '{prod.name}' mapped to supplier '{supp.name}'"}

@router.put("/{id}", response_model=SupplierResponse)
def update_supplier(
    id: int,
    req: SupplierUpdate,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    supp = db.query(Supplier).filter(Supplier.id == id, Supplier.business_id == business.id).first()
    if not supp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    for field, val in req.model_dump(exclude_unset=True).items():
        setattr(supp, field, val)

    db.commit()
    db.refresh(supp)
    return supp

@router.delete("/{id}")
def delete_supplier(
    id: int,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    supp = db.query(Supplier).filter(Supplier.id == id, Supplier.business_id == business.id).first()
    if not supp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    # Soft delete / deactivation
    supp.is_active = False
    db.commit()
    return {"status": "success", "message": f"Supplier '{supp.name}' deactivated successfully"}
