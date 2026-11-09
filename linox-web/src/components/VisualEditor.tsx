import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import EmojiPicker from './EmojiPicker';
import { initialEditorHtml } from './LinoxRichContent';
import { RICH_PREFIX, sanitizeRichHtml } from './RichHtml';
import './TiptapEditor.css';

type Props = { value: string; onChange: (next: string) => void; lang: 'pt-BR' | 'en-US' };

/**
 * Etapa 1 da migração para Tiptap.
 * O backend ainda usa o campo `content` de texto. Mantemos o prefixo HTML
 * compatível com páginas antigas para NÃO migrar o banco automaticamente.
 * Uma futura migração para JSON precisa de versionamento e backup.
 */
export default function VisualEditor({ value, onChange, lang }: Props) {
  const en = lang === 'en-US';
  const lastSent = useRef<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [urlOpen, setUrlOpen] = useState(false);
  const [url, setUrl] = useState('');
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [1, 2, 3] } }), TableKit],
    content: initialEditorHtml(value),
    editorProps: {
      attributes: {
        class: 'lx-tiptap-paper',
        'aria-label': en ? 'Page content' : 'Conteúdo da página',
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor: active }) => {
      const rich = RICH_PREFIX + sanitizeRichHtml(active.getHTML());
      lastSent.current = rich;
      onChange(rich);
    },
  });

  // Atualizações externas (ex.: importação de Word/Excel) entram no editor.
  // Digitação própria não reinicializa a seleção nem provoca perda do cursor.
  useEffect(() => {
    if (!editor || value === lastSent.current) return;
    const incomingHtml = initialEditorHtml(value);
    const currentHtml = sanitizeRichHtml(editor.getHTML());
    if (incomingHtml !== currentHtml) {
      editor.commands.setContent(incomingHtml, { emitUpdate: false });
    }
    lastSent.current = value;
  }, [value, editor]);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive('bold') ?? false,
      italic: e?.isActive('italic') ?? false,
      underline: e?.isActive('underline') ?? false,
      h2: e?.isActive('heading', { level: 2 }) ?? false,
      h3: e?.isActive('heading', { level: 3 }) ?? false,
      bullet: e?.isActive('bulletList') ?? false,
      numbered: e?.isActive('orderedList') ?? false,
      quote: e?.isActive('blockquote') ?? false,
      table: e?.isActive('table') ?? false,
      canUndo: e?.can().undo() ?? false,
      canRedo: e?.can().redo() ?? false,
    }),
  });

  if (!editor) return <div className="lx-tiptap-loading">{en ? 'Loading editor…' : 'Carregando editor…'}</div>;

  function insertEmoji(emoji: string) {
    // Tiptap conserva a seleção no estado do ProseMirror mesmo ao abrir o seletor.
    // Isso evita os erros anteriores de inserir emoji na primeira linha.
    editor?.chain().focus().insertContent(emoji).run();
    setEmojiOpen(false);
  }

  function insertLink() {
    const link = url.trim();
    if (!/^https?:\/\//i.test(link)) return;
    if (!editor) return;
    // Com seleção: transforma texto selecionado em link. Sem seleção: insere a URL.
    if (editor.state.selection.empty) {
      editor.chain().focus().insertContent(`<a href="${link.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}">${link.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</a>`).run();
    } else {
      editor.chain().focus().setLink({ href: link }).run();
    }
    setUrlOpen(false); setUrl('');
  }

  const action = (text: string, title: string, fn: () => void, active = false, disabled = false) => (
    <button type="button" title={title} aria-label={title} aria-pressed={active}
      className={active ? 'lx-tiptap-active' : ''} disabled={disabled} onClick={fn}>{text}</button>
  );

  return <div className="lx-visual-editor lx-tiptap-editor">
    <div className="lx-visual-toolbar lx-tiptap-toolbar" role="toolbar" aria-label={en ? 'Formatting' : 'Formatação'}>
      {action('B', en?'Bold':'Negrito', () => editor.chain().focus().toggleBold().run(), state?.bold)}
      {action('I', en?'Italic':'Itálico', () => editor.chain().focus().toggleItalic().run(), state?.italic)}
      {action('U', en?'Underline':'Sublinhado', () => editor.chain().focus().toggleUnderline().run(), state?.underline)}
      <span className="lx-toolbar-divider"/>
      {action(en?'Text':'Texto', en?'Normal text':'Texto normal', () => editor.chain().focus().setParagraph().run())}
      {action('H2', en?'Heading 2':'Título 2', () => editor.chain().focus().toggleHeading({level:2}).run(), state?.h2)}
      {action('H3', en?'Heading 3':'Título 3', () => editor.chain().focus().toggleHeading({level:3}).run(), state?.h3)}
      <span className="lx-toolbar-divider"/>
      {action('☷', en?'Bulleted list':'Lista com marcadores', () => editor.chain().focus().toggleBulletList().run(), state?.bullet)}
      {action('1.', en?'Numbered list':'Lista numerada', () => editor.chain().focus().toggleOrderedList().run(), state?.numbered)}
      {action('❞', en?'Quotation':'Citação', () => editor.chain().focus().toggleBlockquote().run(), state?.quote)}
      {action('☑', en?'Insert task':'Inserir tarefa', () => editor.chain().focus().insertContent('<p>☐ Tarefa</p>').run())}
      {action('—', en?'Separator':'Linha divisória', () => editor.chain().focus().setHorizontalRule().run())}
      {action('🔗', 'Link', () => { setUrlOpen(x=>!x); setEmojiOpen(false); })}
      <span className="lx-toolbar-divider"/>
      {action('▦ '+(en?'Table':'Tabela'), en?'Insert table':'Inserir tabela', () => editor.chain().focus().insertTable({rows:3, cols:3, withHeaderRow:true}).run(), state?.table)}
      {state?.table && <>
        {action('+ Linha', 'Adicionar linha', () => editor.chain().focus().addRowAfter().run())}
        {action('+ Coluna', 'Adicionar coluna', () => editor.chain().focus().addColumnAfter().run())}
        {action('− Linha', 'Excluir linha', () => editor.chain().focus().deleteRow().run())}
        {action('− Coluna', 'Excluir coluna', () => editor.chain().focus().deleteColumn().run())}
        {action('Excluir tabela', 'Excluir tabela', () => editor.chain().focus().deleteTable().run())}
      </>}
      <div className="lx-emoji-anchor">
        {action('☺ Emoji', en?'Insert emoji':'Inserir emoji', () => {setUrlOpen(false);setEmojiOpen(x=>!x);})}
        {emojiOpen&&<EmojiPicker lang={lang} onSelect={insertEmoji} onClose={()=>setEmojiOpen(false)}/>}
      </div>
      <span className="lx-tiptap-spacer"/>
      {action('↶', en?'Undo':'Desfazer', () => editor.chain().focus().undo().run(), false, !state?.canUndo)}
      {action('↷', en?'Redo':'Refazer', () => editor.chain().focus().redo().run(), false, !state?.canRedo)}
    </div>
    {urlOpen && <div className="lx-tiptap-linkbar">
      <label>{en?'Link URL':'Endereço do link'} <input type="url" placeholder="https://..." value={url} onChange={e=>setUrl(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();insertLink();}}}/></label>
      <button type="button" className="lx-secondary-button" onClick={()=>{setUrlOpen(false);setUrl('');}}>{en?'Cancel':'Cancelar'}</button>
      <button type="button" className="lx-primary-button" disabled={!/^https?:\/\//i.test(url.trim())} onClick={insertLink}>{en?'Apply':'Aplicar'}</button>
    </div>}
    <div className="lx-visual-paper-shell lx-tiptap-paper-shell">
      <EditorContent editor={editor}/>
    </div>
    <p className="lx-visual-tip">{en?'Real-time formatting · Click Save to persist.':'Formatação instantânea · Clique em Salvar para gravar no servidor.'}</p>
  </div>;
}
