export function normalizeJiraBody(body: unknown): string {
  if (body == null) {
    return '';
  }
  if (typeof body === 'string') {
    return body;
  }
  return adfToPlainText(body).trim();
}

export function adfToPlainText(node: unknown): string {
  if (!node || typeof node !== 'object') {
    return '';
  }
  const n = node as { type?: string; text?: string; content?: unknown[] };
  if (n.type === 'text' && typeof n.text === 'string') {
    return n.text;
  }
  if (Array.isArray(n.content)) {
    const inner = n.content.map(adfToPlainText).join('');
    if (n.type === 'paragraph' || n.type === 'heading' || n.type === 'listItem') {
      return `${inner}\n`;
    }
    if (n.type === 'hardBreak') {
      return '\n';
    }
    return inner;
  }
  return '';
}

export function plainTextToAdf(text: string) {
  const paragraphs = text.split(/\n/).map((line) => ({
    type: 'paragraph',
    content: line
      ? [{ type: 'text', text: line }]
      : [],
  }));
  return {
    type: 'doc',
    version: 1,
    content: paragraphs.length ? paragraphs : [{ type: 'paragraph', content: [] }],
  };
}