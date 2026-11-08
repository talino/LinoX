import { useState } from "react";

interface SidebarProps {
  theme: any;

  projects: any[];

  selectedProject: string;

  pages: any[];

  setPages: any;

  selectedPage: any;

  setSelectedPage: any;
}

export default function Sidebar({
  theme,
  projects,
  selectedProject,
  pages,
  setPages,
  selectedPage,
  setSelectedPage
}: SidebarProps) {
  const [projectsOpen, setProjectsOpen] =
    useState(true);

  const [templatesOpen, setTemplatesOpen] =
    useState(false);

  const [appsOpen, setAppsOpen] =
    useState(false);

  const [contentOpen, setContentOpen] =
    useState(true);

  const [apiFolderOpen, setApiFolderOpen] =
    useState(true);

  const [obsFolderOpen, setObsFolderOpen] =
    useState(true);

  const [showCreatePage, setShowCreatePage] =
    useState(false);

  const [pageTitle, setPageTitle] =
    useState("");

  const createPage = () => {
    if (!pageTitle.trim()) {
      return;
    }

    const newPage = {
      id: Date.now(),
      title: pageTitle,
      content: "",
      projectId: 1
    };

    setPages((current: any[]) => [
      ...current,
      newPage
    ]);

    setSelectedPage(newPage);

    setPageTitle("");

    setShowCreatePage(false);
  };

  return (
    <>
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
        <div
          style={{
            padding: "20px"
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: "16px",
              fontWeight: 600,
              color: theme.text
            }}
          >
            {selectedProject}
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

          {/* WORKSPACE */}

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

          {/* PROJETOS */}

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
              {projects.map((project) => (
                <div
                  key={project.id}
                  style={{
                    paddingLeft: "16px",
                    marginTop: "8px",
                    color:
                      theme.textSecondary,
                    fontSize: "13px"
                  }}
                >
                  {project.name}
                </div>
              ))}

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

          {/* TEMPLATES */}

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

          {/* APPS */}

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

          {/* DIVIDER */}

          <div
            style={{
              marginTop: "24px",
              marginBottom: "24px",
              height: "1px",
              backgroundColor:
                theme.border
            }}
          />

          {/* CONTENT */}

          <div
            onClick={() =>
              setContentOpen(!contentOpen)
            }
            style={{
              marginBottom: "12px",
              color: theme.textSecondary,
              fontSize: "11px",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              cursor: "pointer"
            }}
          >
            {contentOpen ? "▼" : "▶"} Content
          </div>

          {contentOpen && (
            <>
              {/* APIs */}

              <div
                onClick={() =>
                  setApiFolderOpen(
                    !apiFolderOpen
                  )
                }
                style={{
                  cursor: "pointer",
                  color: theme.text,
                  fontSize: "14px"
                }}
              >
                {apiFolderOpen ? "▼" : "▶"} APIs
              </div>

              {apiFolderOpen && (
                <>
                  {pages.map(
                    (page: any, index: number) =>
                      index < 3 && (
                        <div
                          key={page.id}
                          onClick={() =>
                            setSelectedPage(
                              page
                            )
                          }
                          style={{
                            paddingLeft:
                              "18px",
                            paddingTop:
                              "6px",
                            paddingBottom:
                              "6px",
                            cursor:
                              "pointer",

                            borderRadius:
                              "6px",

                            backgroundColor:
                              selectedPage?.id ===
                              page.id
                                ? theme.surfaceSecondary
                                : "transparent",

                            color:
                              selectedPage?.id ===
                              page.id
                                ? theme.text
                                : theme.textSecondary
                          }}
                        >
                          📄 {page.title}
                        </div>
                      )
                  )}
                </>
              )}

              {/* OBSERVABILIDADE */}

              <div
                onClick={() =>
                  setObsFolderOpen(
                    !obsFolderOpen
                  )
                }
                style={{
                  marginTop: "12px",
                  cursor: "pointer",
                  color: theme.text,
                  fontSize: "14px"
                }}
              >
                {obsFolderOpen
                  ? "▼"
                  : "▶"}{" "}
                Observabilidade
              </div>

              {obsFolderOpen && (
                <>
                  <div
                    style={{
                      paddingLeft:
                        "18px",
                      paddingTop:
                        "6px",
                      paddingBottom:
                        "6px",
                      color:
                        theme.textSecondary
                    }}
                  >
                    📄 Logging
                  </div>

                  <div
                    style={{
                      paddingLeft:
                        "18px",
                      paddingTop:
                        "6px",
                      paddingBottom:
                        "6px",
                      color:
                        theme.textSecondary
                    }}
                  >
                    📄 Métricas
                  </div>
                </>
              )}

              <div
                onClick={() =>
                  setShowCreatePage(
                    true
                  )
                }
                style={{
                  marginTop: "18px",
                  color: theme.primary,
                  cursor: "pointer",
                  fontSize: "13px"
                }}
              >
                + Nova Página
              </div>

              <div
                style={{
                  marginTop: "8px",
                  color: theme.primary,
                  cursor: "pointer",
                  fontSize: "13px"
                }}
              >
                + Nova Pasta
              </div>
            </>
          )}
        </div>
      </aside>

      {/* MODAL NOVA PÁGINA */}

      {showCreatePage && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background:
              "rgba(0,0,0,.5)",
            display: "flex",
            justifyContent:
              "center",
            alignItems:
              "center",
            zIndex: 9999
          }}
        >
          <div
            style={{
              width: "420px",
              backgroundColor:
                theme.surface,
              border:
                `1px solid ${theme.border}`,
              borderRadius:
                "12px",
              padding: "24px"
            }}
          >
            <h2
              style={{
                marginTop: 0
              }}
            >
              Nova Página
            </h2>

            <input
              value={pageTitle}
              onChange={(e) =>
                setPageTitle(
                  e.target.value
                )
              }
              placeholder="Título da página"
              style={{
                width: "100%",
                boxSizing:
                  "border-box",
                padding: "10px",
                borderRadius:
                  "6px",
                border:
                  `1px solid ${theme.border}`,
                backgroundColor:
                  theme.surfaceSecondary,
                color:
                  theme.text
              }}
            />

            <div
              style={{
                marginTop: "20px",
                display: "flex",
                justifyContent:
                  "flex-end",
                gap: "10px"
              }}
            >
              <button
                onClick={() =>
                  setShowCreatePage(
                    false
                  )
                }
              >
                Cancelar
              </button>

              <button
                onClick={
                  createPage
                }
              >
                Criar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}