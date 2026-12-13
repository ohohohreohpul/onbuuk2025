/**
 * The legal texts are plain text with two rules: "## " starts a heading and a blank line
 * starts a new paragraph. Parsed into blocks and rendered as React elements (never as HTML),
 * so whatever an owner types can not inject markup.
 */
export type LegalBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; lines: string[] };

const HEADING_PREFIX = /^#{1,3}\s+/;

export function parseLegalMarkup(text: string): LegalBlock[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk !== '')
    .flatMap((chunk): LegalBlock[] => {
      const [first, ...rest] = chunk.split('\n');
      if (!HEADING_PREFIX.test(first)) return [{ type: 'paragraph', lines: chunk.split('\n').map((line) => line.trim()) }];
      const headingBlock: LegalBlock = { type: 'heading', text: first.replace(HEADING_PREFIX, '').trim() };
      return rest.length > 0 ? [headingBlock, ...parseLegalMarkup(rest.join('\n'))] : [headingBlock];
    });
}

/** Plain text for pasting into another website builder (headings without "##"). */
export function toPlainText(text: string): string {
  return parseLegalMarkup(text)
    .map((block) => (block.type === 'heading' ? block.text : block.lines.join('\n')))
    .join('\n\n');
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Escaped HTML for pasting into another website's HTML editor. */
export function toHtml(text: string): string {
  return parseLegalMarkup(text)
    .map((block, index) => {
      if (block.type === 'heading') return index === 0 ? `<h1>${escapeHtml(block.text)}</h1>` : `<h2>${escapeHtml(block.text)}</h2>`;
      return `<p>${block.lines.map(escapeHtml).join('<br>')}</p>`;
    })
    .join('\n');
}
