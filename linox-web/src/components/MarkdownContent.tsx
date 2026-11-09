import { RICH_PREFIX, sanitizeRichHtml } from './RichHtml';
import type { ReactNode } from 'react';

type Props = { content: string; emptyText?: string };

// Renderiza apenas elementos React, sem HTML bruto nem execução de scripts.
function inline(text: string): ReactNode[] {
  const result: ReactNode[] = [];
  const pattern = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) result.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith('**')) result.push(<strong key={match.index}>{token.slice(2, -2)}</strong>);
    else if (token.startsWith('*')) result.push(<em key={match.index}>{token.slice(1, -1)}</em>);
    else result.push(<code key={match.index}>{token.slice(1, -1)}</code>);
    last = match.index + token.length;
  }
  if (last < text.length) result.push(text.slice(last));
  return result;
}

// Divide barras não escapadas. Preserva o texto existente sem executar HTML.
function cells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split(/(?<!\\)\|/).map(cell => cell.replace(/\\\|/g, '|').replace(/\\\\/g, '\\').trim());
}
function isDivider(line: string) {
  const values = cells(line);
  return values.length > 0 && values.every(cell => /^:?-{3,}:?$/.test(cell));
}
function tableAt(lines: string[], start: number) {
  return start + 1 < lines.length && lines[start].includes('|') && isDivider(lines[start + 1]) && cells(lines[start]).length === cells(lines[start + 1]).length;
}

export default function MarkdownContent({ content, emptyText = 'Sem conteúdo.' }: Props) {
  if (!content.trim()) return <p className="lx-muted">{emptyText}</p>;
  if (content.startsWith(RICH_PREFIX)) return <div className="lx-markdown-rendered lx-rich-display" dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(content.slice(RICH_PREFIX.length)) }} />;
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const elements: ReactNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();
    if (line.startsWith('```')) {
      const code: string[] = [];
      const start = index++;
      while (index < lines.length && !lines[index].startsWith('```')) code.push(lines[index++]);
      if (index < lines.length) index++;
      elements.push(<pre key={`code-${start}`}><code>{code.join('\n')}</code></pre>);
      continue;
    }
    if (tableAt(lines, index)) {
      const header = cells(lines[index]);
      const start = index;
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim() && lines[index].includes('|')) {
        const row = cells(lines[index]);
        if (row.length !== header.length) break;
        rows.push(row);
        index++;
      }
      elements.push(<div className="lx-md-table-scroll" key={`table-${start}`}><table className="lx-md-table"><thead><tr>{header.map((value, i) => <th key={i}>{inline(value)}</th>)}</tr></thead><tbody>{rows.map((row, ri) => <tr key={ri}>{row.map((value, ci) => <td key={ci}>{inline(value)}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    if (line.startsWith('### ')) elements.push(<h3 key={index}>{inline(line.slice(4))}</h3>);
    else if (line.startsWith('## ')) elements.push(<h2 key={index}>{inline(line.slice(3))}</h2>);
    else if (line.startsWith('# ')) elements.push(<h1 key={index}>{inline(line.slice(2))}</h1>);
    else if (/^\s*[-*] \[([ xX])\] /.test(line)) elements.push(<div className="lx-bullet" key={index}><input type="checkbox" disabled checked={/^\s*[-*] \[([xX])\] /.test(line)} /> {inline(line.replace(/^\s*[-*] \[([ xX])\] /, ''))}</div>);
    else if (/^\s*[-*] /.test(line)) elements.push(<div className="lx-bullet" key={index}>• {inline(line.replace(/^\s*[-*] /, ''))}</div>);
    else if (/^\s*\d+\. /.test(line)) elements.push(<div className="lx-bullet" key={index}>{inline(trimmed)}</div>);
    else if (line.startsWith('> ')) elements.push(<blockquote key={index}>{inline(line.slice(2))}</blockquote>);
    else if (trimmed === '---') elements.push(<hr key={index}/>);
    else if (!trimmed) elements.push(<div key={index} className="lx-md-spacer" aria-hidden="true"/>);
    else elements.push(<p key={index}>{inline(line)}</p>);
    index++;
  }
  return <div className="lx-markdown-rendered">{elements}</div>;
}
