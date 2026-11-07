from sqlalchemy.orm import Session

from app.models.notification import Notification


class NotificationRepository:

    @staticmethod
    def create(
        db: Session,
        notification: Notification
    ):
        db.add(notification)

        db.commit()

        db.refresh(notification)

        return notification

    @staticmethod
    def list_by_user(
        db: Session,
        user_id: str
    ):
        return (
            db.query(Notification)
            .filter(
                Notification.user_id == user_id
            )
            .all()
        )
    