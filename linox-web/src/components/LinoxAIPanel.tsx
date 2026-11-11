import { useEffect, useRef, useState, type FormEvent } from 'react';
import { linoxApi, type LinoxAIResponse, type LinoxAISource } from '../api/linox';
import './LinoxAIPanel.css';

type Message = { id: number; role: 'user' | 'assistant'; content: string; sources: LinoxAISource[]; error?: boolean };

type Props = {
  token: string;
  lang: 'pt-BR' | 'en-US';
  onOpenPage: (source: LinoxAISource) => void;
};

export default function LinoxAIPanel({ token, lang, onOpenPage }: Props) {
  const en = lang === 'en-US';
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const counter = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);
  useEffect(() => () => { activeRequest.current?.abort(); }, []);
  useEffect(() => {
    // Histórico apenas em memória: nunca compartilhamos perguntas entre contas.
    setMessages([]);
    setQuestion('');
    activeRequest.current?.abort();
    activeRequest.current = null;
    setBusy(false);
  }, [token]);

  async function submit(event?: FormEvent<HTMLFormElement>, suggested?: string) {
    event?.preventDefault();
    const value = (suggested ?? question).trim();
    if (!value || busy) return;
    if (value.length > 500) return;
    setQuestion('');
    setMessages(old => [...old, { id: ++counter.current, role: 'user', content: value, sources: [] }]);
    const controller = new AbortController();
    activeRequest.current = controller;
    setBusy(true);
    try {
      const result: LinoxAIResponse = await linoxApi.aiAsk(token, value, controller.signal);
      if (controller.signal.aborted) return;
      setMessages(old => [...old, {
        id: ++counter.current, role: 'assistant',
        content: result.answer,
        sources: Array.isArray(result.sources) ? result.sources : [],
      }]);
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = error instanceof Error ? error.message : 'Erro desconhecido';
      setMessages(old => [...old, {
        id: ++counter.current, role: 'assistant', error: true, sources: [],
        content: en ? `Unable to search: ${message}` : `Não foi possível pesquisar: ${message}`,
      }]);
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function clearChat() {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setBusy(false);
    setMessages([]);
    setQuestion('');
  }

  return <section className="lxai-shell" aria-label="LinoX AI">
    <div className="lxai-top">
      <div>
        <div className="lxai-eyebrow">LINOX • {en ? 'KNOWLEDGE SEARCH' : 'PESQUISA DE CONHECIMENTO'}</div>
        <h1><span className="lxai-sparkle">✦</span> LinoX <span className="lxai-green">AI</span></h1>
        <p>{en ? 'Find documents in spaces you can access.' : 'Encontre documentos nos espaços aos quais você tem acesso.'}</p>
      </div>
      <button type="button" className="lxai-clear" onClick={clearChat} disabled={messages.length === 0 && !busy}>
        {en ? 'New conversation' : 'Nova conversa'}
      </button>
    </div>
    <div className="lxai-info" role="note">
      <span aria-hidden="true">ⓘ</span>
      <span>{en ? 'Search mode: returns authorized pages and source links. Generative AI is not enabled yet.' : 'Modo de pesquisa: retorna páginas autorizadas e links das fontes. A IA generativa ainda não está ativada.'}</span>
    </div>
    <div className="lxai-thread" aria-live="polite">
      {messages.length === 0 && <div className="lxai-empty">
        <div className="lxai-empty-icon" aria-hidden="true">✦</div>
        <h2>{en ? 'What are you looking for?' : 'O que você procura?'}</h2>
        <p>{en ? 'Try searching by a document title or a specific term.' : 'Experimente pesquisar pelo título de uma página ou por uma palavra específica.'}</p>
        <div className="lxai-suggestions">
          {(en ? ['Project plan', 'Technical documentation', 'End of year holidays'] : ['Plano de projeto', 'Documentação técnica', 'Férias Final de Ano']).map(text =>
            <button key={text} type="button" onClick={() => void submit(undefined, text)} disabled={busy}>{text}<span aria-hidden="true">↗</span></button>
          )}
        </div>
      </div>}
      {messages.map(message => <div key={message.id} className={`lxai-message lxai-${message.role}${message.error ? ' lxai-error' : ''}`}>
        <div className="lxai-message-label">{message.role === 'user' ? (en ? 'You' : 'Você') : 'LinoX AI'}</div>
        <div className="lxai-message-body">{message.content}</div>
        {message.sources.length > 0 && <div className="lxai-sources">
          <div className="lxai-source-heading">{en ? 'Found pages' : 'Páginas encontradas'} ({message.sources.length})</div>
          {message.sources.map(source => <button type="button" key={`${message.id}-${source.page_id}`} onClick={() => onOpenPage(source)} className="lxai-source" title={en ? 'Open authorized page' : 'Abrir página autorizada'}>
            <span className="lxai-file" aria-hidden="true">▤</span><span><strong>{source.title}</strong>{source.excerpt && <small>{source.excerpt}</small>}</span><span className="lxai-source-arrow" aria-hidden="true">↗</span>
          </button>)}
        </div>}
      </div>)}
      {busy && <div className="lxai-loading" role="status">✦ {en ? 'Searching authorized documents…' : 'Pesquisando documentos autorizados…'}</div>}
      <div ref={bottom} />
    </div>
    <form className="lxai-compose" onSubmit={event => void submit(event)}>
      <label htmlFor="linox-ai-question" className="lxai-input-label">{en ? 'Your search' : 'Sua pesquisa'}</label>
      <div className="lxai-compose-row">
        <input id="linox-ai-question" type="text" value={question} maxLength={500} onChange={event => setQuestion(event.target.value)} placeholder={en ? 'Ask about a page…' : 'Pesquise uma página do LinoX…'} disabled={busy} autoComplete="off" />
        <button type="submit" disabled={busy || !question.trim()}>{en ? 'Search' : 'Pesquisar'} <span aria-hidden="true">➤</span></button>
      </div>
      <div className="lxai-compose-footnote">{en ? 'Only permitted pages are returned. Conversations are not saved.' : 'Somente páginas autorizadas são retornadas. A conversa não é salva.'}</div>
    </form>
  </section>;
}
