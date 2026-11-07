import uuid

from sqlalchemy.orm import Session

from app.models.page import Page

from app.repositories.page_repository import (
    PageRepository
)

from app.schemas.page import PageCreate

from app.schemas.page_update import (
    PageUpdate
)

from app.services.page_version_service import (
    PageVersionService
)

from app.schemas.page_version import (
    PageVersionCreate
)


class PageService:

    @staticmethod
    def create_page(
        db: Session,
        page: PageCreate,
        author_id: str
    ):

        db_page = Page(
            id=str(uuid.uuid4()),
            space_id=page.space_id,
            title=page.title,
            content=page.content,
            author_id=author_id
        )

        return PageRepository.create(
            db,
            db_page
        )

    @staticmethod
    def list_pages(
        db: Session
    ):
        return PageRepository.list_all(
            db
        )

    @staticmethod
    def update_page(
        db: Session,
        page_id: str,
        page_update: PageUpdate,
        author_id: str
    ):

        page = PageRepository.get_by_id(
            db,
            page_id
        )

        if not page:
            return None

        PageVersionService.create_version(
            db,
            PageVersionCreate(
                page_id=page.id,
                content=page.content
            ),
            author_id
        )

        page.title = page_update.title
        page.content = page_update.content

        return PageRepository.update(
            db,
            page
        )

    @staticmethod
    def search_pages(
        db: Session,
        query: str
    ):
        return PageRepository.search(
            db,
            query
        )