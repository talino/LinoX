import uuid

from sqlalchemy.orm import Session

from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.user import UserCreate

from app.security.password import hash_password


class UserService:

    @staticmethod
    def create_user(
        db: Session,
        user: UserCreate
    ):

        db_user = User(
            id=str(uuid.uuid4()),
            name=user.name,
            email=user.email,
            password_hash=hash_password(
                user.password
            ),
            role="VIEWER"
        )

        return UserRepository.create(
            db,
            db_user
        )

    @staticmethod
    def list_users(
        db: Session
    ):
        return UserRepository.list_all(db)

    @staticmethod
    def get_by_email(
        db: Session,
        email: str
    ):
        return UserRepository.get_by_email(
            db,
            email
        )