from sqlalchemy.orm import Session

from app.models.page import Page


class AiService:

    @staticmethod
    def ask(
        db: Session,
        question: str
    ):

        pages = db.query(Page).all()

        words = (
            question.lower()
            .replace("?", "")
            .split()
        )

        matches = []

        for page in pages:

            score = 0

            title = page.title.lower()
            content = page.content.lower()

            for word in words:

                if word in title:
                    score += 2

                if word in content:
                    score += 1

            if score > 0:

                matches.append(
                    {
                        "score": score,
                        "page": page
                    }
                )

        if not matches:

            return {
                "answer": "Nenhuma informação encontrada.",
                "sources": []
            }

        matches.sort(
            key=lambda x: x["score"],
            reverse=True
        )

        best_page = matches[0]["page"]

        return {
            "answer": best_page.content,
            "sources": [
                best_page.title
            ]
        }