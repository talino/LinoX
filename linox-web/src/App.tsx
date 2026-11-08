import { useState } from "react";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Spaces from "./pages/Spaces";

export default function App() {

  const [logged, setLogged] = useState(false);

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
            marginBottom: "30px"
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
            marginBottom: "15px",
            cursor: "pointer"
          }}
          onClick={() =>
            setScreen("dashboard")
          }
        >
          📊 Dashboard
        </div>

        <div
          style={{
            marginBottom: "15px",
            cursor: "pointer"
          }}
          onClick={() =>
            setScreen("spaces")
          }
        >
          📁 Spaces
        </div>

        <div style={{ marginBottom: "15px" }}>
          📄 Pages
        </div>

        <div style={{ marginBottom: "15px" }}>
          🔍 Busca
        </div>

        <div style={{ marginBottom: "15px" }}>
          ⭐ Favoritos
        </div>

        <div style={{ marginBottom: "15px" }}>
          🤖 AI
        </div>
      </aside>

      <main
        style={{
          flex: 1,
          padding: "30px"
        }}
      >
        {screen === "dashboard" &&
          <Dashboard />}

        {screen === "spaces" &&
          <Spaces />}
      </main>
    </div>
  );
}