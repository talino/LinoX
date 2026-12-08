# LinoX | Knowledge & Collaboration Platform

**Conhecimento organizado. Equipes conectadas. Inteligência aplicada.**

Plataforma web de gestão do conhecimento, concebida para centralizar documentação, estruturar conteúdos por espaços e facilitar a colaboração com controle de acesso e pesquisa contextual.

`React` · `TypeScript` · `Vite` · `Python` · `FastAPI` · `SQL` · `API REST`

**Autor:** [Thiago de Abreu Lino](https://github.com/talino) · **Status:** projeto em desenvolvimento / prova de conceito

<p align="center"><img src="docs/portfolio/LinoX_Visao_Geral_Real.png" alt="Portfólio LinoX com captura real do ambiente local" width="680"></p>

**[Ver apresentação profissional em PDF (7 páginas)](docs/portfolio/LinoX_Portfolio_Telas_Reais.pdf)**

> **Evidência visual:** apresentação baseada em duas capturas reais do ambiente local de 08/12/2026 (login e tela LinoX AI autenticada). Os demais módulos são explicados por diagramas e documentação, não por capturas de tela. O acesso ao ambiente de laboratório foi observado; a execução ponta a ponta de todos os módulos ainda não foi demonstrada. Benefícios de negócio são objetivos, não resultados medidos.

## Visão do produto

O LinoX foi idealizado para transformar documentação dispersa em conhecimento estruturado, pesquisável e acessível de acordo com as permissões de cada usuário. A proposta reúne organização de informações, governança de acesso, colaboração e evolução de recursos de inteligência artificial.


## Funcionalidades e maturidade

| Área | Escopo e usabilidade | Estado documentado |
| --- | --- | --- |
| Autenticação | Login, sessão e acesso aos espaços autorizados | Login local observado em 08/12/2026; SSO corporativo planejado |
| Espaços | Organização por área ou equipe; criação por administrador | Implementação descrita |
| Pastas e páginas | Hierarquia de conteúdos, criação e edição conforme autorização | Implementação descrita |
| Permissões | Controle de acesso aplicado pelo backend | Implementação descrita; homologação de segurança pendente |
| Versões | Consulta do histórico de versões de páginas | Implementação descrita; homologação pendente |
| Pesquisa | Consulta de conteúdos acessíveis ao usuário | Implementação descrita |
| LinoX AI | Pesquisa contextual autorizada | Tela autenticada observada; pesquisa contextual documentada; geração por LLM e RAG completo são evolução planejada |
| Templates, calendário, apps e administração | Navegação e rotas de API identificadas | Integração completa e testes pendentes |
| Favoritos | Acesso rápido a conteúdos | Estado local, sem persistência no servidor na versão documentada |
| Idiomas e temas | Interface PT/EN/ES e modos claro/escuro | Recursos da prévia local; integração final a confirmar |
| Anexos, comentários e colaboração avançada | Gestão de arquivos e interação entre usuários | Escopo de evolução; integração ponta a ponta a validar |


## Arquitetura técnica

A arquitetura documentada separa a interface web dos serviços de autenticação, autorização, conteúdo e pesquisa. O backend é responsável por validar permissões; a interface não é a fronteira de segurança.

```mermaid
flowchart TD
    U[Usuário] --> F[Frontend React / TypeScript / Vite]
    F --> A[API REST - Python / FastAPI]
    A --> P[Autenticação e autorização]
    A --> C[Espaços, pastas, páginas e versões]
    A --> B[Pesquisa contextual autorizada]
    P --> D[(Persistência relacional)]
    C --> D
    B --> D
    B -. Evolução planejada .-> IA[LLM / RAG]
```

| Camada | Tecnologias e responsabilidades |
| --- | --- |
| Frontend | React, TypeScript, Vite e integração HTTP |
| Backend | Python, FastAPI e APIs REST |
| Persistência | Banco relacional; SQLite na PoC inicial, PostgreSQL/Supabase no histórico de evolução, ambiente local de laboratório com SQLite; configuração de produção a confirmar |
| Segurança | Autenticação, sessão e autorização no servidor; revisão de produção pendente |
| IA | Pesquisa contextual na versão documentada; integração generativa planejada |


## Jornada de utilização

1. **Entrar:** autenticar-se na aplicação.
2. **Navegar:** localizar um espaço permitido e explorar sua hierarquia de pastas e páginas.
3. **Documentar:** criar ou editar conteúdo quando a autorização permitir.
4. **Consultar:** pesquisar informações e consultar versões disponíveis.
5. **Colaborar:** evoluir os recursos de interação e gestão de conteúdos conforme o roadmap.

## Execução em desenvolvimento

O guia de integração anterior descreve dois modos: `demo` (dados fictícios) e `connected` (API). A estrutura registrada inclui `linox-web` para o frontend e `Linox_Backend_Permissoes` para o backend. Confirme os diretórios e pré-requisitos no checkout atual antes de executar.

Em 08/12/2026, o frontend Vite e a API FastAPI foram iniciados em laboratório local, com banco SQLite separado. A interface autenticada foi aberta. O frontend usa Vite (`npm run dev`) e a API utiliza FastAPI. Configure as variáveis de ambiente localmente segundo a documentação técnica da versão utilizada. Não publique arquivos `.env`, tokens, credenciais, dados de clientes ou documentos internos.

## Qualidade, segurança e roadmap

- [ ] Validar os fluxos de login, logout, revogação e acesso não autorizado.
- [ ] Homologar criação, edição, versões, busca e gestão de anexos.
- [ ] Revisar configuração de sessões, CORS, CSRF, upload e políticas de segurança.
- [ ] Consolidar os módulos demonstrativos e as integrações pendentes.
- [ ] Evoluir o LinoX AI com recuperação de informações e geração de respostas com fontes, respeitando as permissões.
- [ ] Automatizar testes e integração contínua; validar responsividade e acessibilidade.

## Competências de engenharia exploradas

Arquitetura frontend/backend · integração de APIs · modelagem relacional · autenticação e autorização · governança de conteúdo · experiência do usuário · evolução incremental · inteligência artificial aplicada à recuperação de informações.

## Autor

**Thiago de Abreu Lino** — Engenharia de Software.

[Perfil no GitHub](https://github.com/talino)

---

*Portfólio técnico em evolução. A apresentação não comprova implantação empresarial, certificação de segurança, escalabilidade ou ganhos de produtividade.*
