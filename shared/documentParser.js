export const DOCUMENT_TYPES = [
  { id: 'pdf', label: 'PDF', mime: 'application/pdf', ext: 'pdf' },
  {
    id: 'docx',
    label: 'DOCX',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ext: 'docx',
  },
  {
    id: 'pptx',
    label: 'PPTX',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ext: 'pptx',
  },
  {
    id: 'xlsx',
    label: 'XLSX',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ext: 'xlsx',
  },
];

export const DOCUMENT_TEMPLATES = {
  pdf: [
    { id: 'report', label: 'Report', accent: '#1e3a8a', promptHint: 'Write a structured report with Executive Summary, Key Findings, Analysis, and Recommendations.' },
    { id: 'resume', label: 'Resume', accent: '#0f172a', promptHint: 'Create a clean one-page resume with Summary, Skills, Experience, Education, and Projects sections.' },
    { id: 'project', label: 'Project Doc', accent: '#4c1d95', promptHint: 'Write a technical project specification with Overview, Architecture, Milestones, Risks, and Next Steps.' },
  ],
  docx: [
    { id: 'report', label: 'Report', accent: '#1e3a8a', promptHint: 'Draft a formal business/technical report with headings, bullet points, and clear conclusions.' },
    { id: 'letter', label: 'Formal Letter', accent: '#0f766e', promptHint: 'Draft a polished formal letter with date, greeting, structured body paragraphs, and closing signature.' },
  ],
  pptx: [
    { id: 'business', label: 'Business Deck', accent: '#1d4ed8', promptHint: 'Create a 6-slide business presentation outline. Use ## Slide Title headings with 3-5 concise bullets each.' },
    { id: 'academic', label: 'Academic Deck', accent: '#6d28d9', promptHint: 'Create a 6-slide academic lecture/research deck. Use ## Slide Title headings covering Problem, Method, Results, and Conclusion.' },
  ],
  xlsx: [
    { id: 'data-sheet', label: 'Data Sheet', accent: '#047857', promptHint: 'Generate a clean Markdown pipe table with clear column headers and realistic structured rows.' },
    { id: 'report-table', label: 'Report Table', accent: '#1e40af', promptHint: 'Create a summary table (Category, Metric, Value, Notes) as a Markdown pipe table.' },
  ],
};

export const DOCUMENT_TOOLS = [
  {
    id: 'summarize',
    label: 'Summarize',
    buildPrompt: (text) =>
      `Summarize the following content into a clear structured Markdown document with # Title, ## TL;DR, ## Key Points, and ## Action Items:\n\n${text}`,
  },
  {
    id: 'translate',
    label: 'Translate',
    buildPrompt: (text, extra = 'Hindi') =>
      `Translate the following content naturally into ${extra || 'Hindi'}, preserving Markdown headings, bullets, and tables:\n\n${text}`,
  },
  {
    id: 'rewrite',
    label: 'Rewrite',
    buildPrompt: (text) =>
      `Rewrite the following content for maximum clarity, flow, and readability while preserving all facts and Markdown structure:\n\n${text}`,
  },
  {
    id: 'proofread',
    label: 'Proofread',
    buildPrompt: (text) =>
      `Proofread the following content. Fix grammar, spelling, punctuation, and phrasing issues while keeping the meaning and Markdown structure intact. Return only the corrected version:\n\n${text}`,
  },
  {
    id: 'tone',
    label: 'Change Tone',
    buildPrompt: (text, extra = 'professional') =>
      `Rewrite the following content in a ${extra || 'professional'} tone, keeping all factual details and Markdown formatting:\n\n${text}`,
  },
  {
    id: 'outline-to-deck',
    label: 'Outline to Deck',
    buildPrompt: (text) =>
      `Convert the following outline/content into a presentation deck in Markdown. Start with # Deck Title, then create one ## Slide Title section per slide with 3 to 5 crisp bullet points:\n\n${text}`,
  },
];

function isSeparatorRow(line) {
  return /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(line);
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

/**
 * Parse edited Markdown text into structured document data shared by PDF/DOCX/PPTX/XLSX generators.
 */
export function parseStructuredDocument(markdown = '', fallbackTitle = 'Untitled Document') {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  let title = fallbackTitle;
  let titleFound = false;
  const sections = [];
  const tables = [];

  let current = { heading: null, paragraphs: [], bullets: [] };

  const flushSection = () => {
    if (current.heading || current.paragraphs.length || current.bullets.length) {
      sections.push(current);
    }
    current = { heading: null, paragraphs: [], bullets: [] };
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) continue;

    // Markdown pipe table detection
    if (trimmed.includes('|') && i + 1 < lines.length && isSeparatorRow(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      const rows = [];
      i += 2; // skip header + separator
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      i--; // compensate for loop increment
      tables.push({ title: current.heading || title, headers, rows });
      continue;
    }

    if (/^#\s+/.test(trimmed) && !titleFound) {
      title = trimmed.replace(/^#\s+/, '').trim();
      titleFound = true;
      continue;
    }

    if (/^#{1,3}\s+/.test(trimmed)) {
      flushSection();
      current.heading = trimmed.replace(/^#{1,3}\s+/, '').trim();
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      current.bullets.push(trimmed.replace(/^([-*+]|\d+\.)\s+/, '').trim());
      continue;
    }

    current.paragraphs.push(trimmed);
  }
  flushSection();

  // If no Markdown table existed, build a fallback key-content table so XLSX still outputs useful data.
  const effectiveTables = tables.length
    ? tables
    : [
        {
          title,
          headers: ['Section', 'Content'],
          rows: sections.flatMap((s) => {
            const name = s.heading || title;
            const entries = [...s.paragraphs, ...s.bullets];
            return entries.length ? entries.map((text) => [name, text]) : [[name, '']];
          }),
        },
      ];

  const slides = sections.length
    ? sections.map((s) => ({
        title: s.heading || title,
        bullets: [...s.bullets, ...s.paragraphs].slice(0, 8),
      }))
    : [{ title, bullets: ['Add ## Slide Title sections to build multi-slide decks.'] }];

  return {
    title,
    sections,
    tables: effectiveTables,
    slides,
  };
}
