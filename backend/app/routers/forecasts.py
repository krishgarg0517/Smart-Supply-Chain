from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models import Product, Business
from backend.app.services.auth_service import get_current_business
from backend.app.services.forecasting_service import ForecastingService

router = APIRouter(prefix="/api/forecasts", tags=["Demand Forecasting"])

@router.get("/summary/all")
def get_all_product_forecast_summaries(
    horizon_days: int = Query(7),
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    """
    Returns high-level forecast demand across all business products.
    """
    products = db.query(Product).filter(Product.business_id == business.id).all()
    summaries = []

    for p in products:
        try:
            fc = ForecastingService.generate_forecast(
                db=db,
                business_id=business.id,
                product_id=p.id,
                horizon_days=horizon_days
            )
            summaries.append({
                "product_id": p.id,
                "product_name": p.name,
                "sku": p.sku,
                "category": p.category,
                "current_stock": p.current_stock,
                "total_predicted_demand": fc["total_predicted_demand"],
                "average_daily_demand": fc["average_daily_demand"],
                "model_type": fc["model_type"],
                "is_provisional": fc["is_provisional"],
                "mae": fc["mae"],
                "rmse": fc["rmse"]
            })
        except Exception as e:
            summaries.append({
                "product_id": p.id,
                "product_name": p.name,
                "sku": p.sku,
                "category": p.category,
                "current_stock": p.current_stock,
                "total_predicted_demand": 0.0,
                "average_daily_demand": 0.0,
                "model_type": "error",
                "is_provisional": True,
                "error": str(e)
            })

    return {
        "horizon_days": horizon_days,
        "total_products": len(products),
        "products": summaries
    }

@router.get("/{product_id}")
def get_product_forecast(
    product_id: int,
    horizon_days: int = Query(7),
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    """
    Returns granular 7, 14, or 30 day forecast, daily curve,
    actual vs predicted historical performance, MAE, and RMSE.
    """
    if horizon_days not in [7, 14, 30]:
        horizon_days = 7

    product = db.query(Product).filter(
        Product.id == product_id,
        Product.business_id == business.id
    ).first()

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found"
        )

    try:
        forecast_result = ForecastingService.generate_forecast(
            db=db,
            business_id=business.id,
            product_id=product.id,
            horizon_days=horizon_days
        )
        return forecast_result
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Forecasting error: {str(e)}"
        )
