from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_

from backend.app.database import get_db
from backend.app.models import Product, Business, InventoryTransaction, ProductSupplier, Supplier
from backend.app.schemas import ProductCreate, ProductUpdate, ProductResponse
from backend.app.services.auth_service import get_current_business
from backend.app.services.inventory_service import InventoryService

router = APIRouter(prefix="/api/products", tags=["Products"])

@router.get("", response_model=List[ProductResponse])
def list_products(
    search: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    sort_by: Optional[str] = Query("name"), # name, current_stock, cost_price, selling_price
    sort_dir: Optional[str] = Query("asc"), # asc, desc
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    query = db.query(Product).filter(Product.business_id == business.id)

    if search:
        search_fmt = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Product.name.ilike(search_fmt),
                Product.sku.ilike(search_fmt),
                Product.barcode.ilike(search_fmt),
                Product.brand.ilike(search_fmt)
            )
        )

    if category and category != "All":
        query = query.filter(Product.category == category)

    # Sorting
    sort_col = getattr(Product, sort_by, Product.name)
    if sort_dir == "desc":
        query = query.order_by(sort_col.desc())
    else:
        query = query.order_by(sort_col.asc())

    return query.all()

@router.post("", response_model=ProductResponse)
def create_product(
    req: ProductCreate,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    # Check SKU uniqueness within business
    existing = db.query(Product).filter(
        Product.business_id == business.id,
        Product.sku == req.sku.strip()
    ).first()

    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Product with SKU '{req.sku}' already exists in your business"
        )

    prod = Product(
        business_id=business.id,
        name=req.name.strip(),
        sku=req.sku.strip(),
        barcode=req.barcode.strip() if req.barcode else "",
        category=req.category.strip() if req.category else "General",
        brand=req.brand.strip() if req.brand else "",
        description=req.description.strip() if req.description else "",
        cost_price=float(req.cost_price),
        selling_price=float(req.selling_price),
        current_stock=int(req.current_stock),
        minimum_stock=int(req.minimum_stock),
        lead_time_days=int(req.lead_time_days),
        safety_stock_level=int(req.safety_stock_level),
        uom=req.uom.strip() if req.uom else "Units"
    )
    db.add(prod)
    db.commit()
    db.refresh(prod)

    # Initial inventory transaction if stock > 0
    if prod.current_stock > 0:
        txn = InventoryTransaction(
            business_id=business.id,
            product_id=prod.id,
            transaction_type="Stock Addition",
            quantity=prod.current_stock,
            stock_before=0,
            stock_after=prod.current_stock,
            reference_id="INIT_CREATE",
            notes="Initial stock entered during product creation"
        )
        db.add(txn)
        db.commit()

    # Link preferred supplier if provided
    if req.preferred_supplier_id:
        supplier = db.query(Supplier).filter(
            Supplier.id == req.preferred_supplier_id,
            Supplier.business_id == business.id
        ).first()
        if supplier:
            ps = ProductSupplier(
                business_id=business.id,
                product_id=prod.id,
                supplier_id=supplier.id,
                price_per_unit=prod.cost_price,
                lead_time_days=prod.lead_time_days,
                is_preferred=True
            )
            db.add(ps)
            db.commit()

    return prod

@router.get("/categories")
def get_categories(
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    cats = (
        db.query(Product.category)
        .filter(Product.business_id == business.id)
        .distinct()
        .all()
    )
    return [c[0] for c in cats if c[0]]

@router.get("/{id}")
def get_product_details(
    id: int,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    prod = db.query(Product).filter(
        Product.id == id,
        Product.business_id == business.id
    ).first()

    if not prod:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    # Supplier mappings
    suppliers = (
        db.query(ProductSupplier, Supplier)
        .join(Supplier, Supplier.id == ProductSupplier.supplier_id)
        .filter(ProductSupplier.product_id == prod.id)
        .all()
    )
    suppliers_data = []
    for ps, s in suppliers:
        suppliers_data.append({
            "supplier_id": s.id,
            "name": s.name,
            "email": s.email,
            "phone": s.phone,
            "price_per_unit": ps.price_per_unit,
            "lead_time_days": ps.lead_time_days,
            "is_preferred": ps.is_preferred,
            "rating": s.rating
        })

    return {
        "product": prod,
        "suppliers": suppliers_data
    }

@router.put("/{id}", response_model=ProductResponse)
def update_product(
    id: int,
    req: ProductUpdate,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    prod = db.query(Product).filter(
        Product.id == id,
        Product.business_id == business.id
    ).first()

    if not prod:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    data = req.model_dump(exclude_unset=True)
    if "sku" in data and data["sku"] != prod.sku:
        existing = db.query(Product).filter(
            Product.business_id == business.id,
            Product.sku == data["sku"]
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"SKU '{data['sku']}' is already in use by another product"
            )

    # Note: If current_stock was explicitly changed, create an adjustment record
    if "current_stock" in data and data["current_stock"] != prod.current_stock:
        delta = data["current_stock"] - prod.current_stock
        InventoryService.record_stock_change(
            db=db,
            business_id=business.id,
            product_id=prod.id,
            transaction_type="Stock Adjustment",
            quantity_delta=delta,
            reference_id="MANUAL_EDIT",
            notes="Direct stock edit on product form"
        )
        del data["current_stock"]

    for field, val in data.items():
        setattr(prod, field, val)

    db.commit()
    db.refresh(prod)
    return prod

@router.delete("/{id}")
def delete_product(
    id: int,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    prod = db.query(Product).filter(
        Product.id == id,
        Product.business_id == business.id
    ).first()

    if not prod:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    db.delete(prod)
    db.commit()
    return {"status": "success", "message": f"Product '{prod.name}' deleted successfully"}
