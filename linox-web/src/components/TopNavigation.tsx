import { useState } from "react";

export default function TopNavigation() {
  const [showProfileMenu, setShowProfileMenu] =
    useState(false);

  const [showCreateMenu, setShowCreateMenu] =
    useState(false);

  return (
    <>
      <header
        style={{
          height: "56px",
          backgroundColor: "#111827",
          borderBottom: "1px solid #334155",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 20px",
          flexShrink: 0,
          position: "relative"
        }}
      >
        {/* LOGO */}

        <div
          style={{
            minWidth: "160px"
          }}
        >
          <span
            style={{
              fontSize: "18px",
              fontWeight: 600,
              color: "#F8FAFC"
            }}
          >
            Lino
          </span>

          <span
            style={{
              fontSize: "18px",
              fontWeight: 600,
              color: "#4ADE80"
            }}
          >
            X
          </span>
        </div>

        {/* SEARCH */}

        <div
          style={{
            flex: 1,
            display: "flex",
            justifyContent: "center",
            padding: "0 20px"
          }}
        >
          <input
            placeholder="Buscar conhecimento..."
            style={{
              width: "100%",
              maxWidth: "600px",
              height: "36px",
              padding: "0 14px",
              borderRadius: "6px",
              border: "1px solid #334155",
              backgroundColor: "#1F2937",
              color: "#F8FAFC",
              outline: "none",
              fontSize: "14px"
            }}
          />
        </div>

        {/* AÇÕES */}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
            position: "relative"
          }}
        >
          {/* BOTÃO CRIAR */}

          <button
            onClick={() =>
              setShowCreateMenu(
                !showCreateMenu
              )
            }
            style={{
              backgroundColor: "#22C55E",
              color: "#FFFFFF",
              border: "none",
              borderRadius: "6px",
              height: "34px",
              padding: "0 14px",
              cursor: "pointer",
              fontSize: "13px",
              fontWeight: 600
            }}
          >
            + Criar
          </button>

          {showCreateMenu && (
            <div
              style={{
                position: "absolute",
                top: "46px",
                right: "120px",
                width: "220px",
                backgroundColor: "#111827",
                border: "1px solid #334155",
                borderRadius: "8px",
                overflow: "hidden",
                boxShadow:
                  "0 10px 30px rgba(0,0,0,.4)",
                zIndex: 9999
              }}
            >
              <MenuItem>
                📄 Page
              </MenuItem>

              <MenuItem>
                🎨 Whiteboard
              </MenuItem>

              <MenuItem>
                🗃️ Database
              </MenuItem>

              <MenuItem>
                📁 Folder
              </MenuItem>
            </div>
          )}

          {/* NOTIFICAÇÃO */}

          <span
            style={{
              cursor: "pointer"
            }}
          >
            🔔
          </span>

          {/* PERFIL */}

          <div
            onClick={() =>
              setShowProfileMenu(
                !showProfileMenu
              )
            }
            style={{
              cursor: "pointer",
              color: "#D1D5DB",
              fontSize: "14px",
              userSelect: "none"
            }}
          >
            Thiago ▼
          </div>

          {showProfileMenu && (
            <div
              style={{
                position: "absolute",
                top: "44px",
                right: 0,
                width: "220px",
                backgroundColor: "#111827",
                border: "1px solid #334155",
                borderRadius: "8px",
                overflow: "hidden",
                boxShadow:
                  "0 12px 30px rgba(0,0,0,.35)",
                zIndex: 9999
              }}
            >
              <div
                style={{
                  padding: "12px 16px",
                  cursor: "pointer",
                  color: "#F8FAFC"
                }}
              >
                ⚙️ Configurações
              </div>

              <div
                style={{
                  padding: "12px 16px",
                  cursor: "pointer",
                  color: "#EF4444"
                }}
              >
                🚪 Logout
              </div>
            </div>
          )}
        </div>
      </header>
    </>
  );
}

function MenuItem({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        padding: "12px 16px",
        cursor: "pointer",
        color: "#F8FAFC",
        borderBottom:
          "1px solid #1F2937"
      }}
    >
      {children}
    </div>
  );
}