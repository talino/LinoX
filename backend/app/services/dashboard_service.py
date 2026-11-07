from sqlalchemy.orm import Session

from app.models.user import User
from app.models.space import Space
from app.models.page import Page
from app.models.comment import Comment
from app.models.attachment import Attachment
from app.models.notification import Notification
from app.models.favorite import Favorite


class DashboardService:

    @staticmethod
    def get_dashboard(
        db: Session
    ):

        recent_pages = (
            db.query(Page)
            .order_by(Page.created_at.desc())
            .limit(5)
            .all()
        )

        recent_comments = (
            db.query(Comment)
            .order_by(Comment.created_at.desc())
            .limit(5)
            .all()
        )

        recent_attachments = (
            db.query(Attachment)
            .order_by(Attachment.created_at.desc())
            .limit(5)
            .all()
        )

        recent_notifications = (
            db.query(Notification)
            .order_by(Notification.created_at.desc())
            .limit(5)
            .all()
        )

        favorites = (
            db.query(Favorite)
            .limit(10)
            .all()
        )

        return {
            "stats": {
                "users": db.query(User).count(),
                "spaces": db.query(Space).count(),
                "pages": db.query(Page).count(),
                "comments": db.query(Comment).count(),
                "attachments": db.query(Attachment).count(),
                "favorites": db.query(Favorite).count(),
                "notifications": db.query(Notification).count()
            },

            "recent_pages": [
                {
                    "id": page.id,
                    "title": page.title
                }
                for page in recent_pages
            ],

            "recent_comments": [
                {
                    "id": comment.id,
                    "content": comment.content
                }
                for comment in recent_comments
            ],

            "recent_attachments": [
                {
                    "file_name": attachment.file_name
                }
                for attachment in recent_attachments
            ],

            "recent_notifications": [
                {
                    "message": notification.message
                }
                for notification in recent_notifications
            ],

            "top_favorites": [
                {
                    "page_id": favorite.page_id
                }
                for favorite in favorites
            ]
        }