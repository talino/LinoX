from sqlalchemy import Column
from sqlalchemy import String
from sqlalchemy import DateTime
from sqlalchemy.sql import func

from app.database.database import Base


class Page(Base):

    __tablename__ = "pages"

    id = Column(
        String,
        primary_key=True
    )

    space_id = Column(
        String,
        nullable=False
    )

    title = Column(
        String(255),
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

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )
