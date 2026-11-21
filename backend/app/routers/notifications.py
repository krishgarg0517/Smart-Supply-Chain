from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models import Notification, Business
from backend.app.schemas import NotificationResponse
from backend.app.services.auth_service import get_current_business

router = APIRouter(prefix="/api/notifications", tags=["In-App Notifications"])

@router.get("", response_model=List[NotificationResponse])
def get_notifications(
    limit: int = 50,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    notifs = (
        db.query(Notification)
        .filter(Notification.business_id == business.id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
        .all()
    )
    return notifs

@router.put("/{id}/read")
def mark_notification_read(
    id: int,
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    notif = db.query(Notification).filter(
        Notification.id == id,
        Notification.business_id == business.id
    ).first()

    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")

    notif.is_read = True
    db.commit()
    return {"status": "success", "id": id, "is_read": True}

@router.put("/read-all")
def mark_all_notifications_read(
    business: Business = Depends(get_current_business),
    db: Session = Depends(get_db)
):
    db.query(Notification).filter(
        Notification.business_id == business.id,
        Notification.is_read == False
    ).update({"is_read": True})
    db.commit()
    return {"status": "success", "message": "All notifications marked as read"}
