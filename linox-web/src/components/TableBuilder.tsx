import { useState } from 'react';

type Props = {
  lang: 'pt-BR' | 'en-US';
  onInsert: (markdown: string) => void;
  onClose: () => void;
};

const escapeCell = (value: string) => value.replace(/\r?\n/g, ' ').replace(/\\/g, '\\\\').replace(/\|/g, '\\|').trim();

export default function TableBuilder({ lang, onInsert, onClose }: Props) {
  const en = lang === 'en-US';
  const tr = (pt: string, english: string) => en ? english : pt;
  const [headers, setHeaders] = useState(['Nome', 'Área', 'Status']);
  const [rows, setRows] = useState<string[][]>([['', '', ''], ['', '', '']]);

  function setHeader(index: number, value: string) {
    setHeaders(old => old.map((v, i) => i === index ? value : v));
  }
  function setCell(row: number, column: number, value: string) {
    setRows(old => old.map((cells, ri) => ri === row ? cells.map((v, ci) => ci === column ? value : v) : cells));
  }
  function addColumn() {
    if (headers.length >= 8) return;
    setHeaders(old => [...old, `${tr('Coluna', 'Column')} ${old.length + 1}`]);
    setRows(old => old.map(cells => [...cells, '']));
  }
  function removeColumn() {
    if (headers.length <= 1) return;
    setHeaders(old => old.slice(0, -1));
    setRows(old => old.map(cells => cells.slice(0, -1)));
  }
  function insert() {
    const headerLine = `| ${headers.map((v, i) => escapeCell(v) || `Coluna ${i+1}`).join(' | ')} |`;
    const separator = `| ${headers.map(() => '---').join(' | ')} |`;
    const dataLines = rows.map(cells => `| ${cells.map(escapeCell).join(' | ')} |`);
    onInsert([headerLine, separator, ...dataLines].join('\n'));
  }
  return <div className="lx-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="lx-table-dialog" role="dialog" aria-modal="true" aria-label={tr('Inserir tabela', 'Insert table')}>
      <div className="lx-table-dialog-header">
        <div><span className="lx-admin-eyebrow">LINOX EDITOR</span><h2>{tr('Criar tabela', 'Create table')}</h2><p>{tr('Preencha as células e insira a tabela na página.', 'Fill in cells and insert the table into your page.')}</p></div>
        <button type="button" className="lx-secondary-button" onClick={onClose} aria-label={tr('Fechar','Close')}>✕</button>
      </div>
      <div className="lx-table-dialog-tools">
        <button type="button" className="lx-secondary-button" onClick={() => setRows(old => [...old, headers.map(() => '')])} disabled={rows.length >= 30}>+ {tr('Linha','Row')}</button>
        <button type="button" className="lx-secondary-button" onClick={() => setRows(old => old.slice(0, -1))} disabled={rows.length <= 1}>− {tr('Linha','Row')}</button>
        <button type="button" className="lx-secondary-button" onClick={addColumn} disabled={headers.length >= 8}>+ {tr('Coluna','Column')}</button>
        <button type="button" className="lx-secondary-button" onClick={removeColumn} disabled={headers.length <= 1}>− {tr('Coluna','Column')}</button>
      </div>
      <div className="lx-table-dialog-scroll"><table className="lx-table-edit-grid"><thead><tr>{headers.map((value, i) => <th key={i}><input value={value} aria-label={`${tr('Cabeçalho','Header')} ${i+1}`} onChange={e => setHeader(i, e.target.value)} /></th>)}</tr></thead><tbody>{rows.map((cells, ri) => <tr key={ri}>{cells.map((value, ci) => <td key={ci}><input value={value} aria-label={`${tr('Linha','Row')} ${ri+1}, ${tr('coluna','column')} ${ci+1}`} placeholder={tr('Digite aqui', 'Type here')} onChange={e => setCell(ri, ci, e.target.value)} /></td>)}</tr>)}</tbody></table></div>
      <div className="lx-table-dialog-actions"><button type="button" className="lx-secondary-button" onClick={onClose}>{tr('Cancelar','Cancel')}</button><button type="button" className="lx-primary-button" onClick={insert}>{tr('Inserir tabela na página','Insert table into page')}</button></div>
    </div>
  </div>;
}
