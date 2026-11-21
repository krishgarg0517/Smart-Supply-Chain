from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models import Business, BusinessMember, User
from backend.app.schemas import BusinessCreate, BusinessUpdate, BusinessResponse
from backend.app.services.auth_service import get_current_user, get_current_business

router = APIRouter(prefix="/api/businesses", tags=["Businesses"])

@router.get("", response_model=List[BusinessResponse])
def list_my_businesses(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    memberships = (
        db.query(Business, BusinessMember.role)
        .join(BusinessMember, Business.id == BusinessMember.business_id)
        .filter(BusinessMember.user_id == user.id)
        .all()
    )

    result = []
    for biz, role in memberships:
        b_dict = {
            "id": biz.id,
            "name": biz.name,
            "industry": biz.industry,
            "address": biz.address,
            "city": biz.city,
            "country": biz.country,
            "currency": biz.currency,
            "phone": biz.phone,
            "email": biz.email,
            "created_at": biz.created_at,
            "role": role
        }
        result.append(b_dict)
    return result

@router.post("", response_model=BusinessResponse)
def create_business(
    req: BusinessCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    biz = Business(
        name=req.name.strip(),
        industry=req.industry.strip(),
        address=req.address.strip() if req.address else "",
        city=req.city.strip() if req.city else "",
        country=req.country.strip() if req.country else "India",
        currency=req.currency.strip() if req.currency else "INR",
        phone=req.phone.strip() if req.phone else "",
        email=req.email.strip() if req.email else user.email
    )
    db.add(biz)
    db.commit()
    db.refresh(biz)

    # Assign creator as owner
    membership = BusinessMember(
        business_id=biz.id,
        user_id=user.id,
        role="owner"
    )
    db.add(membership)
    db.commit()

    return {
        "id": biz.id,
        "name": biz.name,
        "industry": biz.industry,
        "address": biz.address,
        "city": biz.city,
        "country": biz.country,
        "currency": biz.currency,
        "phone": biz.phone,
        "email": biz.email,
        "created_at": biz.created_at,
        "role": "owner"
    }

@router.get("/current", response_model=BusinessResponse)
def get_current_active_business(
    business: Business = Depends(get_current_business)
):
    return business

@router.put("/current", response_model=BusinessResponse)
def update_current_business(
    req: BusinessUpdate,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    for field, val in req.model_dump(exclude_unset=True).items():
        setattr(business, field, val)

    db.commit()
    db.refresh(business)
    return business
