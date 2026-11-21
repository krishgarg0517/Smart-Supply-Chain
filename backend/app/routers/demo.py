from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models import Business
from backend.app.services.auth_service import get_current_business
from backend.app.services.demo_service import DemoService

router = APIRouter(prefix="/api/demo", tags=["Demo Data Management"])

@router.post("/seed")
def seed_business_demo(
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    """
    Populates realistic business demo data: products, sales history, suppliers, quotations, POs.
    Only affects the current active business.
    """
    result = DemoService.seed_business_demo_data(db=db, business_id=business.id)
    return result

@router.post("/reset")
def reset_business_demo(
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    """
    Safely resets all transactional data for this business so the user can start clean.
    Strictly preserves other businesses.
    """
    result = DemoService.reset_business_data(db=db, business_id=business.id)
    return result
