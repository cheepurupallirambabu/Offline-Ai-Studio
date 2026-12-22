/**
 * Safe recursive-descent arithmetic parser — zero eval(), zero Function(), zero code execution.
 * Supports +, -, *, /, %, ^, parentheses, unary +/-, and decimals.
 */
export function safeCalculate(expression) {
  const src = String(expression || '').replace(/\s+/g, '');
  if (!src || src.length > 200) throw new Error('Expression must be 1–200 characters.');
  if (!/^[0-9+\-*/%^().]+$/.test(src)) {
    throw new Error('Only numbers and arithmetic operators (+ - * / % ^ ( )) are allowed.');
  }

  let pos = 0;
  const peek = () => src[pos];
  const consume = () => src[pos++];

  function parseExpression() {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if ((op === '/' || op === '%') && right === 0) throw new Error('Division by zero.');
      left = op === '*' ? left * right : op === '/' ? left / right : left % right;
    }
    return left;
  }

  function parsePower() {
    let base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      if (Math.abs(exp) > 1000) throw new Error('Exponent out of safe range.');
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary() {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary() {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Unmatched parenthesis.');
      return val;
    }
    const start = pos;
    while (/[0-9.]/.test(peek() || '')) consume();
    if (pos === start) throw new Error(`Unexpected token at position ${pos}.`);
    const num = Number(src.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('Invalid number.');
    return num;
  }

  const result = parseExpression();
  if (pos !== src.length) throw new Error(`Unexpected trailing input at position ${pos}.`);
  if (!Number.isFinite(result)) throw new Error('Result is not a finite number.');
  return Number(result.toPrecision(12));
}

const LENGTH_TO_M = { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, ft: 0.3048, in: 0.0254 };
const MASS_TO_KG = { kg: 1, g: 0.001, lb: 0.45359237, oz: 0.028349523125 };
const DATA_TO_BYTES = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 };

export function convertUnits({ value, from, to }) {
  const num = Number(value);
  if (!Number.isFinite(num)) throw new Error('Value must be a finite number.');
  const f = String(from || '').toLowerCase();
  const t = String(to || '').toLowerCase();

  // Temperature
  if (['c', 'f', 'k'].includes(f) && ['c', 'f', 'k'].includes(t)) {
    let c = num;
    if (f === 'f') c = ((num - 32) * 5) / 9;
    if (f === 'k') c = num - 273.15;
    let out = c;
    if (t === 'f') out = (c * 9) / 5 + 32;
    if (t === 'k') out = c + 273.15;
    return { value: num, from: f, to: t, result: Number(out.toFixed(4)) };
  }

  for (const table of [LENGTH_TO_M, MASS_TO_KG, DATA_TO_BYTES]) {
    if (f in table && t in table) {
      const result = (num * table[f]) / table[t];
      return { value: num, from: f, to: t, result: Number(result.toPrecision(10)) };
    }
  }
  throw new Error(`Cannot convert "${f}" to "${t}". Supported: length, mass, data, temperature (c/f/k).`);
}

export const BUILT_IN_TOOLS = [
  {
    id: 'calculator',
    name: 'Calculator',
    description: 'Safe arithmetic expression evaluator (no eval / no code execution).',
    requiresConfirmation: false,
    defaultArgs: { expression: '(125 * 8) / 4 + 2^3' },
  },
  {
    id: 'unit_convert',
    name: 'Unit Converter',
    description: 'Convert length, mass, data size, and temperature units locally.',
    requiresConfirmation: false,
    defaultArgs: { value: 5, from: 'km', to: 'mi' },
  },
  {
    id: 'datetime',
    name: 'Date & Time',
    description: 'Return current local date, UTC ISO timestamp, and timezone.',
    requiresConfirmation: false,
    defaultArgs: {},
  },
  {
    id: 'summarize_text',
    name: 'Text Inspector / Stats',
    description: 'Compute word count, reading time, and excerpt from pasted text.',
    requiresConfirmation: false,
    defaultArgs: { text: 'Paste any article or document excerpt here to inspect it locally.' },
  },
  {
    id: 'approved_folder_search',
    name: 'Approved Folder Search',
    description: 'Search filenames and excerpts inside APPROVED_SEARCH_FOLDER. Requires confirmation.',
    requiresConfirmation: true,
    defaultArgs: { query: 'notes' },
  },
];

// Per-tool sliding-window rate limiter (max 20 calls / minute / tool).
const toolCallHistory = new Map();

function checkToolRateLimit(toolId) {
  const now = Date.now();
  const list = (toolCallHistory.get(toolId) || []).filter((ts) => now - ts < 60000);
  if (list.length >= 20) {
    throw new Error(`Rate limit exceeded for tool "${toolId}" (max 20 calls/min).`);
  }
  list.push(now);
  toolCallHistory.set(toolId, list);
}

export async function executeBuiltInTool(toolId, args = {}, { confirmed = false } = {}) {
  const tool = BUILT_IN_TOOLS.find((t) => t.id === toolId);
  if (!tool) throw new Error(`Unknown tool: ${toolId}`);
  if (tool.requiresConfirmation && !confirmed) {
    throw new Error(`Tool "${tool.name}" requires explicit user confirmation before executing.`);
  }
  checkToolRateLimit(toolId);

  if (toolId === 'calculator') {
    return { expression: args.expression, result: safeCalculate(args.expression) };
  }
  if (toolId === 'unit_convert') {
    return convertUnits(args);
  }
  if (toolId === 'datetime') {
    const now = new Date();
    return {
      iso: now.toISOString(),
      local: now.toLocaleString(),
      weekday: now.toLocaleDateString(undefined, { weekday: 'long' }),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
  }
  if (toolId === 'summarize_text') {
    const text = String(args.text || '').trim();
    const words = text ? text.split(/\s+/).length : 0;
    return {
      characters: text.length,
      words,
      estimatedReadMinutes: Math.max(1, Math.ceil(words / 200)),
      excerpt: text.length > 240 ? `${text.slice(0, 240)}…` : text,
    };
  }
  if (toolId === 'approved_folder_search') {
    const res = await fetch('/api/plugins/search-files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: String(args.query || '') }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Folder search failed.');
    return data;
  }

  throw new Error(`Tool "${toolId}" is not implemented.`);
}

const WORKFLOWS_KEY = 'offline-ai-studio:workflows';

export const DEFAULT_WORKFLOWS = [
  {
    id: 'wf-summarize-translate-pdf',
    name: 'Summarize → Translate → PDF',
    steps: [
      { id: 'summarize', label: 'Summarize', prompt: 'Summarize the following text into clear bullet points:\n\n{{INPUT}}' },
      { id: 'translate', label: 'Translate (Hindi)', prompt: 'Translate the following summary naturally into Hindi:\n\n{{INPUT}}' },
      { id: 'export-pdf', label: 'Export PDF', type: 'export', format: 'pdf' },
    ],
    builtIn: true,
  },
  {
    id: 'wf-polish-report',
    name: 'Proofread → Professional Rewrite → DOCX',
    steps: [
      { id: 'proofread', label: 'Proofread', prompt: 'Fix grammar, spelling, and punctuation only:\n\n{{INPUT}}' },
      { id: 'rewrite', label: 'Professional Rewrite', prompt: 'Rewrite clearly in a polished executive tone:\n\n{{INPUT}}' },
      { id: 'export-docx', label: 'Export DOCX', type: 'export', format: 'docx' },
    ],
    builtIn: true,
  },
];

export function loadSavedWorkflows() {
  try {
    const raw = window.localStorage.getItem(WORKFLOWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomWorkflows(list) {
  try {
    window.localStorage.setItem(WORKFLOWS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}
