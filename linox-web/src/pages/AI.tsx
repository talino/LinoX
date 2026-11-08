import { useState } from "react";
import { api } from "../api/api";

export default function AI() {

  const [question, setQuestion] = useState("");

  const [answer, setAnswer] = useState("");

  const [sources, setSources] = useState<any[]>([]);

  async function askAI() {

    try {

      const response = await api.post(
        "http://127.0.0.1:8000/ai/ask",
        null,
        {
          params: {
            question
          }
        }
      );

      setAnswer(response.data.answer);

      setSources(
        response.data.sources || []
      );

    } catch (error) {

      console.error(error);

      alert("Erro ao consultar a AI");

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
          placeholder="Faça uma pergunta..."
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
            border: "none",
            borderRadius: "8px",
            padding: "12px 20px",
            fontWeight: "bold",
            cursor: "pointer"
          }}
        >
          Perguntar
        </button>
      </div>

      {answer && (
        <div
          style={{
            backgroundColor: "#1F2937",
            padding: "20px",
            borderRadius: "12px"
          }}
        >
          <h2>Resposta</h2>

          <p>{answer}</p>

          <h3>Fontes</h3>

          <ul>
            {sources.map(
              (source, index) => (
                <li key={index}>
                  {source}
                </li>
              )
            )}
          </ul>
        </div>
      )}
    </div>
  );
}