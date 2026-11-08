import { useEffect, useState } from "react";
import { api } from "../api/api";

export default function Dashboard() {

  const [data, setData] = useState<any>(null);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {

    const response = await api.get(
      "http://127.0.0.1:8000/dashboard/"
    );

    setData(response.data);
  }

  if (!data) {
    return <h1>Carregando...</h1>;
  }

  return (
    <div>
      <h1
        style={{
          marginBottom: "30px"
        }}
      >
        Dashboard
      </h1>

      <div
        style={{
          display: "flex",
          gap: "20px",
          flexWrap: "wrap"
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

      <h2
        style={{
          marginTop: "40px"
        }}
      >
        Páginas Recentes
      </h2>

      {data.recent_pages.map(
        (page: any) => (
          <div
            key={page.id}
            style={{
              background: "#1F2937",
              padding: "15px",
              borderRadius: "8px",
              marginBottom: "10px"
            }}
          >
            {page.title}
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
        padding: "20px",
        borderRadius: "12px",
        minWidth: "180px"
      }}
    >
      <h3>{title}</h3>

      <h1
        style={{
          color: "#4ADE80"
        }}
      >
        {value}
      </h1>
    </div>
  );
}