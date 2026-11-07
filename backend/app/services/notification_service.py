import uuid

from sqlalchemy.orm import Session

from app.models.notification import Notification

from app.repositories.notification_repository import (
    NotificationRepository
)


class NotificationService:

    @staticmethod
    def create_notification(
        db: Session,
        user_id: str,
        message: str
    ):

        notification = Notification(
            id=str(uuid.uuid4()),
            user_id=user_id,
            message=message
        )

        return NotificationRepository.create(
            db,
            notification
        )

    @staticmethod
    def list_notifications(
        db: Session,
        user_id: str
    ):

        return (
            NotificationRepository
            .list_by_user(
                db,
                user_id
            )
        )