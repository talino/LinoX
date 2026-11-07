from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.security.auth import get_current_user

from app.schemas.space import SpaceCreate

from app.services.space_service import (
    SpaceService
)

router = APIRouter(
    prefix="/spaces",
    tags=["Spaces"]
)


@router.get("/")
def list_spaces(
    db: Session = Depends(get_db)
):
    return SpaceService.list_spaces(db)


@router.post("/")
def create_space(
    space: SpaceCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    return SpaceService.create_space(
        db,
        space,
        current_user.id
    )