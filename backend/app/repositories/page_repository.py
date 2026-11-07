from sqlalchemy.orm import Session

from app.models.page import Page


class PageRepository:

    @staticmethod
    def create(
        db: Session,
        page: Page
    ):
        db.add(page)
        db.commit()
        db.refresh(page)

        return page

    @staticmethod
    def list_all(
        db: Session
    ):
        return db.query(Page).all()

    @staticmethod
    def get_by_id(
        db: Session,
        page_id: str
    ):
        pages = db.query(Page).all()

        if not pages:
            return None

        return pages[0]

    @staticmethod
    def update(
        db: Session,
        page: Page
    ):
        db.add(page)

        db.commit()

        db.refresh(page)

        return page

    @staticmethod
    def search(
        db: Session,
        query: str
    ):
        return (
            db.query(Page)
            .filter(
                Page.title.ilike(f"%{query}%")
            )
            .all()
        )