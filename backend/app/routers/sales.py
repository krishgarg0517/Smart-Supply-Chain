import csv
import io
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.database import get_db
from backend.app.models import Sale, SaleItem, Product, Business, InventoryTransaction
from backend.app.schemas import SaleCreate, SaleResponse, SaleItemResponse
from backend.app.services.auth_service import get_current_business
from backend.app.services.inventory_service import InventoryService
from backend.app.services.notification_service import ws_manager, NotificationService

router = APIRouter(prefix="/api/sales", tags=["Sales"])

@router.get("", response_model=List[SaleResponse])
def list_sales(
    product_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    limit: int = Query(100),
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    query = db.query(Sale).filter(Sale.business_id == business.id)

    if start_date:
        query = query.filter(Sale.sale_date >= datetime.fromisoformat(start_date))
    if end_date:
        query = query.filter(Sale.sale_date <= datetime.fromisoformat(end_date))

    if product_id:
        query = query.join(SaleItem, Sale.id == SaleItem.sale_id).filter(SaleItem.product_id == product_id)

    sales = query.order_by(Sale.sale_date.desc()).limit(limit).all()

    results = []
    for s in sales:
        items_data = []
        for it in s.items:
            items_data.append({
                "id": it.id,
                "product_id": it.product_id,
                "product_name": it.product.name if it.product else "",
                "sku": it.product.sku if it.product else "",
                "quantity": it.quantity,
                "unit_price": it.unit_price,
                "total_price": it.total_price
            })
        results.append({
            "id": s.id,
            "invoice_number": s.invoice_number,
            "sale_date": s.sale_date,
            "customer_name": s.customer_name,
            "total_amount": s.total_amount,
            "notes": s.notes or "",
            "status": s.status,
            "items": items_data
        })
    return results

@router.post("", response_model=SaleResponse)
async def record_sale(
    req: SaleCreate,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    if not req.items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Sale must contain at least one product item"
        )

    # 1. Validate stock availability for all items before applying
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

        if it.quantity <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Sale quantity for '{product.name}' must be greater than 0"
            )

        if product.current_stock < it.quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot complete sale: Insufficient stock for '{product.name}'. In stock: {product.current_stock}, Requested: {it.quantity}"
            )

    # 2. Generate invoice number if not provided
    count = db.query(Sale).filter(Sale.business_id == business.id).count()
    invoice_no = req.reference_number.strip() if req.reference_number else f"INV-{business.id}-{count + 1:04d}"

    sale = Sale(
        business_id=business.id,
        invoice_number=invoice_no,
        sale_date=req.sale_date or datetime.utcnow(),
        customer_name=req.customer_name or "Walk-in Customer",
        total_amount=0.0,
        notes=req.notes or "",
        status="Completed",
        created_at=datetime.utcnow()
    )
    db.add(sale)
    db.flush()

    total_sale_amount = 0.0
    items_out = []

    for it in req.items:
        product = db.query(Product).filter(Product.id == it.product_id).first()
        unit_price = it.unit_price if it.unit_price is not None else product.selling_price
        total_item_price = round(it.quantity * unit_price, 2)
        total_sale_amount += total_item_price

        # Automatic stock deduction with transaction tracking
        txn = InventoryService.record_stock_change(
            db=db,
            business_id=business.id,
            product_id=product.id,
            transaction_type="Sale",
            quantity_delta=-it.quantity,
            reference_id=invoice_no,
            notes=f"Sold via {invoice_no}"
        )

        sale_item = SaleItem(
            sale_id=sale.id,
            product_id=product.id,
            quantity=it.quantity,
            unit_price=unit_price,
            total_price=total_item_price
        )
        db.add(sale_item)
        items_out.append({
            "id": 0,
            "product_id": product.id,
            "product_name": product.name,
            "sku": product.sku,
            "quantity": it.quantity,
            "unit_price": unit_price,
            "total_price": total_item_price
        })

        # Check if stock hit threshold
        if product.current_stock <= product.minimum_stock:
            NotificationService.create_notification(
                db=db,
                business_id=business.id,
                title="Low Stock Alert",
                message=f"Product '{product.name}' is now at {product.current_stock} units (below threshold of {product.minimum_stock}).",
                type="low_stock",
                link="/procurement"
            )

    sale.total_amount = round(total_sale_amount, 2)
    db.commit()
    db.refresh(sale)

    # Broadcast WebSocket update
    await ws_manager.broadcast_to_business(
        business.id,
        {
            "event": "sale_recorded",
            "invoice_number": invoice_no,
            "total_amount": sale.total_amount
        }
    )

    return {
        "id": sale.id,
        "invoice_number": sale.invoice_number,
        "sale_date": sale.sale_date,
        "customer_name": sale.customer_name,
        "total_amount": sale.total_amount,
        "notes": sale.notes or "",
        "status": sale.status,
        "items": items_out
    }

@router.post("/{id}/cancel")
async def cancel_sale(
    id: int,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    sale = db.query(Sale).filter(
        Sale.id == id,
        Sale.business_id == business.id
    ).first()

    if not sale:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sale not found")

    if sale.status == "Cancelled":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Sale is already cancelled")

    # Safe reversal: restore inventory for each item
    for item in sale.items:
        InventoryService.record_stock_change(
            db=db,
            business_id=business.id,
            product_id=item.product_id,
            transaction_type="Returned Stock",
            quantity_delta=item.quantity,
            reference_id=f"CANCEL_{sale.invoice_number}",
            notes=f"Reversal of cancelled sale {sale.invoice_number}"
        )

    sale.status = "Cancelled"
    db.commit()

    # Broadcast WebSocket update
    await ws_manager.broadcast_to_business(
        business.id,
        {
            "event": "sale_cancelled",
            "invoice_number": sale.invoice_number
        }
    )

    return {
        "status": "success",
        "message": f"Sale {sale.invoice_number} cancelled and items returned to stock"
    }

@router.get("/sample-template")
def download_sample_csv():
    csv_data = "date,sku,product_name,quantity,selling_price\n" \
               "2026-11-20,SAM-TV-55-4K,Samsung 55-inch Television,2,49990.00\n" \
               "2026-11-20,DELL-INSP-15-I5,Dell Laptop,1,54990.00\n" \
               "2026-11-21,GROC-COKE-500ML-PK24,Coca-Cola 500ml Pack,5,864.00\n"
    return PlainTextResponse(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=sales_import_template.csv"}
    )

@router.post("/import-csv")
async def import_sales_csv(
    file: UploadFile = File(...),
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    contents = await file.read()
    try:
        text = contents.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = contents.decode("latin-1")

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded CSV file is empty or corrupted")

    # Normalize header names (lowercase, stripped)
    headers = [h.strip().lower() for h in reader.fieldnames]
    required = ["sku", "quantity"]
    if not all(r in headers for r in required):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"CSV must contain at least 'sku' and 'quantity' columns. Detected: {reader.fieldnames}"
        )

    successful_imports = 0
    failed_rows = []
    row_num = 1

    for row in reader:
        row_num += 1
        normalized_row = {k.strip().lower(): (v or "").strip() for k, v in row.items()}
        sku = normalized_row.get("sku", "")
        qty_str = normalized_row.get("quantity", "")
        price_str = normalized_row.get("selling_price", "")
        date_str = normalized_row.get("date", "")
        prod_name = normalized_row.get("product_name", "")

        if not sku:
            failed_rows.append({"row": row_num, "sku": sku, "reason": "Missing SKU"})
            continue

        product = db.query(Product).filter(
            Product.business_id == business.id,
            Product.sku == sku
        ).first()

        if not product:
            failed_rows.append({"row": row_num, "sku": sku, "reason": f"Product with SKU '{sku}' not found in business"})
            continue

        try:
            qty = int(qty_str)
            if qty <= 0:
                raise ValueError("Quantity must be greater than 0")
        except Exception as e:
            failed_rows.append({"row": row_num, "sku": sku, "reason": f"Invalid quantity '{qty_str}': {str(e)}"})
            continue

        if product.current_stock < qty:
            failed_rows.append({
                "row": row_num,
                "sku": sku,
                "reason": f"Insufficient stock: requested {qty}, available {product.current_stock}"
            })
            continue

        # Parse price
        try:
            unit_price = float(price_str) if price_str else product.selling_price
        except Exception:
            unit_price = product.selling_price

        # Parse date
        sale_date = datetime.utcnow()
        if date_str:
            for fmt in ("%Y-%m-%d", "%Y-%m-%d %H:%M:%S", "%d-%m-%Y", "%m/%d/%Y"):
                try:
                    sale_date = datetime.strptime(date_str, fmt)
                    break
                except ValueError:
                    pass

        # Record valid sale
        count = db.query(Sale).filter(Sale.business_id == business.id).count()
        inv_no = f"CSV-INV-{business.id}-{count + 1:05d}"
        total_p = round(qty * unit_price, 2)

        sale = Sale(
            business_id=business.id,
            invoice_number=inv_no,
            sale_date=sale_date,
            customer_name="CSV Batch Import",
            total_amount=total_p,
            notes=f"Imported from CSV row {row_num}",
            status="Completed",
            created_at=datetime.utcnow()
        )
        db.add(sale)
        db.flush()

        # Update inventory & transaction
        InventoryService.record_stock_change(
            db=db,
            business_id=business.id,
            product_id=product.id,
            transaction_type="Sale",
            quantity_delta=-qty,
            reference_id=inv_no,
            notes=f"CSV import sale {inv_no}"
        )

        item = SaleItem(
            sale_id=sale.id,
            product_id=product.id,
            quantity=qty,
            unit_price=unit_price,
            total_price=total_p
        )
        db.add(item)
        db.commit()
        successful_imports += 1

    return {
        "status": "completed",
        "total_rows_processed": row_num - 1,
        "successful_imports": successful_imports,
        "failed_count": len(failed_rows),
        "failed_rows": failed_rows
    }
