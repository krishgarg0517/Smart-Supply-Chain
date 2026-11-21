from datetime import datetime
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from backend.app.models import Product, InventoryTransaction, Business

class InventoryService:
    @staticmethod
    def record_stock_change(
        db: Session,
        business_id: int,
        product_id: int,
        transaction_type: str,
        quantity_delta: int, # can be negative for deductions, positive for additions
        reference_id: str = "",
        notes: str = ""
    ) -> InventoryTransaction:
        product = db.query(Product).filter(
            Product.id == product_id,
            Product.business_id == business_id
        ).with_for_update().first() if not db.bind.dialect.name == "sqlite" else db.query(Product).filter(
            Product.id == product_id,
            Product.business_id == business_id
        ).first()

        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product ID {product_id} not found for this business"
            )

        stock_before = product.current_stock
        stock_after = stock_before + quantity_delta

        if stock_after < 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for product '{product.name}'. Available: {stock_before}, requested deduction: {abs(quantity_delta)}"
            )

        product.current_stock = stock_after
        product.updated_at = datetime.utcnow()

        txn = InventoryTransaction(
            business_id=business_id,
            product_id=product_id,
            transaction_type=transaction_type,
            quantity=quantity_delta,
            stock_before=stock_before,
            stock_after=stock_after,
            reference_id=reference_id,
            notes=notes,
            created_at=datetime.utcnow()
        )
        db.add(txn)
        return txn

    @staticmethod
    def adjust_stock(
        db: Session,
        business_id: int,
        product_id: int,
        transaction_type: str,
        quantity: int,
        notes: str = ""
    ) -> InventoryTransaction:
        """
        Handles explicit adjustments from UI:
        - Stock Addition: +quantity
        - Damaged Stock: -quantity
        - Returned Stock: +quantity
        - Stock Adjustment: can be set absolute or relative
        """
        product = db.query(Product).filter(
            Product.id == product_id,
            Product.business_id == business_id
        ).first()
        if not product:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

        delta = 0
        if transaction_type in ["Stock Addition", "Returned Stock"]:
            delta = abs(quantity)
        elif transaction_type in ["Damaged Stock"]:
            delta = -abs(quantity)
        elif transaction_type == "Stock Adjustment":
            # If quantity passed is positive/negative delta
            delta = quantity
        else:
            delta = quantity

        txn = InventoryService.record_stock_change(
            db=db,
            business_id=business_id,
            product_id=product_id,
            transaction_type=transaction_type,
            quantity_delta=delta,
            reference_id="MANUAL_ADJUSTMENT",
            notes=notes
        )
        db.commit()
        db.refresh(txn)
        return txn

    @staticmethod
    def get_stock_classification(product: Product, avg_daily_demand: float = 0.0) -> Dict[str, Any]:
        """
        Classifies product stock health:
        - Critical: current_stock == 0 or current_stock < 0.5 * minimum_stock
        - Low Stock: current_stock <= minimum_stock
        - Stockout Risk: avg_daily_demand > 0 and (current_stock / avg_daily_demand) < product.lead_time_days
        - Overstocked: current_stock > (minimum_stock * 4) and current_stock > 50
        - Healthy: normal range
        """
        stock = product.current_stock
        min_stock = product.minimum_stock

        status_label = "Healthy"
        risk_reason = "Stock levels are within optimal range."

        if stock <= 0:
            status_label = "Critical"
            risk_reason = "Out of stock! Immediate replenishment required."
        elif stock < (min_stock * 0.5):
            status_label = "Critical"
            risk_reason = f"Stock ({stock}) is critically low, below 50% of reorder threshold ({min_stock})."
        elif stock <= min_stock:
            status_label = "Low Stock"
            risk_reason = f"Stock ({stock}) is below minimum reorder point ({min_stock})."
        elif avg_daily_demand > 0 and (stock / avg_daily_demand) < product.lead_time_days:
            status_label = "Stockout Risk"
            days_left = round(stock / avg_daily_demand, 1)
            risk_reason = f"Projected stockout in {days_left} days is less than supplier lead time ({product.lead_time_days} days)."
        elif stock > max(min_stock * 4, 100):
            status_label = "Overstocked"
            risk_reason = f"Stock level ({stock}) is more than 4x minimum safety threshold, tying up working capital."

        return {
            "status": status_label,
            "reason": risk_reason
        }
