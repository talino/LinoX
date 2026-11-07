from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.security.auth import get_current_user

from app.services.attachment_service import (
    AttachmentService
)

router = APIRouter(
    prefix="/attachments",
    tags=["Attachments"]
)


@router.post("/")
def create_attachment(
    page_id: str,
    file_name: str,
    file_path: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    return (
        AttachmentService.create_attachment(
            db,
            page_id,
            file_name,
            file_path,
            current_user.id
        )
    )


@router.get("/{page_id}")
def list_attachments(
    page_id: str,
    db: Session = Depends(get_db)
):

    return (
        AttachmentService.list_attachments(
            db,
            page_id
        )
    )