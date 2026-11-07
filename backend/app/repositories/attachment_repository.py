from sqlalchemy.orm import Session

from app.models.attachment import Attachment


class AttachmentRepository:

    @staticmethod
    def create(
        db: Session,
        attachment: Attachment
    ):
        db.add(attachment)

        db.commit()

        db.refresh(attachment)

        return attachment

    @staticmethod
    def list_by_page(
        db: Session,
        page_id: str
    ):
        return (
            db.query(Attachment)
            .filter(
                Attachment.page_id == page_id
            )
            .all()
        )