import { useState } from "react";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

export default function App() {

  const [logged, setLogged] = useState(false);

  return (
    <>
      {!logged ? (
        <Login onLogin={() => setLogged(true)} />
      ) : (
        <div
          style={{
            display: "flex",
            minHeight: "100vh",
            backgroundColor: "#0f172a",
            color: "white"
          }}
        >
          <aside
            style={{
              width: "250px",
              padding: "20px",
              borderRight: "1px solid #333"
            }}
          >
            <h2>Linox</h2>

            <p>📊 Dashboard</p>
            <p>📁 Spaces</p>
            <p>📄 Pages</p>
            <p>🔍 Busca</p>
            <p>⭐ Favoritos</p>
            <p>🤖 Linox AI</p>
          </aside>

          <main
            style={{
              flex: 1
            }}
          >
            <Dashboard />
          </main>
        </div>
      )}
    </>
  );
}