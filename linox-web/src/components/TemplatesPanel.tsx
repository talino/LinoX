import { useCallback, useEffect, useMemo, useState } from 'react';
import { linoxApi, type LinoxCustomTemplate, type LinoxCustomTemplateInput } from '../api/linox';
import VisualEditor from './VisualEditor';
import { RICH_PREFIX, sanitizeRichHtml } from './RichHtml';
import './TemplatesPanel.css';

type Lang = 'pt-BR' | 'en-US';
type TemplateCategory = 'Reuniões' | 'Projetos' | 'Tecnologia' | 'Operações' | 'Pessoas';
export type LinoxTemplate = { id: string; title: string; category: TemplateCategory; icon: string; description: string; html: string };
type Folder = { id: number; name: string; parentId: number | null };
type Props = { lang: Lang; token: string; isAdmin: boolean; spaceName: string; folders: Folder[]; canEdit: boolean; onUse: (template: LinoxTemplate, folderId: number) => void };

// Modelos originais LinoX inspirados no padrão de bibliotecas de documentação corporativa.
// Nunca salvamos uma página até a pessoa revisar o conteúdo no editor e clicar em Salvar.
const TEMPLATES: LinoxTemplate[] = [
  {
    id: 'ata', title: 'Ata de reunião', category: 'Reuniões', icon: '📝', description: 'Registre participantes, pauta, decisões e responsáveis.',
    html: '<h1>Ata de reunião</h1><p><strong>Data:</strong> [DD/MM/AAAA] | <strong>Horário:</strong> [HH:MM]</p><p><strong>Facilitador:</strong> [Nome] | <strong>Participantes:</strong> [Nomes]</p><h2>Objetivo</h2><p>[Por que a reunião aconteceu?]</p><h2>Pauta</h2><ul><li>[Tema 1]</li><li>[Tema 2]</li></ul><h2>Principais discussões</h2><p>[Resumo objetivo dos pontos tratados]</p><h2>Decisões tomadas</h2><ul><li>[Decisão e justificativa]</li></ul><h2>Próximas ações</h2><table><tbody><tr><th>Ação</th><th>Responsável</th><th>Prazo</th><th>Status</th></tr><tr><td>[Ação]</td><td>[Nome]</td><td>[Data]</td><td>Pendente</td></tr></tbody></table><h2>Próxima reunião</h2><p>[Data ou a definir]</p>'
  },
  {
    id: 'projeto', title: 'Plano de projeto', category: 'Projetos', icon: '📋', description: 'Defina escopo, entregas, cronograma e riscos.',
    html: '<h1>Plano de projeto</h1><p><strong>Projeto:</strong> [Nome] | <strong>Responsável:</strong> [Nome]</p><h2>Contexto e objetivo</h2><p>[Problema que será resolvido e resultado esperado]</p><h2>Escopo</h2><h3>Incluído</h3><ul><li>[Entrega]</li></ul><h3>Não incluído</h3><ul><li>[Exclusão]</li></ul><h2>Marcos e entregas</h2><table><tbody><tr><th>Entrega</th><th>Responsável</th><th>Prazo</th><th>Status</th></tr><tr><td>[Marco]</td><td>[Nome]</td><td>[Data]</td><td>Planejado</td></tr></tbody></table><h2>Riscos e dependências</h2><ul><li>[Risco] — mitigação: [Ação]</li></ul><h2>Critérios de sucesso</h2><ul><li>[Indicador mensurável]</li></ul>'
  },
  {
    id: 'tecnica', title: 'Documentação técnica', category: 'Tecnologia', icon: '💻', description: 'Documente componentes, arquitetura, integrações e suporte.',
    html: '<h1>Documentação técnica</h1><p><strong>Sistema:</strong> [Nome] | <strong>Versão:</strong> [X.Y] | <strong>Responsável:</strong> [Equipe]</p><h2>Visão geral</h2><p>[O que o sistema faz e para quem]</p><h2>Arquitetura</h2><p>[Componentes principais e fluxo de dados]</p><h2>Pré-requisitos</h2><ul><li>[Requisito]</li></ul><h2>Instalação e configuração</h2><ol><li>[Etapa 1]</li><li>[Etapa 2]</li></ol><h2>Integrações e APIs</h2><table><tbody><tr><th>Serviço</th><th>Finalidade</th><th>Responsável</th></tr><tr><td>[Serviço]</td><td>[Uso]</td><td>[Time]</td></tr></tbody></table><h2>Segurança e permissões</h2><p>[Autenticação, autorização e dados sensíveis — nunca cole segredos]</p><h2>Monitoramento e recuperação</h2><p>[Logs, alertas e procedimento de rollback]</p><h2>Referências</h2><ul><li>[Documentação relacionada]</li></ul>'
  },
  {
    id: 'procedimento', title: 'Procedimento operacional', category: 'Operações', icon: '⚙️', description: 'Crie instruções passo a passo para atividades recorrentes.',
    html: '<h1>Procedimento operacional</h1><p><strong>Processo:</strong> [Nome] | <strong>Área:</strong> [Equipe] | <strong>Revisão:</strong> [Data]</p><h2>Objetivo</h2><p>[Resultado do procedimento]</p><h2>Quando utilizar</h2><p>[Gatilho ou cenário]</p><h2>Pré-requisitos</h2><ul><li>[Acesso ou recurso necessário]</li></ul><h2>Passo a passo</h2><ol><li>[Ação detalhada]</li><li>[Validação esperada]</li><li>[Próxima ação]</li></ol><h2>Como validar</h2><p>[Resultado correto e evidências]</p><h2>Tratamento de falhas</h2><p>[O que fazer e quem acionar]</p><h2>Responsáveis e revisão</h2><p>[Proprietário do processo e periodicidade de revisão]</p>'
  },
  {
    id: 'decisao', title: 'Registro de decisão (ADR)', category: 'Tecnologia', icon: '🧭', description: 'Guarde contexto, opções avaliadas e decisões de arquitetura.',
    html: '<h1>Registro de decisão de arquitetura</h1><p><strong>ID:</strong> ADR-[000] | <strong>Status:</strong> Proposto | <strong>Data:</strong> [DD/MM/AAAA]</p><h2>Contexto</h2><p>[Situação e restrições]</p><h2>Decisão</h2><p>[Opção escolhida]</p><h2>Alternativas consideradas</h2><ul><li>[Alternativa A — prós e contras]</li><li>[Alternativa B — prós e contras]</li></ul><h2>Consequências</h2><h3>Positivas</h3><ul><li>[Benefício]</li></ul><h3>Negativas / trade-offs</h3><ul><li>[Custo ou risco]</li></ul><h2>Responsáveis e aprovação</h2><p>[Nomes / equipe]</p><h2>Referências</h2><p>[Links e evidências]</p>'
  },
  {
    id: 'incidente', title: 'Relatório de incidente', category: 'Operações', icon: '🚨', description: 'Organize impacto, linha do tempo, causa e ações preventivas.',
    html: '<h1>Relatório de incidente</h1><p><strong>Incidente:</strong> [ID] | <strong>Severidade:</strong> [Nível] | <strong>Status:</strong> [Aberto/Resolvido]</p><h2>Resumo e impacto</h2><p>[Serviços e usuários afetados]</p><h2>Linha do tempo</h2><table><tbody><tr><th>Horário</th><th>Evento</th><th>Responsável</th></tr><tr><td>[HH:MM]</td><td>[Ocorrência]</td><td>[Nome]</td></tr></tbody></table><h2>Detecção e resposta</h2><p>[Como o problema foi percebido e tratado]</p><h2>Causa raiz</h2><p>[Análise baseada em evidências; não atribuir culpa]</p><h2>Resolução</h2><p>[Mudanças realizadas e validação]</p><h2>Ações corretivas e preventivas</h2><table><tbody><tr><th>Ação</th><th>Dono</th><th>Prazo</th></tr><tr><td>[Ação]</td><td>[Equipe]</td><td>[Data]</td></tr></tbody></table><h2>Aprendizados</h2><p>[O que melhorar]</p>'
  },
  {
    id: 'requisitos', title: 'Requisitos de funcionalidade', category: 'Projetos', icon: '🎯', description: 'Detalhe objetivos, histórias, critérios de aceite e dependências.',
    html: '<h1>Requisitos da funcionalidade</h1><p><strong>Funcionalidade:</strong> [Nome] | <strong>Responsável:</strong> [Nome]</p><h2>Problema / oportunidade</h2><p>[Qual necessidade será atendida?]</p><h2>Descrição da solução</h2><p>[Comportamento esperado]</p><h2>História de usuário</h2><blockquote><p>Como [perfil], quero [ação], para [benefício].</p></blockquote><h2>Critérios de aceite</h2><ul><li>[ ] [Critério verificável 1]</li><li>[ ] [Critério verificável 2]</li></ul><h2>Regras de negócio</h2><ul><li>[Regra]</li></ul><h2>Requisitos não funcionais</h2><p>[Segurança, desempenho, acessibilidade, observabilidade]</p><h2>Dependências e riscos</h2><p>[Integrações e restrições]</p>'
  },
  {
    id: 'retro', title: 'Retrospectiva de equipe', category: 'Reuniões', icon: '🔄', description: 'Reflita sobre resultados, desafios e melhorias do ciclo.',
    html: '<h1>Retrospectiva de equipe</h1><p><strong>Período:</strong> [Datas] | <strong>Facilitador:</strong> [Nome]</p><h2>O que funcionou bem</h2><ul><li>[Resultado positivo]</li></ul><h2>O que pode melhorar</h2><ul><li>[Obstáculo observado]</li></ul><h2>Ideias e experimentos</h2><ul><li>[Proposta]</li></ul><h2>Ações acordadas</h2><table><tbody><tr><th>Ação</th><th>Responsável</th><th>Prazo</th></tr><tr><td>[Melhoria]</td><td>[Nome]</td><td>[Data]</td></tr></tbody></table><h2>Acompanhamento</h2><p>[Como medir e revisar os resultados]</p>'
  },
  {
    id: 'onboarding', title: 'Onboarding de colaborador', category: 'Pessoas', icon: '👋', description: 'Organize as primeiras semanas e acessos de novos integrantes.',
    html: '<h1>Onboarding de colaborador</h1><p><strong>Colaborador:</strong> [Nome] | <strong>Equipe:</strong> [Time] | <strong>Início:</strong> [Data]</p><h2>Boas-vindas e contatos</h2><p>[Gestor, mentor e canais de ajuda]</p><h2>Primeiro dia</h2><ul><li>[ ] [Apresentações e orientações]</li><li>[ ] [Solicitação de acessos]</li></ul><h2>Primeira semana</h2><ul><li>[ ] [Conhecer ferramentas e processos]</li><li>[ ] [Primeira atividade acompanhada]</li></ul><h2>Primeiro mês</h2><ul><li>[ ] [Metas iniciais]</li><li>[ ] [Reunião de acompanhamento]</li></ul><h2>Materiais de referência</h2><ul><li>[Link para documentos internos]</li></ul><h2>Feedback</h2><p>[Dúvidas, pontos de atenção e próximos passos]</p>'
  },
  {
    id: 'base', title: 'Artigo de conhecimento', category: 'Operações', icon: '📚', description: 'Responda dúvidas frequentes com instruções e soluções.',
    html: '<h1>Artigo de conhecimento</h1><p><strong>Assunto:</strong> [Tema] | <strong>Última revisão:</strong> [Data]</p><h2>Resumo</h2><p>[Resposta curta para o problema]</p><h2>Aplica-se a</h2><p>[Sistemas, equipes ou versões]</p><h2>Sintomas ou pergunta</h2><p>[O que o usuário percebe ou precisa saber]</p><h2>Solução</h2><ol><li>[Etapa 1]</li><li>[Etapa 2]</li></ol><h2>Verificação</h2><p>[Como confirmar a solução]</p><h2>Se não funcionar</h2><p>[Equipe de suporte e informações para abertura de chamado]</p><h2>Referências</h2><p>[Links relevantes]</p>'
  },
  {
    id: 'runbook', title: 'Runbook de operação', category: 'Tecnologia', icon: '🛠️', description: 'Padronize execução, verificações e recuperação de serviços.',
    html: '<h1>Runbook operacional</h1><p><strong>Serviço:</strong> [Nome] | <strong>Ambiente:</strong> [Homologação/Produção] | <strong>Owner:</strong> [Equipe]</p><h2>Objetivo e escopo</h2><p>[O que este runbook cobre]</p><h2>Pré-requisitos e autorizações</h2><ul><li>[Acessos aprovados]</li></ul><h2>Checklist pré-execução</h2><ul><li>[ ] [Janela e comunicação aprovadas]</li><li>[ ] [Backup ou rollback preparado]</li></ul><h2>Execução</h2><ol><li>[Comando ou atividade validada]</li><li>[Verificar resultado]</li></ol><h2>Rollback</h2><p>[Como voltar ao estado anterior]</p><h2>Pós-execução</h2><ul><li>[ ] [Serviço saudável]</li><li>[ ] [Evidências registradas]</li></ul><h2>Escalonamento</h2><p>[Quem acionar em caso de falha]</p>'
  },
  {
    id: 'riscos', title: 'Registro de riscos', category: 'Projetos', icon: '⚠️', description: 'Acompanhe probabilidade, impacto e mitigação dos riscos.',
    html: '<h1>Registro de riscos</h1><p><strong>Projeto/Processo:</strong> [Nome] | <strong>Atualização:</strong> [Data]</p><h2>Matriz de riscos</h2><table><tbody><tr><th>Risco</th><th>Probabilidade</th><th>Impacto</th><th>Mitigação</th><th>Responsável</th></tr><tr><td>[Descrição]</td><td>Média</td><td>Alto</td><td>[Plano]</td><td>[Nome]</td></tr></tbody></table><h2>Riscos críticos</h2><p>[Itens que exigem atenção imediata]</p><h2>Plano de contingência</h2><p>[Ações caso o risco se materialize]</p><h2>Próxima revisão</h2><p>[Data]</p>'
  },
];

const categories: Array<TemplateCategory | 'Todos'> = ['Todos', 'Reuniões', 'Projetos', 'Tecnologia', 'Operações', 'Pessoas'];
const blank: LinoxCustomTemplateInput = {title:'',category:'Projetos',icon:'📄',description:'',html:'<h1>Novo template</h1><h2>Objetivo</h2><p>[Preencha aqui]</p>',published:false};
type TemplateDisplay = LinoxTemplate & {custom?:boolean;published?:boolean;updated_at?:string;};
export default function TemplatesPanel({lang, token, isAdmin, spaceName, folders, canEdit, onUse}: Props) {
  const en = lang === 'en-US';
  const [query,setQuery] = useState('');
  const [category,setCategory] = useState<TemplateCategory | 'Todos'>('Todos');
  const [selected,setSelected] = useState<TemplateDisplay|null>(null);
  const [folderId,setFolderId] = useState<number|''>('');
  const [custom,setCustom] = useState<LinoxCustomTemplate[]>([]);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [manage,setManage] = useState(false);
  const [editingId,setEditingId] = useState<number|null>(null);
  const [form,setForm] = useState<LinoxCustomTemplateInput>({...blank});
  const [saving,setSaving] = useState(false);
  const [reviewNote,setReviewNote] = useState('');
  const [reviewingId,setReviewingId] = useState<number|null>(null);
  const load = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    try { setCustom(await linoxApi.customTemplates(token));setError(''); }
    catch(e) {setError(e instanceof Error ? e.message : 'Erro ao carregar templates.');}
    finally {setBusy(false);}
  }, [token]);
  useEffect(()=>{void load();},[load]);
  const shown = useMemo(() => {
    const combined:TemplateDisplay[] = [...TEMPLATES,...custom.map(t=>({...t,id:`custom-${t.id}`}))];
    return combined.filter(item =>
      (category === 'Todos' || item.category === category) &&
      `${item.title} ${item.description} ${item.category}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR').trim())
    );
  },[custom,category,query]);
  const currentFolder = folders.some(f=>f.id===folderId) ? folderId : '';
  function selectTemplate(template:TemplateDisplay) {setSelected(template);setFolderId(folders[0]?.id??'');}
  function useTemplate(){if(!selected||!canEdit||currentFolder==='')return;onUse({...selected,html:sanitizeRichHtml(selected.html)},currentFolder);setSelected(null);}
  function newTemplate(){setEditingId(null);setForm({...blank});setManage(true);setError('');}
  function editTemplate(t:LinoxCustomTemplate){
    setEditingId(t.id);setForm({title:t.title,category:t.category,icon:t.icon,description:t.description,html:t.html,published:t.published});
    setManage(true);setError('');
  }
  async function saveTemplate(){
    if(!token||!isAdmin||!form.title.trim()||!form.html.trim())return;
    setSaving(true);setError('');
    try{
      const data={...form,published:false,title:form.title.trim(),description:form.description.trim(),html:sanitizeRichHtml(form.html)};
      if(editingId===null)await linoxApi.createCustomTemplate(token,data);
      else await linoxApi.updateCustomTemplate(token,editingId,data);
      setManage(false);await load();
    }catch(e){setError(e instanceof Error?e.message:'Falha ao salvar template.');}
    finally{setSaving(false);}
  }
  async function removeTemplate(t:LinoxCustomTemplate){
    if(!isAdmin||!token||!window.confirm(`Excluir permanentemente o template "${t.title}"?`))return;
    try{await linoxApi.deleteCustomTemplate(token,t.id);await load();}
    catch(e){setError(e instanceof Error?e.message:'Erro ao excluir template.');}
  }
  async function sendForApproval(t:LinoxCustomTemplate){
    if(!token||!isAdmin)return;
    try{await linoxApi.submitCustomTemplate(token,t.id);await load();}
    catch(e){setError(e instanceof Error?e.message:'Não foi possível enviar para aprovação.');}
  }
  async function reviewTemplate(t:LinoxCustomTemplate,approve:boolean){
    if(!token||!isAdmin)return;
    if(!approve&&!reviewNote.trim()){setError('Informe o motivo da devolução.');return;}
    setSaving(true);
    try{
      if(approve)await linoxApi.approveCustomTemplate(token,t.id,reviewNote);
      else await linoxApi.rejectCustomTemplate(token,t.id,reviewNote);
      setReviewingId(null);setReviewNote('');setError('');await load();
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível revisar o template.');}
    finally{setSaving(false);}
  }
  return <section className="lx-templates-view">
    <div className="lx-breadcrumb">LinoX › Templates</div>
    <header className="lx-templates-header"><div><div className="lx-templates-kicker">LINOX • KNOWLEDGE LIBRARY</div><h1>{en?'Page templates':'Biblioteca de Templates'}</h1><p>{en?'Select a template and customize it in the editor.':'Escolha um modelo e personalize no editor visual.'}</p></div><div className="lx-templates-header-actions"><div className="lx-templates-counter">{shown.length} {en?'templates':'modelos'}</div>{isAdmin&&<button className="lx-primary-button" type="button" onClick={newTemplate}>+ {en?'New template':'Criar template'}</button>}</div></header>
    {error&&<p className="lx-template-error" role="alert">{error}</p>}
    <div className="lx-templates-toolbar"><label className="lx-templates-search"><span aria-hidden="true">⌕</span><input aria-label="Buscar templates" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nome ou finalidade..." /></label><div className="lx-templates-tabs">{categories.map(item=><button type="button" key={item} className={category===item?'selected':''} onClick={()=>setCategory(item)}>{item}</button>)}</div></div>
    {busy?<div className="lx-templates-empty">Carregando modelos...</div>:shown.length===0?<div className="lx-templates-empty">Nenhum modelo encontrado.</div>:<div className="lx-templates-grid">{shown.map(item=>{
      const own = item.custom?custom.find(c=>`custom-${c.id}`===item.id):null;
      return <div className="lx-template-card lx-template-card-wrap" key={item.id}><button className="lx-template-card-main" type="button" onClick={()=>selectTemplate(item)}><span className="lx-template-emoji">{item.icon}</span><span className="lx-template-category">{item.category}{item.custom?' • Personalizado':''}</span><strong>{item.title}</strong><span className="lx-template-description">{item.description}</span><span className="lx-template-card-action">Visualizar modelo <span>→</span></span></button>{own&&isAdmin&&<div className="lx-template-admin-tools"><span className={own.published?'lx-template-published':'lx-template-draft'}>{own.approval_status==='approved'?'Publicado':own.approval_status==='pending'?'Aguardando revisão':own.approval_status==='rejected'?'Devolvido':'Rascunho'}</span>{own.approval_status!=='pending'&&<button type="button" onClick={()=>editTemplate(own)}>Editar</button>}{(own.approval_status==='draft'||own.approval_status==='rejected')&&<button type="button" onClick={()=>void sendForApproval(own)}>Enviar para aprovação</button>}{own.approval_status==='pending'&&<button type="button" onClick={()=>{setReviewNote('');setReviewingId(own.id);}}>Revisar</button>}{own.review_note&&<small className="lx-template-review-note" title={own.review_note}>Nota: {own.review_note}</small>}<button type="button" className="lx-template-danger" onClick={()=>void removeTemplate(own)}>Excluir</button></div>}</div>;
    })}</div>}
    <p className="lx-templates-footnote">Apenas templates publicados ficam visíveis para colaboradores. Páginas só são criadas após clicar em Salvar no editor.</p>
    {selected&&<div className="lx-template-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}} role="presentation"><section className="lx-template-modal" role="dialog" aria-modal="true" aria-label={selected.title}><div className="lx-template-modal-head"><div className="lx-template-modal-title"><span>{selected.icon}</span><div><small>{selected.category}</small><h2>{selected.title}</h2></div></div><button type="button" className="lx-template-close" aria-label="Fechar" onClick={()=>setSelected(null)}>×</button></div><p className="lx-template-modal-desc">{selected.description}</p><div className="lx-template-preview" dangerouslySetInnerHTML={{__html:sanitizeRichHtml(selected.html)}}/><div className="lx-template-modal-bottom"><label>Pasta de destino<select value={currentFolder} onChange={e=>setFolderId(Number(e.target.value))} disabled={!canEdit||folders.length===0}>{folders.length===0&&<option value="">Nenhuma pasta disponível</option>}{folders.map(folder=><option key={folder.id} value={folder.id}>{folder.parentId===null?'📁 ':'↳ '}{folder.name}</option>)}</select></label><p className="lx-template-space-hint">Espaço selecionado: <strong>{spaceName||'—'}</strong></p>{!canEdit&&<p className="lx-template-permission">É necessário acesso de edição para usar este modelo.</p>}<div className="lx-template-buttons"><button type="button" className="lx-secondary-button" onClick={()=>setSelected(null)}>Cancelar</button><button type="button" className="lx-primary-button" disabled={!canEdit||currentFolder===''} onClick={useTemplate}>Usar este template</button></div></div></section></div>}
    {reviewingId!==null&&isAdmin&&<div className="lx-template-backdrop" role="presentation"><section className="lx-template-modal lx-template-review-dialog" role="dialog" aria-modal="true" aria-label="Revisar template"><div className="lx-template-modal-head"><h2>Revisar template</h2><button className="lx-template-close" onClick={()=>setReviewingId(null)} type="button" aria-label="Fechar">×</button></div><div className="lx-template-review-content"><p>Revise o conteúdo usando “Visualizar modelo” antes de aprovar. A aprovação deverá ser realizada por um administrador diferente do autor e de quem enviou o modelo.</p><label>Comentário da revisão<textarea value={reviewNote} onChange={e=>setReviewNote(e.target.value)} maxLength={1000} placeholder="Obrigatório para devolver o modelo; opcional para aprovar"/></label><div className="lx-template-buttons"><button type="button" className="lx-secondary-button" onClick={()=>setReviewingId(null)}>Cancelar</button><button type="button" className="lx-secondary-button" disabled={saving||!reviewNote.trim()} onClick={()=>{const t=custom.find(v=>v.id===reviewingId);if(t)void reviewTemplate(t,false);}}>Devolver</button><button type="button" className="lx-primary-button" disabled={saving} onClick={()=>{const t=custom.find(v=>v.id===reviewingId);if(t)void reviewTemplate(t,true);}}>Aprovar e publicar</button></div></div></section></div>}
    {manage&&isAdmin&&<div className="lx-template-backdrop" role="presentation"><section className="lx-template-modal lx-template-edit-modal" role="dialog" aria-modal="true" aria-label="Editar template"><div className="lx-template-modal-head"><div><small className="lx-templates-kicker">GESTÃO DE TEMPLATES</small><h2>{editingId===null?'Novo template personalizado':'Editar template'}</h2></div><button type="button" className="lx-template-close" onClick={()=>setManage(false)} aria-label="Fechar">×</button></div><div className="lx-template-admin-form"><div className="lx-template-form-row"><label>Título<input value={form.title} maxLength={160} onChange={e=>setForm(v=>({...v,title:e.target.value}))} placeholder="Ex.: Checklist de implantação"/></label><label>Ícone<input value={form.icon} maxLength={20} onChange={e=>setForm(v=>({...v,icon:e.target.value}))}/></label></div><label>Categoria<select value={form.category} onChange={e=>setForm(v=>({...v,category:e.target.value as TemplateCategory}))}>{categories.filter(c=>c!=='Todos').map(c=><option key={c} value={c}>{c}</option>)}</select></label><label>Descrição<input value={form.description} maxLength={400} onChange={e=>setForm(v=>({...v,description:e.target.value}))} placeholder="Para que serve este modelo?"/></label><div className="lx-template-content-label">Estrutura do template — editor visual</div><div className="lx-template-editor-wrap"><VisualEditor lang={lang} value={RICH_PREFIX+form.html} onChange={next=>setForm(v=>({...v,html:next.startsWith(RICH_PREFIX)?next.slice(RICH_PREFIX.length):next}))}/></div><p className="lx-template-help">O modelo será salvo como rascunho. Use “Enviar para aprovação” e peça a outro administrador para revisar antes da publicação. Alterações em modelos publicados retiram temporariamente o modelo do catálogo público.</p></div><div className="lx-template-modal-bottom"><div className="lx-template-buttons"><button className="lx-secondary-button" onClick={()=>setManage(false)} type="button">Cancelar</button><button className="lx-primary-button" type="button" onClick={()=>void saveTemplate()} disabled={saving||!form.title.trim()||!form.html.trim()}>{saving?'Salvando...':'Salvar template'}</button></div></div></section></div>}
  </section>;
}
