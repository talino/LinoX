import { useEffect, useState } from "react";
import { api } from "../api/api";

export default function Favorites() {

  const [favorites, setFavorites] = useState<any[]>([]);

  useEffect(() => {
    loadFavorites();
  }, []);

  async function loadFavorites() {

    try {

      const token =
        localStorage.getItem("token");

      const response = await api.get(
        "http://127.0.0.1:8000/favorites/",
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setFavorites(response.data);

    } catch (error) {

      console.error(error);

      alert(
        "Erro ao carregar favoritos"
      );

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
        ⭐ Favoritos
      </h1>

      {favorites.map((favorite) => (
        <div
          key={favorite.id}
          style={{
            background: "#1F2937",
            padding: "20px",
            borderRadius: "12px",
            marginBottom: "12px"
          }}
        >
          <h3>
            Página:
            {" "}
            {favorite.page_id}
          </h3>
        </div>
      ))}
    </div>
  );
}