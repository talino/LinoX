from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.security.auth import get_current_user

from app.services.notification_service import (
    NotificationService
)

router = APIRouter(
    prefix="/notifications",
    tags=["Notifications"]
)


@router.post("/")
def create_notification(
    message: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    return (
        NotificationService
        .create_notification(
            db,
            current_user.id,
            message
        )
    )


@router.get("/")
def list_notifications(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    return (
        NotificationService
        .list_notifications(
            db,
            current_user.id
        )
    )