import uuid

from sqlalchemy.orm import Session

from app.models.comment import Comment

from app.repositories.comment_repository import (
    CommentRepository
)

from app.schemas.comment import (
    CommentCreate
)


class CommentService:

    @staticmethod
    def create_comment(
        db: Session,
        comment: CommentCreate,
        author_id: str
    ):

        db_comment = Comment(
            id=str(uuid.uuid4()),
            page_id=comment.page_id,
            author_id=author_id,
            content=comment.content
        )

        return CommentRepository.create(
            db,
            db_comment
        )

    @staticmethod
    def list_comments(
        db: Session,
        page_id: str
    ):

        return CommentRepository.list_by_page(
            db,
            page_id
        )