import { useCallback, useEffect, useState } from 'react';
import { linoxApi, type LinoxTrashItem } from '../api/linox';

type Props = { token: string; lang: 'pt-BR' | 'en-US'; onError: (error: unknown) => void; onRestored: () => Promise<void> };

export default function TrashPanel({token, lang, onError, onRestored}: Props) {
  const en = lang === 'en-US';
  const [items, setItems] = useState<LinoxTrashItem[]>([]);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const refresh = useCallback(async () => setItems(await linoxApi.trash(token)), [token]);
  useEffect(() => { void refresh().catch(onError); }, [refresh, onError]);
  const kindText = (kind: LinoxTrashItem['kind']) => kind === 'space' ? (en ? 'Space' : 'Espaço') : kind === 'folder' ? (en ? 'Folder' : 'Pasta') : (en ? 'Page' : 'Página');
  async function restore(item: LinoxTrashItem) {
    const id = `${item.kind}-${item.id}`;
    setBusyId(id); setMessage('');
    try {
      await linoxApi.restoreTrash(token, item.kind, item.id);
      await refresh();
      await onRestored();
      setMessage(en ? `${item.name} restored.` : `${item.name} restaurado(a) com sucesso.`);
    } catch (err) { onError(err); } finally { setBusyId(''); }
  }
  return <div className="lx-trash-panel">
    <div className="lx-breadcrumb">Linox › {en ? 'Administration' : 'Administração'} › {en ? 'Trash' : 'Lixeira'}</div>
    <div className="lx-list-title"><h1>{en ? 'Trash' : 'Lixeira'}</h1><p>{en ? 'Deleted items stay here for recovery. Only administrators can restore them.' : 'Conteúdos excluídos ficam disponíveis para recuperação. Somente administradores podem restaurar.'}</p></div>
    <div className="lx-trash-note">{en ? 'Deleting a folder or space also hides its contents. Restore the parent first when necessary.' : 'Excluir uma pasta ou espaço oculta seus conteúdos. Para recuperar um item interno, restaure primeiro a pasta ou o espaço pai.'}</div>
    {message && <p className="lx-admin-success" role="status">{message}</p>}
    <div className="lx-trash-toolbar"><span>{items.length} {en ? 'items' : 'itens'}</span><button type="button" className="lx-secondary-button" onClick={() => void refresh().catch(onError)}>{en ? 'Refresh' : 'Atualizar'}</button></div>
    {items.length===0 ? <div className="lx-trash-empty">{en ? 'The trash is empty.' : 'A lixeira está vazia.'}</div> :
    <div className="lx-trash-list">{items.map(item => <div className="lx-trash-item" key={`${item.kind}-${item.id}`}>
      <span className="lx-trash-item-icon">{item.kind === 'space' ? '▧' : item.kind === 'folder' ? '▱' : '▤'}</span>
      <div className="lx-trash-item-info"><strong>{item.name}</strong><small>{kindText(item.kind)} · {en ? 'Space' : 'Espaço'} #{item.space_id} · {new Date(item.deleted_at).toLocaleString(en ? 'en-US' : 'pt-BR')}</small></div>
      <button type="button" className="lx-primary-button" disabled={busyId!==''} onClick={()=>void restore(item)}>{busyId===`${item.kind}-${item.id}` ? (en?'Restoring...':'Restaurando...') : (en?'Restore':'Restaurar')}</button>
    </div>)}</div>}
  </div>;
}
