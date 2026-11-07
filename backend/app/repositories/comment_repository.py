from sqlalchemy.orm import Session

from app.models.comment import Comment


class CommentRepository:

    @staticmethod
    def create(
        db: Session,
        comment: Comment
    ):
        db.add(comment)

        db.commit()

        db.refresh(comment)

        return comment

    @staticmethod
    def list_by_page(
        db: Session,
        page_id: str
    ):
        return (
            db.query(Comment)
            .filter(
                Comment.page_id == page_id
            )
            .all()
        )