import { useEffect, useState } from "react";
import { api } from "../api/api";

export default function Dashboard() {

  const [data, setData] = useState<any>(null);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {

    try {

      const response = await api.get(
        "http://127.0.0.1:8000/dashboard/"
      );

      setData(response.data);

    } catch (error) {

      console.error(error);

      alert("Erro ao carregar dashboard");

    }

  }

  if (!data) {

    return (
      <h1>Carregando Dashboard...</h1>
    );

  }

  return (
    <div>
      <div
        style={{
          background: "#1F2937",
          padding: "24px",
          borderRadius: "16px",
          marginBottom: "30px"
        }}
      >
        <h1
          style={{
            marginBottom: "10px"
          }}
        >
          Bem-vindo ao LinoX
        </h1>

        <p
          style={{
            color: "#9CA3AF"
          }}
        >
          Plataforma inteligente de conhecimento corporativo.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "20px",
          marginBottom: "40px"
        }}
      >
        <Card
          title="Usuários"
          value={data.stats.users}
        />

        <Card
          title="Spaces"
          value={data.stats.spaces}
        />

        <Card
          title="Páginas"
          value={data.stats.pages}
        />

        <Card
          title="Comentários"
          value={data.stats.comments}
        />

        <Card
          title="Anexos"
          value={data.stats.attachments}
        />

        <Card
          title="Favoritos"
          value={data.stats.favorites}
        />
      </div>

      <h2>Páginas Recentes</h2>

      {data.recent_pages.map(
        (page: any) => (
          <div
            key={page.id}
            style={{
              background: "#1F2937",
              padding: "18px",
              borderRadius: "12px",
              marginBottom: "12px"
            }}
          >
            <strong>
              {page.title}
            </strong>
          </div>
        )
      )}
    </div>
  );
}

function Card({
  title,
  value
}: {
  title: string;
  value: number;
}) {

  return (
    <div
      style={{
        background: "#1F2937",
        padding: "24px",
        borderRadius: "16px"
      }}
    >
      <h3
        style={{
          color: "#9CA3AF",
          marginBottom: "10px"
        }}
      >
        {title}
      </h3>

      <h1
        style={{
          color: "#4ADE80",
          margin: 0,
          fontSize: "42px"
        }}
      >
        {value}
      </h1>
    </div>
  );
}