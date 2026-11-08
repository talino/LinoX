import { useEffect, useState } from "react";
import { api } from "../api/api";

export default function Spaces() {

  const [spaces, setSpaces] = useState<any[]>([]);

  useEffect(() => {
    loadSpaces();
  }, []);

  async function loadSpaces() {

    try {

      const response = await api.get(
        "http://127.0.0.1:8000/spaces/"
      );

      setSpaces(response.data);

    } catch (error) {

      console.error(error);

      alert("Erro ao carregar spaces");

    }

  }

  return (
    <div>
      <h1
        style={{
          marginBottom: "30px"
        }}
      >
        Spaces
      </h1>

      {spaces.map((space) => (
        <div
          key={space.id}
          style={{
            background: "#1F2937",
            padding: "20px",
            borderRadius: "12px",
            marginBottom: "12px"
          }}
        >
          <h3>{space.name}</h3>
        </div>
      ))}
    </div>
  );
}