/** A distinct prefix lets existing Markdown documents keep rendering unchanged. */
export const RICH_PREFIX = '<!--linox-rich-v1-->';
const allowed = new Set([
  'DIV','P','BR','STRONG','B','EM','I','U','S','H1','H2','H3','H4',
  'UL','OL','LI','BLOCKQUOTE','PRE','CODE','HR','TABLE','THEAD','TBODY',
  'TR','TH','TD','A','SPAN'
]);
const dropped = new Set(['SCRIPT','STYLE','IFRAME','SVG','MATH','OBJECT','EMBED','FORM','INPUT','BUTTON','IMG','VIDEO','AUDIO']);

// Allowlist: never persist arbitrary pasted HTML, events, scripts or styles.
export function sanitizeRichHtml(raw: string): string {
  const parsed = new DOMParser().parseFromString(raw, 'text/html');
  const clean = document.createElement('div');
  function appendSafe(node: Node, target: Node) {
    if (node.nodeType === Node.TEXT_NODE) { target.appendChild(document.createTextNode(node.textContent ?? '')); return; }
    if (!(node instanceof Element) || dropped.has(node.tagName)) return;
    if (!allowed.has(node.tagName)) { Array.from(node.childNodes).forEach(child => appendSafe(child,target)); return; }
    const tag = node.tagName.toLowerCase();
    const el = document.createElement(tag);
    // Apenas esta classe está autorizada: impede CSS arbitrário vindo de colagens.
    if (tag === 'span' && node.classList.contains('lx-inline-emoji')) {
      el.className = 'lx-inline-emoji';
    }
    if (tag === 'a') {
      const url = node.getAttribute('href')?.trim();
      if (url && (/^https?:\/\//i.test(url) || url.startsWith('#') || url.startsWith('/'))) {
        el.setAttribute('href',url);
        el.setAttribute('rel','noopener noreferrer');
      }
    }
    if (tag === 'th' || tag === 'td') {
      const colspan = Number(node.getAttribute('colspan'));
      if (Number.isInteger(colspan) && colspan > 1 && colspan <= 12) el.setAttribute('colspan',String(colspan));
    }
    Array.from(node.childNodes).forEach(child => appendSafe(child,el));
    target.appendChild(el);
  }
  Array.from(parsed.body.childNodes).forEach(node => appendSafe(node,clean));
  return clean.innerHTML;
}

