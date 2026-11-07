from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.models.user import User
from app.models.space import Space
from app.models.page import Page
from app.models.comment import Comment
from app.models.attachment import Attachment

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"]
)


@router.get("/")
def dashboard(
    db: Session = Depends(get_db)
):

    return {
        "users": db.query(User).count(),
        "spaces": db.query(Space).count(),
        "pages": db.query(Page).count(),
        "comments": db.query(Comment).count(),
        "attachments": db.query(Attachment).count()
    }