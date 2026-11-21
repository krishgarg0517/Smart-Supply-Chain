import math
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.models import (
    Product, Supplier, ProductSupplier, PurchaseOrder, PurchaseOrderItem,
    SupplierQuotation, InventoryTransaction
)
from backend.app.services.forecasting_service import ForecastingService
from backend.app.services.inventory_service import InventoryService

class ProcurementService:
    @classmethod
    def get_incoming_stock(cls, db: Session, business_id: int, product_id: int) -> int:
        """
        Calculates incoming stock from non-completed, active purchase orders.
        """
        incoming = (
            db.query(
                func.sum(PurchaseOrderItem.quantity_ordered - PurchaseOrderItem.quantity_received)
            )
            .join(PurchaseOrder, PurchaseOrder.id == PurchaseOrderItem.po_id)
            .filter(
                PurchaseOrder.business_id == business_id,
                PurchaseOrderItem.product_id == product_id,
                PurchaseOrder.status.in_(["Approved", "Ordered", "Partially Received"])
            )
            .scalar()
        )
        return int(incoming or 0)

    @classmethod
    def analyze_product_procurement(
        cls,
        db: Session,
        business_id: int,
        product: Product,
        forecast_horizon_days: int = 14
    ) -> Dict[str, Any]:
        """
        Calculates comprehensive replenishment needs and supplier selection.
        """
        # 1. Forecast demand
        forecast_res = ForecastingService.generate_forecast(
            db=db,
            business_id=business_id,
            product_id=product.id,
            horizon_days=forecast_horizon_days
        )
        avg_daily_demand = max(0.1, forecast_res["average_daily_demand"])

        # 2. Lead time & Safety stock
        lead_time = product.lead_time_days or 3
        safety_stock = product.safety_stock_level or 5

        # 3. Expected demand during lead time
        demand_during_lead_time = round(avg_daily_demand * lead_time, 1)

        # 4. Reorder Point = Demand during lead time + Safety stock
        reorder_point = math.ceil(demand_during_lead_time + safety_stock)

        # 5. Stock status & Days to stockout
        current_stock = product.current_stock
        incoming_stock = cls.get_incoming_stock(db, business_id, product.id)
        available_effective_stock = current_stock + incoming_stock

        days_until_stockout = (
            round(current_stock / avg_daily_demand, 1) if avg_daily_demand > 0 else 999.0
        )

        expected_stockout_date = None
        if days_until_stockout < 365:
            expected_stockout_date = (
                datetime.utcnow().date() + timedelta(days=math.floor(days_until_stockout))
            ).strftime("%Y-%m-%d")

        # 6. Target Stock Level & Recommended Purchase Qty
        # Target covers lead time + review period
        target_stock_level = math.ceil(reorder_point + (avg_daily_demand * forecast_horizon_days))
        
        needed_qty = target_stock_level - available_effective_stock
        purchase_quantity = max(0, needed_qty) if available_effective_stock <= reorder_point else 0

        # Health classification
        health = InventoryService.get_stock_classification(product, avg_daily_demand)

        # 7. Find preferred or best supplier
        best_supplier_info = cls.find_best_supplier_for_product(db, business_id, product.id)

        unit_cost = best_supplier_info.get("unit_price", product.cost_price or 0.0)
        estimated_cost = round(purchase_quantity * unit_cost, 2)

        reason = (
            f"Current stock ({current_stock}) + Incoming ({incoming_stock}) is below reorder point ({reorder_point}). "
            f"Recommend purchasing {purchase_quantity} units to fulfill {forecast_horizon_days}-day demand plus safety buffer."
            if purchase_quantity > 0
            else f"Stock is sufficient. Effective stock ({available_effective_stock}) meets or exceeds reorder point ({reorder_point})."
        )

        return {
            "product_id": product.id,
            "product_name": product.name,
            "sku": product.sku,
            "category": product.category,
            "current_stock": current_stock,
            "incoming_stock": incoming_stock,
            "minimum_stock": product.minimum_stock,
            "reorder_point": reorder_point,
            "safety_stock": safety_stock,
            "lead_time_days": lead_time,
            "avg_daily_demand": avg_daily_demand,
            "days_until_stockout": days_until_stockout,
            "expected_stockout_date": expected_stockout_date,
            "recommended_purchase_quantity": purchase_quantity,
            "target_stock_level": target_stock_level,
            "stock_health": health["status"],
            "risk_reason": health["reason"],
            "recommendation_reason": reason,
            "recommended_supplier": best_supplier_info,
            "unit_cost": unit_cost,
            "estimated_total_cost": estimated_cost
        }

    @classmethod
    def find_best_supplier_for_product(
        cls, db: Session, business_id: int, product_id: int
    ) -> Dict[str, Any]:
        """
        Finds the best supplier based on:
        1. Preferred supplier mapping in ProductSupplier
        2. Lowest quotation or fastest delivery
        3. General business supplier fallback
        """
        # Check ProductSupplier first
        p_supp = (
            db.query(ProductSupplier, Supplier)
            .join(Supplier, Supplier.id == ProductSupplier.supplier_id)
            .filter(
                ProductSupplier.business_id == business_id,
                ProductSupplier.product_id == product_id,
                Supplier.is_active == True
            )
            .order_by(ProductSupplier.is_preferred.desc(), ProductSupplier.price_per_unit.asc())
            .first()
        )

        if p_supp:
            ps, supp = p_supp
            return {
                "id": supp.id,
                "name": supp.name,
                "email": supp.email,
                "phone": supp.phone,
                "rating": supp.rating,
                "delivery_days": ps.lead_time_days or supp.delivery_days,
                "unit_price": ps.price_per_unit,
                "is_preferred": ps.is_preferred
            }

        # Check latest quotation
        quotation = (
            db.query(SupplierQuotation, Supplier)
            .join(Supplier, Supplier.id == SupplierQuotation.supplier_id)
            .filter(
                SupplierQuotation.business_id == business_id,
                SupplierQuotation.product_id == product_id,
                Supplier.is_active == True
            )
            .order_by(SupplierQuotation.unit_price.asc())
            .first()
        )

        if quotation:
            q, supp = quotation
            return {
                "id": supp.id,
                "name": supp.name,
                "email": supp.email,
                "phone": supp.phone,
                "rating": supp.rating,
                "delivery_days": q.delivery_days or supp.delivery_days,
                "unit_price": q.unit_price,
                "is_preferred": False
            }

        # Check any supplier registered for this business
        any_supp = db.query(Supplier).filter(
            Supplier.business_id == business_id,
            Supplier.is_active == True
        ).first()

        if any_supp:
            return {
                "id": any_supp.id,
                "name": any_supp.name,
                "email": any_supp.email,
                "phone": any_supp.phone,
                "rating": any_supp.rating,
                "delivery_days": any_supp.delivery_days,
                "unit_price": 0.0,
                "is_preferred": False
            }

        return {
            "id": None,
            "name": "No supplier assigned",
            "email": "",
            "phone": "",
            "rating": 0.0,
            "delivery_days": 3,
            "unit_price": 0.0,
            "is_preferred": False
        }

    @classmethod
    def get_all_recommendations(
        cls, db: Session, business_id: int, only_low_stock: bool = False
    ) -> List[Dict[str, Any]]:
        products = db.query(Product).filter(Product.business_id == business_id).all()
        results = []
        for prod in products:
            rec = cls.analyze_product_procurement(db, business_id, prod)
            if only_low_stock and rec["recommended_purchase_quantity"] <= 0:
                continue
            results.append(rec)

        # Sort recommendations: critical and highest purchase quantity first
        status_priority = {"Critical": 0, "Low Stock": 1, "Stockout Risk": 2, "Healthy": 3, "Overstocked": 4}
        results.sort(key=lambda x: (status_priority.get(x["stock_health"], 99), -x["recommended_purchase_quantity"]))
        return results
