import { useMemo, useState } from 'react';

type EmojiEntry = readonly [emoji: string, pt: string, en: string];

type Props = { lang: 'pt-BR' | 'en-US'; onSelect: (emoji: string) => void; onClose: () => void };
const categories = [
  { id: 'status', pt: 'Status', en: 'Status', items: [['✅','Concluído','Done'],['⚠️','Atenção','Warning'],['❌','Bloqueado','Blocked'],['🟢','Verde','Green'],['🟡','Amarelo','Yellow'],['🔴','Vermelho','Red'],['🔵','Azul','Blue'],['⏳','Aguardando','Waiting'],['🔒','Restrito','Restricted'],['📌','Importante','Pinned'],['🚀','Lançamento','Launch'],['🎯','Objetivo','Goal']] },
  { id: 'faces', pt: 'Expressões', en: 'Faces', items: [['😀','Feliz','Happy'],['😂','Rindo','Laughing'],['😊','Sorriso','Smile'],['😍','Apaixonado','Love'],['😎','Legal','Cool'],['🥳','Celebração','Party'],['🤔','Pensando','Thinking'],['😢','Triste','Sad'],['👍','Gostei','Thumbs up'],['👏','Palmas','Clap'],['🙌','Comemoração','Celebrate'],['🙏','Obrigado','Thanks']] },
  { id: 'work', pt: 'Trabalho', en: 'Work', items: [['💻','Computador','Computer'],['📊','Gráfico','Chart'],['📅','Calendário','Calendar'],['📁','Pasta','Folder'],['📄','Documento','Document'],['📝','Anotação','Note'],['🔍','Pesquisa','Search'],['🛠️','Ferramentas','Tools'],['💡','Ideia','Idea'],['🏆','Conquista','Award'],['🤝','Equipe','Team'],['🔔','Aviso','Notification']] },
  { id: 'symbols', pt: 'Símbolos', en: 'Symbols', items: [['⭐','Estrela','Star'],['❤️','Coração','Heart'],['🔥','Fogo','Fire'],['✨','Brilho','Sparkle'],['➕','Adicionar','Add'],['➡️','Próximo','Next'],['⬆️','Acima','Above'],['📎','Anexo','Attachment'],['🔗','Link','Link'],['🧩','Integração','Integration'],['⚙️','Configuração','Settings'],['🛡️','Segurança','Security']] },
] as const;

export default function EmojiPicker({lang, onSelect, onClose}: Props) {
  const en = lang === 'en-US';
  const [category, setCategory] = useState<string>('status');
  const [search, setSearch] = useState('');
  const filtered = useMemo<EmojiEntry[]>(() => {
    const groups = search.trim() ? categories : categories.filter(g => g.id === category);
    const needle = search.toLocaleLowerCase().trim();
    const entries: EmojiEntry[] = groups.flatMap(g => g.items.map(item => item as EmojiEntry));
    return entries.filter(([emoji, pt, name]) => !needle || `${emoji} ${pt} ${name}`.toLocaleLowerCase().includes(needle));
  }, [category, search]);
  return <div className="lx-emoji-picker" role="dialog" aria-label={en?'Choose emoji':'Escolher emoji'}>
    <div className="lx-emoji-title"><strong>{en?'Insert emoji':'Inserir emoji'}</strong><button type="button" aria-label={en?'Close':'Fechar'} onClick={onClose}>×</button></div>
    <input aria-label={en?'Search emoji':'Buscar emoji'} autoFocus placeholder={en?'Search emoji...':'Buscar emoji...'} value={search} onChange={e=>setSearch(e.target.value)}/>
    <div className="lx-emoji-categories" role="tablist">{categories.map(g=><button type="button" role="tab" aria-selected={category===g.id} className={category===g.id?'active':''} key={g.id} onClick={()=>{setCategory(g.id);setSearch('');}}>{en?g.en:g.pt}</button>)}</div>
    <div className="lx-emoji-grid">{filtered.map(([emoji,pt,name])=><button type="button" key={emoji} title={en?name:pt} aria-label={en?name:pt} onClick={()=>onSelect(emoji)}>{emoji}</button>)}{!filtered.length && <p>{en?'No matching emoji.':'Nenhum emoji encontrado.'}</p>}</div>
    <p className="lx-emoji-hint">{en?'The emoji is inserted at the cursor.':'O emoji será inserido na posição do cursor.'}</p>
  </div>;
}
