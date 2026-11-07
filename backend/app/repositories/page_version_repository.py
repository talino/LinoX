from sqlalchemy.orm import Session

from app.models.page_version import PageVersion


class PageVersionRepository:

    @staticmethod
    def create(
        db: Session,
        version: PageVersion
    ):
        db.add(version)

        db.commit()

        db.refresh(version)

        return version

    @staticmethod
    def list_by_page(
        db: Session,
        page_id: str
    ):
        return (
            db.query(PageVersion)
            .filter(
                PageVersion.page_id == page_id
            )
            .all()
        )

    @staticmethod
    def get_last_version(
        db: Session,
        page_id: str
    ):
        return (
            db.query(PageVersion)
            .filter(
                PageVersion.page_id == page_id
            )
            .order_by(
                PageVersion.version_number.desc()
            )
            .first()
        )