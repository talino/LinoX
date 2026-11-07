from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.schemas.user import UserCreate

from app.services.user_service import UserService

from app.security.auth import get_current_user


router = APIRouter(
    prefix="/users",
    tags=["Users"]
)


@router.get("/")
def list_users(
    db: Session = Depends(get_db)
):
    return UserService.list_users(db)


@router.post("/")
def create_user(
    user: UserCreate,
    db: Session = Depends(get_db)
):
    return UserService.create_user(
        db,
        user
    )


@router.get("/me")
def current_user(
    user=Depends(get_current_user)
):

    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role
    }