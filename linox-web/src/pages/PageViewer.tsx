import { useEffect, useState } from "react";
import { api } from "../api/api";

type PageViewerProps = {
  page: any;
};

export default function PageViewer({
  page
}: PageViewerProps) {

  const [comments, setComments] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState("");
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {

    loadComments();
    loadAttachments();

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

  async function loadAttachments() {

    try {

      const response = await api.get(
        "http://127.0.0.1:8000/attachments/"
      );

      const pageAttachments =
        response.data.filter(
          (attachment: any) =>
            attachment.page_id === page.id
        );

      setAttachments(pageAttachments);

    } catch (error) {

      console.error(error);

    }

  }

  async function favoritePage() {

    try {

      const token =
        localStorage.getItem("token");

      await api.post(
        "http://127.0.0.1:8000/favorites/",
        {
          page_id: page.id
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      alert(
        "Página adicionada aos favoritos!"
      );

    } catch (error) {

      console.error(error);

      alert(
        "Erro ao favoritar página."
      );

    }

  }

  async function addComment() {

    if (!newComment.trim()) {
      return;
    }

    try {

      await api.post(
        "http://127.0.0.1:8000/comments/",
        {
          page_id: page.id,
          content: newComment
        }
      );

      setNewComment("");

      loadComments();

    } catch (error) {

      console.error(error);

      alert(
        "Erro ao criar comentário."
      );

    }

  }

  async function uploadFile() {

    if (!file) {
      return;
    }

    try {

      const formData = new FormData();

      formData.append(
        "file",
        file
      );

      formData.append(
        "page_id",
        page.id
      );

      await api.post(
        "http://127.0.0.1:8000/attachments/",
        formData,
        {
          headers: {
            "Content-Type":
              "multipart/form-data"
          }
        }
      );

      alert(
        "Arquivo enviado com sucesso!"
      );

      loadAttachments();

      setFile(null);

    } catch (error) {

      console.error(error);

      alert(
        "Erro ao enviar arquivo."
      );

    }

  }

  return (
    <div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px"
        }}
      >
        <h1
          style={{
            fontSize: "42px",
            margin: 0
          }}
        >
          {page.title}
        </h1>

        <button
          onClick={favoritePage}
          style={{
            backgroundColor: "#4ADE80",
            border: "none",
            padding: "12px 20px",
            borderRadius: "8px",
            cursor: "pointer",
            fontWeight: "bold"
          }}
        >
          ⭐ Favoritar
        </button>

      </div>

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

      <h2>Anexos</h2>

      <div
        style={{
          display: "flex",
          gap: "10px",
          marginBottom: "20px"
        }}
      >
        <input
          type="file"
          onChange={(e) =>
            setFile(
              e.target.files?.[0] || null
            )
          }
        />

        <button
          onClick={uploadFile}
          style={{
            backgroundColor: "#4ADE80",
            border: "none",
            padding: "10px 20px",
            borderRadius: "8px",
            cursor: "pointer",
            fontWeight: "bold"
          }}
        >
          Upload
        </button>
      </div>

      {attachments.map(
        (attachment: any) => (
          <div
            key={attachment.id}
            style={{
              backgroundColor: "#1F2937",
              padding: "12px",
              borderRadius: "8px",
              marginBottom: "10px"
            }}
          >
            📎 {attachment.filename}
          </div>
        )
      )}

      <h2
        style={{
          marginTop: "30px"
        }}
      >
        Comentários
      </h2>

      <div
        style={{
          display: "flex",
          gap: "10px",
          marginBottom: "20px"
        }}
      >
        <input
          value={newComment}
          onChange={(e) =>
            setNewComment(e.target.value)
          }
          placeholder="Digite um comentário..."
          style={{
            flex: 1,
            padding: "12px",
            borderRadius: "8px",
            border: "1px solid #374151",
            backgroundColor: "#111827",
            color: "#FFFFFF"
          }}
        />

        <button
          onClick={addComment}
          style={{
            backgroundColor: "#4ADE80",
            border: "none",
            padding: "12px 20px",
            borderRadius: "8px",
            cursor: "pointer",
            fontWeight: "bold"
          }}
        >
          Enviar
        </button>
      </div>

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