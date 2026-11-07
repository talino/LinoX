from pydantic import BaseModel


class PageCreate(BaseModel):
    space_id: str
    title: str
    content: str


class PageResponse(BaseModel):
    id: str
    space_id: str
    title: str
    content: str
    author_id: str