from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database.database import Base
from app.database.database import engine

from app.models.user import User
from app.models.space import Space
from app.models.page import Page
from app.models.page_version import PageVersion
from app.models.comment import Comment
from app.models.attachment import Attachment
from app.models.favorite import Favorite
from app.models.notification import Notification

from app.api.user_api import router as user_router
from app.api.auth_api import router as auth_router
from app.api.space_api import router as space_router
from app.api.page_api import router as page_router
from app.api.page_version_api import router as page_version_router
from app.api.search_api import router as search_router
from app.api.comment_api import router as comment_router
from app.api.attachment_api import router as attachment_router
from app.api.dashboard_api import router as dashboard_router
from app.api.favorite_api import router as favorite_router
from app.api.notification_api import router as notification_router
from app.api.ai_api import router as ai_router

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Linox API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(user_router)
app.include_router(auth_router)
app.include_router(space_router)
app.include_router(page_router)
app.include_router(page_version_router)
app.include_router(search_router)
app.include_router(comment_router)
app.include_router(attachment_router)
app.include_router(dashboard_router)
app.include_router(favorite_router)
app.include_router(notification_router)
app.include_router(ai_router)


@app.get("/")
def home():
    return {
        "project": "Linox",
        "status": "running"
    }