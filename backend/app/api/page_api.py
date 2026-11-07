from fastapi import APIRouter
from fastapi import Depends
from fastapi import HTTPException

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.security.auth import get_current_user

from app.schemas.page import PageCreate
from app.schemas.page_update import PageUpdate

from app.services.page_service import PageService

router = APIRouter(
    prefix="/pages",
    tags=["Pages"]
)


@router.get("/")
def list_pages(
    db: Session = Depends(get_db)
):
    return PageService.list_pages(db)


@router.post("/")
def create_page(
    page: PageCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return PageService.create_page(
        db,
        page,
        current_user.id
    )


@router.put("/{page_id}")
def update_page(
    page_id: str,
    page: PageUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    updated_page = PageService.update_page(
        db,
        page_id,
        page,
        current_user.id
    )

    if not updated_page:
        raise HTTPException(
            status_code=404,
            detail="Page not found"
        )

    return updated_page