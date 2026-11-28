import { adfToPlainText, plainTextToAdf } from './jira.adf';

describe('Jira ADF helpers', () => {
  it('converts empty plain text to a single empty paragraph', () => {
    expect(plainTextToAdf('')).toEqual({
      type: 'doc',
      version: 1,
      content: [{ type: 'paragraph', content: [] }],
    });
  });

  it('preserves blank lines as empty paragraphs', () => {
    const adf = plainTextToAdf('first\n\nthird');
    expect(adf.content).toHaveLength(3);
    expect(adf.content[1]).toEqual({ type: 'paragraph', content: [] });
  });

  it('returns empty string for non-object nodes', () => {
    expect(adfToPlainText(null)).toBe('');
    expect(adfToPlainText('text')).toBe('');
  });

  it('extracts text nodes', () => {
    expect(adfToPlainText({ type: 'text', text: 'hello' })).toBe('hello');
  });

  it('joins inline text within a paragraph', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'a' },
            { type: 'text', text: 'b' },
          ],
        },
      ],
    };
    expect(adfToPlainText(doc).trim()).toBe('ab');
  });

  it('adds trailing newlines after paragraphs', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'one' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'two' }] },
      ],
    };
    expect(adfToPlainText(doc)).toBe('one\ntwo\n');
  });
});