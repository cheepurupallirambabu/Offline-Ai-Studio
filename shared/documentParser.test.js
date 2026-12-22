import { describe, expect, it } from 'vitest';
import { DOCUMENT_TOOLS, parseStructuredDocument } from './documentParser.js';

describe('documentParser', () => {
  it('parses title, sections, bullets, and pipe tables from Markdown', () => {
    const md = [
      '# Quarterly Offline AI Report',
      '',
      '## Summary',
      'Everything ran locally.',
      '- Zero cloud calls',
      '- Fast streaming',
      '',
      '## Metrics',
      '| Model | Speed |',
      '| --- | --- |',
      '| qwen3:8b | 32 tok/s |',
      '| Qwen2.5-0.5B | 18 tok/s |',
    ].join('\n');

    const doc = parseStructuredDocument(md);
    expect(doc.title).toBe('Quarterly Offline AI Report');
    expect(doc.sections.length).toBe(2);
    expect(doc.sections[0].bullets).toEqual(['Zero cloud calls', 'Fast streaming']);
    expect(doc.tables).toHaveLength(1);
    expect(doc.tables[0].headers).toEqual(['Model', 'Speed']);
    expect(doc.tables[0].rows).toHaveLength(2);
    expect(doc.slides.length).toBe(2);
  });

  it('builds fallback XLSX table when no pipe table is present', () => {
    const doc = parseStructuredDocument('# Notes\n\n## Point A\nSome detail here.');
    expect(doc.tables[0].headers).toEqual(['Section', 'Content']);
    expect(doc.tables[0].rows[0]).toEqual(['Point A', 'Some detail here.']);
  });

  it('provides all 6 document AI tools', () => {
    expect(DOCUMENT_TOOLS.map((t) => t.id)).toEqual([
      'summarize',
      'translate',
      'rewrite',
      'proofread',
      'tone',
      'outline-to-deck',
    ]);
  });
});
