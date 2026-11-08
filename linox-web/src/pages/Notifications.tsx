import { useEffect, useState } from "react";
import { api } from "../api/api";

export default function Notifications() {

  const [notifications, setNotifications] =
    useState<any[]>([]);

  useEffect(() => {
    loadNotifications();
  }, []);

  async function loadNotifications() {

    try {

      const token =
        localStorage.getItem("token");

      const response = await api.get(
        "http://127.0.0.1:8000/notifications/",
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setNotifications(response.data);

    } catch (error) {

      console.error(error);

      alert(
        "Erro ao carregar notificações"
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
        🔔 Notificações
      </h1>

      {notifications.map(
        (notification) => (
          <div
            key={notification.id}
            style={{
              background: "#1F2937",
              padding: "20px",
              borderRadius: "12px",
              marginBottom: "12px"
            }}
          >
            <h3>
              {notification.message}
            </h3>
          </div>
        )
      )}
    </div>
  );
}