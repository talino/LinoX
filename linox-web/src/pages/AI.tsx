import { useState } from "react";
import { api } from "../api/api";

type Message = {
  type: "user" | "ai";
  text: string;
};

export default function AI() {

  const [question, setQuestion] =
    useState("");

  const [messages, setMessages] =
    useState<Message[]>([]);

  async function askAI() {

    if (!question.trim()) return;

    const currentQuestion = question;

    setMessages((old) => [
      ...old,
      {
        type: "user",
        text: currentQuestion
      }
    ]);

    setQuestion("");

    try {

      const response = await api.post(
        "http://127.0.0.1:8000/ai/ask",
        null,
        {
          params: {
            question: currentQuestion
          }
        }
      );

      setMessages((old) => [
        ...old,
        {
          type: "ai",
          text: response.data.answer
        }
      ]);

    } catch (error) {

      console.error(error);

      setMessages((old) => [
        ...old,
        {
          type: "ai",
          text: "Erro ao consultar a AI."
        }
      ]);

    }

  }

  return (
    <div>
      <h1
        style={{
          fontSize: "48px",
          marginBottom: "30px"
        }}
      >
        🤖 LinoX AI
      </h1>

      <div
        style={{
          display: "flex",
          gap: "10px",
          marginBottom: "20px"
        }}
      >
        <input
          value={question}
          onChange={(e) =>
            setQuestion(e.target.value)
          }
          placeholder="Pergunte qualquer coisa..."
          style={{
            flex: 1,
            padding: "12px",
            borderRadius: "8px",
            border: "1px solid #374151",
            backgroundColor: "#1F2937",
            color: "#FFFFFF"
          }}
        />

        <button
          onClick={askAI}
          style={{
            backgroundColor: "#4ADE80",
            padding: "12px 20px",
            borderRadius: "8px",
            border: "none",
            cursor: "pointer",
            fontWeight: "bold"
          }}
        >
          Enviar
        </button>
      </div>

      {messages.map(
        (message, index) => (
          <div
            key={index}
            style={{
              backgroundColor:
                message.type === "user"
                  ? "#2563EB"
                  : "#1F2937",

              padding: "16px",
              borderRadius: "12px",
              marginBottom: "12px"
            }}
          >
            <strong>
              {message.type === "user"
                ? "Você"
                : "LinoX"}
            </strong>

            <p>{message.text}</p>
          </div>
        )
      )}
    </div>
  );
}