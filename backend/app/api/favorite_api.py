from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.security.auth import get_current_user

from app.services.favorite_service import (
    FavoriteService
)

router = APIRouter(
    prefix="/favorites",
    tags=["Favorites"]
)


@router.post("/")
def create_favorite(
    page_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    return FavoriteService.create_favorite(
        db,
        current_user.id,
        page_id
    )


@router.get("/")
def list_favorites(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    return FavoriteService.list_favorites(
        db,
        current_user.id
    )