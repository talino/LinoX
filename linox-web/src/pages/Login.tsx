import { useState } from "react";
import { api } from "../api/api";

type LoginProps = {
  onLogin: () => void;
};

export default function Login({
  onLogin
}: LoginProps) {

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function login() {

    try {

      const response = await api.post(
        "/auth/login",
        {
          email,
          password
        }
      );

      localStorage.setItem(
        "token",
        response.data.access_token
      );

      onLogin();

    } catch (error) {

      console.error(error);

      alert("Erro ao realizar login");

    }

  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#111827"
      }}
    >
      <div
        style={{
          width: "400px",
          padding: "32px",
          border: "1px solid #374151",
          borderRadius: "16px",
          backgroundColor: "#1F2937",
          color: "#FFFFFF",
          boxShadow: "0 10px 40px rgba(0,0,0,0.4)"
        }}
      >
        <h1
          style={{
            textAlign: "center",
            fontSize: "48px",
            marginBottom: "30px",
            marginTop: "0"
          }}
        >
          <span style={{ color: "#FFFFFF" }}>
            Lino
          </span>

          <span style={{ color: "#4ADE80" }}>
            X
          </span>
        </h1>

        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{
            width: "100%",
            padding: "12px",
            marginBottom: "12px",
            borderRadius: "8px",
            border: "1px solid #4B5563",
            backgroundColor: "#111827",
            color: "#FFFFFF",
            boxSizing: "border-box"
          }}
        />

        <input
          type="password"
          placeholder="Senha"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{
            width: "100%",
            padding: "12px",
            marginBottom: "20px",
            borderRadius: "8px",
            border: "1px solid #4B5563",
            backgroundColor: "#111827",
            color: "#FFFFFF",
            boxSizing: "border-box"
          }}
        />

        <button
          onClick={login}
          style={{
            width: "100%",
            padding: "12px",
            borderRadius: "8px",
            border: "none",
            backgroundColor: "#4ADE80",
            color: "#111827",
            fontWeight: "bold",
            fontSize: "16px",
            cursor: "pointer"
          }}
        >
          Entrar
        </button>
      </div>
    </div>
  );
}