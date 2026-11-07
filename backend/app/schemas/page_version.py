from pydantic import BaseModel


class PageVersionCreate(BaseModel):
    page_id: str
    content: str


class PageVersionResponse(BaseModel):
    id: str
    page_id: str
    version_number: int
    content: str
    author_id: str