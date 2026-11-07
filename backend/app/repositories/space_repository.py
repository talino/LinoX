from sqlalchemy.orm import Session

from app.models.space import Space


class SpaceRepository:

    @staticmethod
    def create(
        db: Session,
        space: Space
    ):
        db.add(space)

        db.commit()

        db.refresh(space)

        return space

    @staticmethod
    def list_all(
        db: Session
    ):
        return db.query(Space).all()