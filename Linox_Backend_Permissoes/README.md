# Linox — Backend de acessos (PoC)

Módulo independente de demonstração, **não substitua os arquivos React existentes**. API em Python/FastAPI, banco SQLite local e tokens JWT. Não é ainda um backend corporativo pronto para produção.

## Instalar no Windows / PowerShell

```powershell
cd C:\Projetos\Linox
# Extraia a pasta Linox_Backend_Permissoes aqui
cd .\Linox_Backend_Permissoes
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:LINOX_JWT_SECRET = "COLOQUE_AQUI_UMA_CHAVE_ALEATORIA_LONGA_E_SECRETA"
uvicorn app.main:app --reload --port 8000
```

Se a ativação da venv for bloqueada, use `.\.venv\Scripts\python.exe -m pip install -r requirements.txt` e `.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000`.

Navegue em `http://127.0.0.1:8000/docs` para testar. Na primeira inicialização, chame `POST /setup/first-admin` com email e senha (mínimo 10 caracteres). Depois, use `POST /auth/login` (formulário username = email, password = senha) e clique em **Authorize** na documentação para informar as credenciais.

## Cenário de avaliação

1. Administrador cria usuários em `POST /admin/users`.
2. Administrador cria espaço mediante número de chamado em `POST /admin/spaces`, atribuindo o `requester_id`.
3. Administrador registra associação em `POST /admin/spaces/{space_id}/members` com `level: "view"` ou `"edit"`, `ticket` e `manager_approved: true`. A aprovação é **informada manualmente para esta PoC**, sem integração a Helix/JSM.
4. `GET /spaces` retorna somente os espaços autorizados do usuário; administradores veem todos.
5. Editor cria pasta `POST /spaces/{id}/folders` e página `POST /spaces/{id}/pages`.
6. `GET /spaces/{id}/tree` exibe pastas e apenas páginas visíveis, incluindo filtro de restrições.
7. Solicitante do espaço (com associação aprovada) ou administrador usa `PUT /pages/{id}/restrictions` para restringir/liberar páginas. Os `user_ids` liberados também precisam ter acesso aprovado ao espaço.
8. Squad é entidade de equipe independente da árvore documental; associação à squad é só por admin, com chamado, e exige autorização ao espaço.

## Regras implementadas

- Segurança no backend, não somente na interface; sem associação aprovada o espaço nem aparece nem abre por URL.
- Visualizador apenas lê; editor cria/edita; administrador cria espaços e associa usuários.
- Solicitante pode controlar restrições do próprio espaço, **sem poder promover acessos ao espaço**.
- Páginas restritas não aparecem na árvore para não autorizados.
- Árvore: espaço > pastas (aninháveis) > páginas.

## Limitações a resolver antes de uso corporativo

- Não conectar a bases reais, nem usar credenciais corporativas nesta PoC.
- Implementar SSO/Microsoft Entra ID, PostgreSQL, auditoria imutável de mudanças, aprovação gerencial verificada, integração a chamados, revogação/suspensão, proteção contra brute force e rate limiting, CORS controlado e HTTPS.
- Os segredos precisam ficar em configuração protegida, sem versionamento; nunca use a chave ilustrativa em produção.
- As alterações do frontend atual ainda **não** estão conectadas a esta API: essa integração é etapa seguinte.
- A função de bootstrap cria somente o primeiro administrador e bloqueia novos bootstraps depois disso. Use esta PoC apenas em máquina local isolada.

## Testes

Execute `pytest -q` com as dependências instaladas.
