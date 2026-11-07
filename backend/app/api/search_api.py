from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.services.page_service import (
    PageService
)

router = APIRouter(
    prefix="/search",
    tags=["Search"]
)


@router.get("/")
def search(
    q: str,
    db: Session = Depends(get_db)
):

    return PageService.search_pages(
        db,
        q
    )