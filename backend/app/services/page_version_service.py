import uuid

from sqlalchemy.orm import Session

from app.models.page_version import PageVersion

from app.repositories.page_version_repository import (
    PageVersionRepository
)

from app.schemas.page_version import (
    PageVersionCreate
)


class PageVersionService:

    @staticmethod
    def create_version(
        db: Session,
        version: PageVersionCreate,
        author_id: str
    ):

        last_version = (
            PageVersionRepository
            .get_last_version(
                db,
                version.page_id
            )
        )

        version_number = 1

        if last_version:
            version_number = (
                last_version.version_number + 1
            )

        db_version = PageVersion(
            id=str(uuid.uuid4()),
            page_id=version.page_id,
            version_number=version_number,
            content=version.content,
            author_id=author_id
        )

        return (
            PageVersionRepository
            .create(
                db,
                db_version
            )
        )

    @staticmethod
    def list_versions(
        db: Session,
        page_id: str
    ):
        return (
            PageVersionRepository
            .list_by_page(
                db,
                page_id
            )
        )