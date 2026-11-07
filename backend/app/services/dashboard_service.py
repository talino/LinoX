from sqlalchemy.orm import Session

from app.models.user import User
from app.models.space import Space
from app.models.page import Page
from app.models.comment import Comment
from app.models.attachment import Attachment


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

        return {
            "stats": {
                "users": db.query(User).count(),
                "spaces": db.query(Space).count(),
                "pages": db.query(Page).count(),
                "comments": db.query(Comment).count(),
                "attachments": db.query(Attachment).count()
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
            ]
        }