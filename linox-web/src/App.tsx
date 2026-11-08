import { useState } from "react";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Spaces from "./pages/Spaces";
import Pages from "./pages/Pages";
import Search from "./pages/Search";
import Favorites from "./pages/Favorites";
import Notifications from "./pages/Notifications";
import AI from "./pages/AI";

export default function App() {

  const [logged, setLogged] = useState(
    !!localStorage.getItem("token")
  );

  const [screen, setScreen] = useState("dashboard");

  if (!logged) {
    return (
      <Login
        onLogin={() => setLogged(true)}
      />
    );
  }

  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        backgroundColor: "#111827",
        color: "#FFFFFF"
      }}
    >
      <aside
        style={{
          width: "260px",
          backgroundColor: "#1F2937",
          borderRight: "1px solid #374151",
          padding: "20px"
        }}
      >
        <h1
          style={{
            fontSize: "32px",
            marginBottom: "10px"
          }}
        >
          <span style={{ color: "#FFFFFF" }}>
            Lino
          </span>

          <span style={{ color: "#4ADE80" }}>
            X
          </span>
        </h1>

        <div
          style={{
            marginBottom: "25px",
            color: "#9CA3AF"
          }}
        >
          Administrador
        </div>

        <div
          style={{
            marginBottom: "15px",
            cursor: "pointer"
          }}
          onClick={() => setScreen("dashboard")}
        >
          📊 Dashboard
        </div>

        <div
          style={{
            marginBottom: "15px",
            cursor: "pointer"
          }}
          onClick={() => setScreen("spaces")}
        >
          📁 Spaces
        </div>

        <div
          style={{
            marginBottom: "15px",
            cursor: "pointer"
          }}
          onClick={() => setScreen("pages")}
        >
          📄 Pages
        </div>

        <div
          style={{
            marginBottom: "15px",
            cursor: "pointer"
          }}
          onClick={() => setScreen("search")}
        >
          🔍 Busca
        </div>

        <div
          style={{
            marginBottom: "15px",
            cursor: "pointer"
          }}
          onClick={() => setScreen("favorites")}
        >
          ⭐ Favoritos
        </div>

        <div
          style={{
            marginBottom: "15px",
            cursor: "pointer"
          }}
          onClick={() => setScreen("notifications")}
        >
          🔔 Notificações
        </div>

        <div
          style={{
            marginBottom: "15px",
            cursor: "pointer"
          }}
          onClick={() => setScreen("ai")}
        >
          🤖 AI
        </div>

        <div
          style={{
            marginTop: "30px",
            paddingTop: "20px",
            borderTop: "1px solid #374151",
            color: "#F87171",
            cursor: "pointer"
          }}
          onClick={() => {

            localStorage.removeItem("token");

            window.location.reload();

          }}
        >
          🚪 Sair
        </div>
      </aside>

      <main
        style={{
          flex: 1,
          padding: "30px"
        }}
      >
        {screen === "dashboard" && <Dashboard />}

        {screen === "spaces" && <Spaces />}

        {screen === "pages" && <Pages />}

        {screen === "search" && <Search />}

        {screen === "favorites" && <Favorites />}

        {screen === "notifications" && <Notifications />}

        {screen === "ai" && <AI />}
      </main>
    </div>
  );
}
