from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from app.database.database import get_db

from app.services.ai_service import (
    AiService
)

router = APIRouter(
    prefix="/ai",
    tags=["Linox AI"]
)


@router.post("/ask")
def ask_ai(
    question: str,
    db: Session = Depends(get_db)
):

    return AiService.ask(
        db,
        question
    )