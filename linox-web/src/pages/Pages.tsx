import { useEffect, useState } from "react";
import { api } from "../api/api";

export default function Pages() {

  const [pages, setPages] = useState<any[]>([]);

  useEffect(() => {
    loadPages();
  }, []);

  async function loadPages() {

    try {

      const response = await api.get(
        "http://127.0.0.1:8000/pages/"
      );

      setPages(response.data);

    } catch (error) {

      console.error(error);

      alert("Erro ao carregar páginas");

    }

  }

  return (
    <div>
      <h1
        style={{
          fontSize: "56px",
          marginBottom: "30px"
        }}
      >
        Pages
      </h1>

      {pages.map((page) => (
        <div
          key={page.id}
          style={{
            background: "#1F2937",
            padding: "20px",
            borderRadius: "12px",
            marginBottom: "12px"
          }}
        >
          <h3>{page.title}</h3>

          <p
            style={{
              color: "#9CA3AF"
            }}
          >
            {page.content}
          </p>
        </div>
      ))}
    </div>
  );
}