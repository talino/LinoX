from pydantic import BaseModel


class CommentCreate(BaseModel):

    page_id: str

    content: str