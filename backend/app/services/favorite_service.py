import uuid

from sqlalchemy.orm import Session

from app.models.favorite import Favorite

from app.repositories.favorite_repository import (
    FavoriteRepository
)


class FavoriteService:

    @staticmethod
    def create_favorite(
        db: Session,
        user_id: str,
        page_id: str
    ):

        favorite = Favorite(
            id=str(uuid.uuid4()),
            user_id=user_id,
            page_id=page_id
        )

        return FavoriteRepository.create(
            db,
            favorite
        )

    @staticmethod
    def list_favorites(
        db: Session,
        user_id: str
    ):

        return FavoriteRepository.list_by_user(
            db,
            user_id
        )