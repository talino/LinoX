LINOX - INTEGRACAO DA INTERFACE REACT COM FASTAPI (PoC)

ANTES: FACA BACKUP DO SEU PROJETO. ESSE ZIP SUBSTITUI ARQUIVOS EXISTENTES.
NAO COPIE O ZIP INTEIRO PARA DENTRO DE src: RESPEITE AS PASTAS.

1) Pare os servidores (Ctrl+C nos dois terminais).
2) Extraia este ZIP em C:\Projetos\Linox, mantendo a estrutura das pastas.
   O arquivo main.py deve ficar em Linox_Backend_Permissoes\app\main.py
   App.tsx, App.css, index.css em linox-web\src\
   linox.ts em linox-web\src\api\linox.ts
   vite.config.ts em linox-web\vite.config.ts
3) Para iniciar o backend no PowerShell:
   cd C:\Projetos\Linox\Linox_Backend_Permissoes
   $env:LINOX_JWT_SECRET = "COLE_A_MESMA_CHAVE_SECRETA_QUE_USOU_ANTERIORMENTE"
   & "C:\Projetos\Linox\.venv\Scripts\python.exe" -m uvicorn app.main:app --reload --port 8000
   IMPORTANTE: Se voce trocar a chave, logins/tokens anteriores deixam de funcionar.
   Se voce nao guardou a chave anterior, gere uma nova para a PoC (usuarios e espacos no DB nao se apagam):
   $env:LINOX_JWT_SECRET = ([guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N"))
4) Em OUTRO terminal:
   cd C:\Projetos\Linox\linox-web
   npm run dev
5) Abra o endereco mostrado pelo Vite (normalmente http://localhost:5173).
   Entre com usuario e senha de teste cadastrados no backend.

OBSERVACOES:
- Autenticacao da PoC via password flow; nao e SSO corporativo.
- O frontend chama a API via proxy do Vite: /api -> localhost:8000.
- Tokens ficam somente na memoria (recarregar a pagina requer login novo).
- Espacos e paginas vem do banco de dados via API, NAO do localStorage.
- A tela de Linox AI continua apenas informativa.
- O backend permite criar pastas e paginas apenas a quem tem edit/admin.
- O cadastro de permissao por chamado permanece no Swagger nesta fase.
- Para producao sera necessario SSO/OIDC, CORS/origem, protecao CSRF quando aplicavel,
  auditoria, gestao real de aprovacao de tickets e sessao, testes de seguranca e HTTPS.
- Nunca salve .venv, .env, chaves, tokens, senhas nem bancos de dados no GitHub.
