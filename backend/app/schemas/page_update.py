from pydantic import BaseModel


class PageUpdate(BaseModel):

    title: str

    content: str