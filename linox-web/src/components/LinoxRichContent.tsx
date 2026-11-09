import { renderToStaticMarkup } from 'react-dom/server';
import MarkdownContent from './MarkdownContent';
import { sanitizeRichHtml, RICH_PREFIX } from './RichHtml';

export function initialEditorHtml(value: string): string {
  if (value.startsWith(RICH_PREFIX)) return sanitizeRichHtml(value.slice(RICH_PREFIX.length));
  // Use the existing safe React Markdown renderer to display older documents
  // as editable rich text, without displaying Markdown markers to users.
  return sanitizeRichHtml(renderToStaticMarkup(<MarkdownContent content={value} emptyText="" />));
}
