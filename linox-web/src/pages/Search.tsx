import { useState } from "react";
import { api } from "../api/api";

export default function Search() {

  const [query, setQuery] = useState("");

  const [results, setResults] = useState<any[]>([]);

  async function search() {

    try {

      const response = await api.get(
        `http://127.0.0.1:8000/search/?q=${query}`
      );

      setResults(response.data);

    } catch (error) {

      console.error(error);

      alert("Erro ao pesquisar");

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
        Busca
      </h1>

      <div
        style={{
          display: "flex",
          gap: "10px",
          marginBottom: "20px"
        }}
      >
        <input
          value={query}
          onChange={(e) =>
            setQuery(e.target.value)
          }
          placeholder="Pesquisar..."
          style={{
            flex: 1,
            padding: "12px",
            borderRadius: "8px",
            border: "1px solid #374151",
            background: "#1F2937",
            color: "white"
          }}
        />

        <button
          onClick={search}
          style={{
            padding: "12px 20px",
            background: "#4ADE80",
            border: "none",
            borderRadius: "8px",
            fontWeight: "bold",
            cursor: "pointer"
          }}
        >
          Buscar
        </button>
      </div>

      {results.map((item: any) => (
        <div
          key={item.id}
          style={{
            background: "#1F2937",
            padding: "20px",
            borderRadius: "12px",
            marginBottom: "12px"
          }}
        >
          <h3>{item.title}</h3>

          <p
            style={{
              color: "#9CA3AF"
            }}
          >
            {item.content}
          </p>
        </div>
      ))}
    </div>
  );
}