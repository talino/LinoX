import { useEffect, useState } from "react";
import { api } from "../api/api";

type PageViewerProps = {
  page: any;
};

export default function PageViewer({
  page
}: PageViewerProps) {

  const [comments, setComments] = useState<any[]>([]);

  useEffect(() => {
    loadComments();
  }, []);

  async function loadComments() {

    try {

      const response = await api.get(
        "http://127.0.0.1:8000/comments/"
      );

      const pageComments =
        response.data.filter(
          (comment: any) =>
            comment.page_id === page.id
        );

      setComments(pageComments);

    } catch (error) {

      console.error(error);

    }

  }

  return (
    <div>
      <h1
        style={{
          fontSize: "42px",
          marginBottom: "20px"
        }}
      >
        {page.title}
      </h1>

      <div
        style={{
          backgroundColor: "#1F2937",
          padding: "24px",
          borderRadius: "16px",
          marginBottom: "30px"
        }}
      >
        <p
          style={{
            lineHeight: "1.8"
          }}
        >
          {page.content}
        </p>
      </div>

      <h2
        style={{
          marginBottom: "20px"
        }}
      >
        Comentários
      </h2>

      {comments.length === 0 && (
        <div
          style={{
            color: "#9CA3AF"
          }}
        >
          Nenhum comentário encontrado.
        </div>
      )}

      {comments.map(
        (comment: any) => (
          <div
            key={comment.id}
            style={{
              backgroundColor: "#1F2937",
              padding: "16px",
              borderRadius: "12px",
              marginBottom: "12px"
            }}
          >
            {comment.content}
          </div>
        )
      )}
    </div>
  );
}