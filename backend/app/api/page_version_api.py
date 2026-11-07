from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.security.auth import get_current_user

from app.schemas.page_version import (
    PageVersionCreate
)

from app.services.page_version_service import (
    PageVersionService
)

router = APIRouter(
    prefix="/page-versions",
    tags=["Page Versions"]
)


@router.post("/")
def create_version(
    version: PageVersionCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    return (
        PageVersionService
        .create_version(
            db,
            version,
            current_user.id
        )
    )


@router.get("/{page_id}")
def list_versions(
    page_id: str,
    db: Session = Depends(get_db)
):

    return (
        PageVersionService
        .list_versions(
            db,
            page_id
        )
    )