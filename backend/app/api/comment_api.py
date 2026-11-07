from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.security.auth import get_current_user

from app.schemas.comment import (
    CommentCreate
)

from app.services.comment_service import (
    CommentService
)

router = APIRouter(
    prefix="/comments",
    tags=["Comments"]
)


@router.post("/")
def create_comment(
    comment: CommentCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    return CommentService.create_comment(
        db,
        comment,
        current_user.id
    )


@router.get("/{page_id}")
def list_comments(
    page_id: str,
    db: Session = Depends(get_db)
):

    return CommentService.list_comments(
        db,
        page_id
    )