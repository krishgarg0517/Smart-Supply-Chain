from datetime import datetime
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.models import (
    Supplier, ProductSupplier, SupplierQuotation, PurchaseOrder,
    PurchaseOrderItem, RFQ, RFQSupplier, Product
)

class SupplierService:
    @staticmethod
    def get_supplier_performance(db: Session, business_id: int, supplier_id: int) -> Dict[str, Any]:
        """
        Calculates historical delivery performance based on completed purchase orders.
        """
        pos = db.query(PurchaseOrder).filter(
            PurchaseOrder.business_id == business_id,
            PurchaseOrder.supplier_id == supplier_id,
            PurchaseOrder.status.in_(["Received", "Partially Received"])
        ).all()

        total_orders = len(pos)
        if total_orders == 0:
            return {
                "total_orders": 0,
                "on_time_delivery_rate": None,
                "fulfillment_rate": None,
                "verified_performance": False,
                "note": "No previous purchase orders to calculate historical performance."
            }

        on_time_count = 0
        total_items_ordered = 0
        total_items_received = 0

        for po in pos:
            # Check on-time if expected delivery date was recorded
            if po.expected_delivery_date and po.updated_at:
                if po.updated_at.date() <= po.expected_delivery_date.date():
                    on_time_count += 1
            else:
                on_time_count += 1 # neutral if no date specified

            for it in po.items:
                total_items_ordered += it.quantity_ordered
                total_items_received += it.quantity_received

        on_time_rate = round((on_time_count / total_orders) * 100, 1)
        fulfillment_rate = (
            round((total_items_received / total_items_ordered) * 100, 1)
            if total_items_ordered > 0 else 100.0
        )

        return {
            "total_orders": total_orders,
            "on_time_delivery_rate": on_time_rate,
            "fulfillment_rate": fulfillment_rate,
            "verified_performance": True,
            "note": f"Based on {total_orders} historical purchase orders ({on_time_rate}% on-time)."
        }

    @classmethod
    def compare_suppliers_for_product(
        cls,
        db: Session,
        business_id: int,
        product_id: int,
        price_weight: float = 0.35,
        delivery_weight: float = 0.30,
        rating_weight: float = 0.20,
        terms_weight: float = 0.15
    ) -> List[Dict[str, Any]]:
        """
        Compares suppliers linked to a product or who gave quotations.
        Produces transparent normalized scores and actionable recommendations.
        """
        product = db.query(Product).filter(
            Product.id == product_id,
            Product.business_id == business_id
        ).first()

        if not product:
            return []

        # 1. Product-Suppliers
        p_suppliers = (
            db.query(ProductSupplier, Supplier)
            .join(Supplier, Supplier.id == ProductSupplier.supplier_id)
            .filter(
                ProductSupplier.business_id == business_id,
                ProductSupplier.product_id == product_id,
                Supplier.is_active == True
            )
            .all()
        )

        # 2. Quotations for this product
        quotations = (
            db.query(SupplierQuotation, Supplier)
            .join(Supplier, Supplier.id == SupplierQuotation.supplier_id)
            .filter(
                SupplierQuotation.business_id == business_id,
                SupplierQuotation.product_id == product_id,
                Supplier.is_active == True
            )
            .all()
        )

        # Merge unique suppliers
        supplier_dict: Dict[int, Dict[str, Any]] = {}

        for ps, supp in p_suppliers:
            supplier_dict[supp.id] = {
                "supplier_id": supp.id,
                "name": supp.name,
                "city": supp.city,
                "country": supp.country,
                "phone": supp.phone,
                "email": supp.email,
                "unit_price": ps.price_per_unit if ps.price_per_unit > 0 else None,
                "delivery_days": ps.lead_time_days or supp.delivery_days,
                "public_rating": supp.rating,
                "reviews_count": supp.reviews_count,
                "payment_terms": supp.payment_terms,
                "is_preferred": ps.is_preferred,
                "source": "Catalog Supplier"
            }

        for q, supp in quotations:
            if supp.id in supplier_dict:
                if supplier_dict[supp.id]["unit_price"] is None or q.unit_price < supplier_dict[supp.id]["unit_price"]:
                    supplier_dict[supp.id]["unit_price"] = q.unit_price
                    supplier_dict[supp.id]["delivery_days"] = q.delivery_days or supplier_dict[supp.id]["delivery_days"]
                    supplier_dict[supp.id]["payment_terms"] = q.payment_terms or supplier_dict[supp.id]["payment_terms"]
            else:
                supplier_dict[supp.id] = {
                    "supplier_id": supp.id,
                    "name": supp.name,
                    "city": supp.city,
                    "country": supp.country,
                    "phone": supp.phone,
                    "email": supp.email,
                    "unit_price": q.unit_price,
                    "delivery_days": q.delivery_days or supp.delivery_days,
                    "public_rating": supp.rating,
                    "reviews_count": supp.reviews_count,
                    "payment_terms": q.payment_terms or supp.payment_terms,
                    "is_preferred": False,
                    "source": "Direct Quotation"
                }

        if not supplier_dict:
            return []

        candidates = list(supplier_dict.values())

        # Attach historical verified performance
        for c in candidates:
            c["performance"] = cls.get_supplier_performance(db, business_id, c["supplier_id"])

        # Determine min & max for normalization
        prices = [c["unit_price"] for c in candidates if c["unit_price"] is not None]
        deliveries = [c["delivery_days"] for c in candidates if c["delivery_days"] is not None]

        min_price = min(prices) if prices else 1.0
        max_price = max(prices) if prices else 1.0
        min_deliv = min(deliveries) if deliveries else 1
        max_deliv = max(deliveries) if deliveries else 1

        for c in candidates:
            # Price Score: lower is better (0 to 100)
            if c["unit_price"] is not None:
                if max_price == min_price:
                    price_score = 100.0
                else:
                    price_score = round(100.0 * (1.0 - (c["unit_price"] - min_price) / (max_price - min_price)), 1)
            else:
                price_score = 40.0 # Unknown price penalty

            # Delivery Score: fewer days is better
            if max_deliv == min_deliv:
                deliv_score = 100.0
            else:
                deliv_score = round(100.0 * (1.0 - (c["delivery_days"] - min_deliv) / (max_deliv - min_deliv)), 1)

            # Rating Score: 0-5 scaled to 0-100
            rating_score = round((c["public_rating"] / 5.0) * 100.0, 1)

            # Terms Score
            terms_lower = (c["payment_terms"] or "").lower()
            if "net 60" in terms_lower or "net 45" in terms_lower:
                terms_score = 100.0
            elif "net 30" in terms_lower:
                terms_score = 85.0
            elif "net 15" in terms_lower:
                terms_score = 70.0
            elif "cod" in terms_lower or "cash" in terms_lower:
                terms_score = 50.0
            else:
                terms_score = 60.0

            # Composite Score
            composite = round(
                (price_score * price_weight) +
                (deliv_score * delivery_weight) +
                (rating_score * rating_weight) +
                (terms_score * terms_weight),
                1
            )

            c["scores"] = {
                "price_score": price_score,
                "delivery_score": deliv_score,
                "rating_score": rating_score,
                "terms_score": terms_score,
                "composite_score": composite
            }

        # Tag badges
        candidates.sort(key=lambda x: x["scores"]["composite_score"], reverse=True)

        if prices:
            cheapest = min(candidates, key=lambda x: x["unit_price"] if x["unit_price"] is not None else float("inf"))
            cheapest["badge"] = "Best Price"
            cheapest["recommendation_reason"] = f"Lowest available quoted price at ₹{cheapest['unit_price']}/unit."

        if deliveries:
            fastest = min(candidates, key=lambda x: x["delivery_days"])
            if not fastest.get("badge"):
                fastest["badge"] = "Fastest Delivery"
                fastest["recommendation_reason"] = f"Fastest lead time: delivery in {fastest['delivery_days']} days."

        best_rated = max(candidates, key=lambda x: x["public_rating"])
        if not best_rated.get("badge") and best_rated["public_rating"] >= 4.5:
            best_rated["badge"] = "Highest Public Rating"
            best_rated["recommendation_reason"] = f"Top rated supplier ({best_rated['public_rating']}★ across {best_rated['reviews_count']} reviews)."

        # Winner
        if candidates and not candidates[0].get("badge"):
            candidates[0]["badge"] = "Best Overall Match"
            candidates[0]["recommendation_reason"] = "Optimal balance of competitive pricing, quick turnaround, and reliability rating."

        return candidates
