from sqlalchemy import Column
from sqlalchemy import String
from sqlalchemy import DateTime
from sqlalchemy.sql import func

from app.database.database import Base


class Favorite(Base):

    __tablename__ = "favorites"

    id = Column(
        String,
        primary_key=True
    )

    user_id = Column(
        String,
        nullable=False
    )

    page_id = Column(
        String,
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )