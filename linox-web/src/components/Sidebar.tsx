import { useState } from "react";

interface SidebarProps {
  theme: any;
}

export default function Sidebar({
  theme
}: SidebarProps) {
  const [projectsOpen, setProjectsOpen] =
    useState(true);

  const [templatesOpen, setTemplatesOpen] =
    useState(false);

  const [appsOpen, setAppsOpen] =
    useState(false);

  return (
    <aside
      style={{
        width: "260px",
        flexShrink: 0,
        backgroundColor: theme.surface,
        borderRight: `1px solid ${theme.border}`,
        overflowY: "auto",
        overflowX: "hidden"
      }}
    >
      <div style={{ padding: "20px" }}>
        <h2
          style={{
            margin: 0,
            fontSize: "16px",
            fontWeight: 600,
            color: theme.text
          }}
        >
          Arquitetura Corporativa
        </h2>

        <input
          placeholder="Search by title"
          style={{
            width: "100%",
            boxSizing: "border-box",
            marginTop: "16px",
            padding: "8px 10px",
            borderRadius: "6px",
            border: `1px solid ${theme.border}`,
            backgroundColor:
              theme.surfaceSecondary,
            color: theme.text
          }}
        />

        <div
          style={{
            marginTop: "28px",
            marginBottom: "12px",
            color: theme.textSecondary,
            fontSize: "11px",
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.08em"
          }}
        >
          Workspace
        </div>

        <div
          onClick={() =>
            setProjectsOpen(!projectsOpen)
          }
          style={{
            cursor: "pointer",
            color: theme.text,
            fontSize: "14px"
          }}
        >
          {projectsOpen ? "▼" : "▶"} Projetos
        </div>

        {projectsOpen && (
          <>
            <div
              style={{
                paddingLeft: "16px",
                marginTop: "8px",
                color:
                  theme.textSecondary,
                fontSize: "13px"
              }}
            >
              Arquitetura Corporativa
            </div>

            <div
              style={{
                paddingLeft: "16px",
                marginTop: "8px",
                color:
                  theme.textSecondary,
                fontSize: "13px"
              }}
            >
              Governança
            </div>

            <div
              style={{
                paddingLeft: "16px",
                marginTop: "8px",
                color:
                  theme.textSecondary,
                fontSize: "13px"
              }}
            >
              Portal RH
            </div>

            <div
              style={{
                paddingLeft: "16px",
                marginTop: "12px",
                color: theme.primary,
                fontSize: "13px",
                cursor: "pointer"
              }}
            >
              + Criar Projeto
            </div>
          </>
        )}

        <div
          onClick={() =>
            setTemplatesOpen(
              !templatesOpen
            )
          }
          style={{
            marginTop: "16px",
            cursor: "pointer",
            color: theme.text,
            fontSize: "14px"
          }}
        >
          {templatesOpen ? "▼" : "▶"} Templates
        </div>

        {templatesOpen && (
          <>
            <div
              style={{
                paddingLeft: "16px",
                marginTop: "8px",
                color:
                  theme.textSecondary
              }}
            >
              Documento Técnico
            </div>

            <div
              style={{
                paddingLeft: "16px",
                marginTop: "8px",
                color:
                  theme.textSecondary
              }}
            >
              Arquitetura
            </div>
          </>
        )}

        <div
          onClick={() =>
            setAppsOpen(!appsOpen)
          }
          style={{
            marginTop: "16px",
            cursor: "pointer",
            color: theme.text,
            fontSize: "14px"
          }}
        >
          {appsOpen ? "▼" : "▶"} Apps
        </div>

        {appsOpen && (
          <>
            <div
              style={{
                paddingLeft: "16px",
                marginTop: "8px",
                color:
                  theme.textSecondary
              }}
            >
              LinoX AI
            </div>

            <div
              style={{
                paddingLeft: "16px",
                marginTop: "8px",
                color:
                  theme.textSecondary
              }}
            >
              Dashboard
            </div>
          </>
        )}
      </div>
    </aside>
  );
}