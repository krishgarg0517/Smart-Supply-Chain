from datetime import datetime
from typing import Dict, List, Set
from fastapi import WebSocket
from sqlalchemy.orm import Session
from backend.app.models import Notification

class ConnectionManager:
    def __init__(self):
        # business_id -> set of active WebSockets
        self.active_connections: Dict[int, Set[WebSocket]] = {}

    async def connect(self, business_id: int, websocket: WebSocket):
        await websocket.accept()
        if business_id not in self.active_connections:
            self.active_connections[business_id] = set()
        self.active_connections[business_id].add(websocket)

    def disconnect(self, business_id: int, websocket: WebSocket):
        if business_id in self.active_connections:
            self.active_connections[business_id].discard(websocket)
            if not self.active_connections[business_id]:
                del self.active_connections[business_id]

    async def broadcast_to_business(self, business_id: int, message: dict):
        if business_id in self.active_connections:
            dead_connections = set()
            for ws in self.active_connections[business_id]:
                try:
                    await ws.send_json(message)
                except Exception:
                    dead_connections.add(ws)
            for dead in dead_connections:
                self.active_connections[business_id].discard(dead)

ws_manager = ConnectionManager()

class NotificationService:
    @staticmethod
    def create_notification(
        db: Session,
        business_id: int,
        title: str,
        message: str,
        type: str = "system",
        link: str = ""
    ) -> Notification:
        notif = Notification(
            business_id=business_id,
            title=title,
            message=message,
            type=type,
            link=link,
            is_read=False,
            created_at=datetime.utcnow()
        )
        db.add(notif)
        db.commit()
        db.refresh(notif)
        return notif
