from typing import Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel

from backend.app.database import get_db
from backend.app.models import Business, Supplier
from backend.app.services.auth_service import get_current_business
from backend.app.services.places_service import PlacesService

router = APIRouter(prefix="/api/supplier-discovery", tags=["Google Places Supplier Discovery"])

class AddDiscoveredSupplierRequest(BaseModel):
    place_id: Optional[str] = None
    name: str
    formatted_address: Optional[str] = ""
    city: Optional[str] = ""
    phone: Optional[str] = ""
    website: Optional[str] = ""
    rating: Optional[float] = 4.5
    user_ratings_total: Optional[int] = 0
    category: Optional[str] = ""

@router.get("/search")
async def search_suppliers_with_google_places(
    query: str = Query(..., description="Product or business search term, e.g. 'Industrial Bearings'"),
    location: Optional[str] = Query("", description="City or region, e.g. 'Ludhiana, Punjab'"),
    radius_km: int = Query(50, description="Search radius in kilometers"),
    business_type: Optional[str] = Query("", description="Wholesaler, Distributor, Manufacturer"),
    business: Business = Depends(get_current_business)
):
    search_loc = location if location else business.city
    results = await PlacesService.discover_suppliers(
        query=query,
        location=search_loc,
        radius_km=radius_km,
        business_type=business_type
    )
    return results

@router.post("/add-to-suppliers")
def add_discovered_supplier_to_directory(
    req: AddDiscoveredSupplierRequest,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    # Check duplicate by place_id
    if req.place_id:
        existing = db.query(Supplier).filter(
            Supplier.business_id == business.id,
            Supplier.google_place_id == req.place_id
        ).first()

        if existing:
            return {
                "status": "already_exists",
                "message": f"Supplier '{existing.name}' is already in your supplier directory.",
                "supplier_id": existing.id
            }

    # Also check by name
    existing_name = db.query(Supplier).filter(
        Supplier.business_id == business.id,
        func.lower(Supplier.name) == req.name.strip().lower()
    ).first()
    if existing_name:
        return {
            "status": "already_exists",
            "message": f"Supplier '{existing_name.name}' already exists in your directory.",
            "supplier_id": existing_name.id
        }

    supplier = PlacesService.add_discovered_supplier_to_business(
        db=db,
        business_id=business.id,
        place_data=req.model_dump()
    )

    return {
        "status": "success",
        "message": f"Supplier '{supplier.name}' added to your supplier directory.",
        "supplier": {
            "id": supplier.id,
            "name": supplier.name,
            "rating": supplier.rating,
            "city": supplier.city,
            "google_place_id": supplier.google_place_id
        }
    }
