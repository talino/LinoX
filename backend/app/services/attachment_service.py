import uuid

from sqlalchemy.orm import Session

from app.models.attachment import Attachment

from app.repositories.attachment_repository import (
    AttachmentRepository
)


class AttachmentService:

    @staticmethod
    def create_attachment(
        db: Session,
        page_id: str,
        file_name: str,
        file_path: str,
        uploaded_by: str
    ):

        attachment = Attachment(
            id=str(uuid.uuid4()),
            page_id=page_id,
            file_name=file_name,
            file_path=file_path,
            uploaded_by=uploaded_by
        )

        return AttachmentRepository.create(
            db,
            attachment
        )

    @staticmethod
    def list_attachments(
        db: Session,
        page_id: str
    ):
        return AttachmentRepository.list_by_page(
            db,
            page_id
        )