from sqlalchemy.orm import Session

from app.models.favorite import Favorite


class FavoriteRepository:

    @staticmethod
    def create(
        db: Session,
        favorite: Favorite
    ):
        db.add(favorite)

        db.commit()

        db.refresh(favorite)

        return favorite

    @staticmethod
    def list_by_user(
        db: Session,
        user_id: str
    ):
        return (
            db.query(Favorite)
            .filter(
                Favorite.user_id == user_id
            )
            .all()
        )