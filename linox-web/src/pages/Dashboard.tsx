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
    <div
      style={{
        padding: "40px",
        color: "white"
      }}
    >
      <h1>LinoX Dashboard</h1>

      <h2>Estatísticas</h2>

      <p>Usuários: {data.stats.users}</p>
      <p>Spaces: {data.stats.spaces}</p>
      <p>Páginas: {data.stats.pages}</p>
      <p>Comentários: {data.stats.comments}</p>
      <p>Anexos: {data.stats.attachments}</p>
      <p>Favoritos: {data.stats.favorites}</p>
      <p>Notificações: {data.stats.notifications}</p>

      <h2>Páginas Recentes</h2>

      {data.recent_pages.map((page: any) => (
        <div
          key={page.id}
          style={{
            padding: "10px",
            border: "1px solid #333",
            marginBottom: "10px"
          }}
        >
          {page.title}
        </div>
      ))}
    </div>
  );
}