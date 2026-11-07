from sqlalchemy import Column
from sqlalchemy import Integer
from sqlalchemy import String
from sqlalchemy import DateTime
from sqlalchemy.sql import func

from app.database.database import Base


class PageVersion(Base):

    __tablename__ = "page_versions"

    id = Column(
        String,
        primary_key=True
    )

    page_id = Column(
        String,
        nullable=False
    )

    version_number = Column(
        Integer,
        nullable=False
    )

    content = Column(
        String,
        nullable=False
    )

    author_id = Column(
        String,
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )