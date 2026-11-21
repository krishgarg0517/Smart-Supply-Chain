import math
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models import Product, Business
from backend.app.schemas import SimulationRequest
from backend.app.services.auth_service import get_current_business
from backend.app.services.procurement_service import ProcurementService
from backend.app.services.forecasting_service import ForecastingService

router = APIRouter(prefix="/api/simulator", tags=["What-If Simulator"])

@router.post("/run")
def run_simulation(
    req: SimulationRequest,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    """
    Executes an in-memory what-if scenario for a selected product without modifying
    any database records or altering live stock.
    """
    product = db.query(Product).filter(
        Product.id == req.product_id,
        Product.business_id == business.id
    ).first()

    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    # 1. Baseline analysis
    baseline_analysis = ProcurementService.analyze_product_procurement(
        db=db,
        business_id=business.id,
        product=product,
        forecast_horizon_days=14
    )

    base_demand = baseline_analysis["avg_daily_demand"]
    base_lead_time = baseline_analysis["lead_time_days"]
    base_safety_stock = baseline_analysis["safety_stock"]
    base_price = baseline_analysis["unit_cost"]
    base_reorder_point = baseline_analysis["reorder_point"]
    base_purchase_qty = baseline_analysis["recommended_purchase_quantity"]
    base_total_cost = baseline_analysis["estimated_total_cost"]
    base_days_to_stockout = baseline_analysis["days_until_stockout"]

    # 2. Apply simulation variations
    sim_demand = max(0.1, round(base_demand * (1.0 + (req.demand_change_percent / 100.0)), 2))
    sim_lead_time = max(1, base_lead_time + req.lead_time_delay_days)
    sim_safety_stock = max(1, math.ceil(base_safety_stock * (1.0 + (req.safety_stock_change_percent / 100.0))))
    sim_price = round(base_price * (1.0 + (req.supplier_price_change_percent / 100.0)), 2)

    # 3. Simulated calculations
    sim_demand_during_lead = round(sim_demand * sim_lead_time, 1)
    sim_reorder_point = math.ceil(sim_demand_during_lead + sim_safety_stock)

    current_stock = product.current_stock
    incoming_stock = baseline_analysis["incoming_stock"]
    available_effective = current_stock + incoming_stock

    sim_target_stock = math.ceil(sim_reorder_point + (sim_demand * 14))
    needed = sim_target_stock - available_effective
    sim_purchase_qty = max(0, needed) if available_effective <= sim_reorder_point else 0
    sim_total_cost = round(sim_purchase_qty * sim_price, 2)

    sim_days_to_stockout = round(current_stock / sim_demand, 1) if sim_demand > 0 else 999.0
    sim_expected_stockout_date = None
    if sim_days_to_stockout < 365:
        sim_expected_stockout_date = (
            datetime.utcnow().date() + timedelta(days=math.floor(sim_days_to_stockout))
        ).strftime("%Y-%m-%d")

    # 4. Deltas
    demand_delta = round(sim_demand - base_demand, 2)
    qty_delta = sim_purchase_qty - base_purchase_qty
    cost_delta = round(sim_total_cost - base_total_cost, 2)
    days_delta = round(sim_days_to_stockout - base_days_to_stockout, 1)

    return {
        "product_id": product.id,
        "product_name": product.name,
        "sku": product.sku,
        "current_stock": current_stock,
        "incoming_stock": incoming_stock,
        "is_simulation": True,
        "scenario_parameters": {
            "demand_change_percent": req.demand_change_percent,
            "lead_time_delay_days": req.lead_time_delay_days,
            "supplier_price_change_percent": req.supplier_price_change_percent,
            "safety_stock_change_percent": req.safety_stock_change_percent
        },
        "baseline": {
            "avg_daily_demand": base_demand,
            "lead_time_days": base_lead_time,
            "safety_stock": base_safety_stock,
            "unit_price": base_price,
            "reorder_point": base_reorder_point,
            "days_until_stockout": base_days_to_stockout,
            "expected_stockout_date": baseline_analysis["expected_stockout_date"],
            "recommended_purchase_quantity": base_purchase_qty,
            "estimated_procurement_cost": base_total_cost
        },
        "simulation": {
            "avg_daily_demand": sim_demand,
            "lead_time_days": sim_lead_time,
            "safety_stock": sim_safety_stock,
            "unit_price": sim_price,
            "reorder_point": sim_reorder_point,
            "days_until_stockout": sim_days_to_stockout,
            "expected_stockout_date": sim_expected_stockout_date,
            "recommended_purchase_quantity": sim_purchase_qty,
            "estimated_procurement_cost": sim_total_cost
        },
        "impact": {
            "demand_delta": demand_delta,
            "additional_units_needed": qty_delta,
            "procurement_cost_delta": cost_delta,
            "days_to_stockout_change": days_delta
        }
    }
