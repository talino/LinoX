# LinoX | Knowledge & Collaboration Platform

**Conhecimento organizado. Equipes conectadas. Inteligência aplicada.**

Plataforma web de gestão do conhecimento, concebida para centralizar documentação, estruturar conteúdos por espaços e facilitar a colaboração com controle de acesso e pesquisa contextual.

`React` · `TypeScript` · `Vite` · `Python` · `FastAPI` · `SQL` · `API REST`

**Autor:** [Thiago de Abreu Lino](https://github.com/talino) · **Status:** projeto em desenvolvimento / prova de conceito

<p align="center"><img src="docs/portfolio/01-apresentacao.png" alt="Apresentação conceitual da plataforma LinoX" width="680"></p>

> **Nota sobre as imagens:** as quatro artes desta página são mockups conceituais gerados com IA, com dados fictícios. Não são capturas da aplicação em execução. Elas representam a visão do produto, inclusive recursos planejados. Benefícios como produtividade e redução de retrabalho são objetivos, não resultados medidos. O estado técnico abaixo se baseia no guia de integração de 13/11/2026, não em uma nova auditoria do repositório ou do ambiente publicado.

## Visão do produto

O LinoX foi idealizado para transformar documentação dispersa em conhecimento estruturado, pesquisável e acessível de acordo com as permissões de cada usuário. A proposta reúne organização de informações, governança de acesso, colaboração e evolução de recursos de inteligência artificial.

<p align="center"><img src="docs/portfolio/02-proposta.png" alt="Visão conceitual dos desafios e da proposta do LinoX" width="680"></p>

## Funcionalidades e maturidade

| Área | Escopo e usabilidade | Estado documentado |
| --- | --- | --- |
| Autenticação | Login, sessão e acesso aos espaços autorizados | Implementação descrita no modo conectado |
| Espaços | Organização por área ou equipe; criação por administrador | Implementação descrita |
| Pastas e páginas | Hierarquia de conteúdos, criação e edição conforme autorização | Implementação descrita |
| Permissões | Controle de acesso aplicado pelo backend | Implementação descrita; homologação de segurança pendente |
| Versões | Consulta do histórico de versões de páginas | Implementação descrita; homologação pendente |
| Pesquisa | Consulta de conteúdos acessíveis ao usuário | Implementação descrita |
| LinoX AI | Pesquisa contextual autorizada | Implementação descrita; geração por LLM e RAG completo são evolução planejada |
| Templates, calendário, apps e administração | Navegação e visão de produto | Integração completa pendente |
| Favoritos | Acesso rápido a conteúdos | Estado local, sem persistência no servidor na versão documentada |
| Idiomas e temas | Interface PT/EN/ES e modos claro/escuro | Recursos da prévia local; integração final a confirmar |
| Anexos, comentários e colaboração avançada | Gestão de arquivos e interação entre usuários | Escopo de evolução; integração ponta a ponta a validar |

<p align="center"><img src="docs/portfolio/03-funcionalidades.png" alt="Mockup conceitual das funcionalidades atuais e planejadas" width="680"></p>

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
| Persistência | Banco relacional; SQLite na PoC inicial, PostgreSQL/Supabase no histórico de evolução, configuração atual a confirmar |
| Segurança | Autenticação, sessão e autorização no servidor; revisão de produção pendente |
| IA | Pesquisa contextual na versão documentada; integração generativa planejada |

<p align="center"><img src="docs/portfolio/04-arquitetura.png" alt="Arquitetura conceitual e benefícios esperados do LinoX" width="680"></p>

## Jornada de utilização

1. **Entrar:** autenticar-se na aplicação.
2. **Navegar:** localizar um espaço permitido e explorar sua hierarquia de pastas e páginas.
3. **Documentar:** criar ou editar conteúdo quando a autorização permitir.
4. **Consultar:** pesquisar informações e consultar versões disponíveis.
5. **Colaborar:** evoluir os recursos de interação e gestão de conteúdos conforme o roadmap.

## Execução em desenvolvimento

O guia de integração anterior descreve dois modos: `demo` (dados fictícios) e `connected` (API). A estrutura registrada inclui `linox-web` para o frontend e `Linox_Backend_Permissoes` para o backend. Confirme os diretórios e pré-requisitos no checkout atual antes de executar.

O frontend usa Vite (`npm run dev`) e a API utiliza FastAPI. Configure as variáveis de ambiente localmente segundo a documentação técnica da versão utilizada. Não publique arquivos `.env`, tokens, credenciais, dados de clientes ou documentos internos.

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
