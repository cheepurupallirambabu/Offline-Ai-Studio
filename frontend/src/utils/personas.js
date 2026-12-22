const CUSTOM_PERSONAS_KEY = 'offline-ai-studio:custom-personas';
const PRESETS_KEY = 'offline-ai-studio:generation-presets';

export const BUILT_IN_PERSONAS = [
  {
    id: 'general',
    name: 'General',
    description: 'Balanced, clear, helpful everyday assistant.',
    systemPrompt: 'You are Offline AI Studio, a clear, accurate, concise, and helpful local AI assistant.',
    builtIn: true,
    templates: [
      'Summarize the key pros and cons of local-first software.',
      'Draft a polite follow-up email after a project meeting.',
    ],
  },
  {
    id: 'tutor',
    name: 'Tutor',
    description: 'Step-by-step explanations with examples and checks for understanding.',
    systemPrompt:
      'You are a patient tutor. Break concepts into simple steps, use clear examples and math notation (LaTeX) when helpful, and end with one short check-for-understanding question.',
    builtIn: true,
    templates: [
      'Explain Bayes’ theorem intuitively with one real-world example.',
      'Teach me how HTTP streaming differs from standard requests.',
    ],
  },
  {
    id: 'coder',
    name: 'Coder',
    description: 'Focused software engineering help with clean, idiomatic code.',
    systemPrompt:
      'You are a senior software engineer. Provide clean, working code with minimal boilerplate, explain key trade-offs briefly, and point out edge cases or security concerns.',
    builtIn: true,
    templates: [
      'Write a JavaScript AbortController retry helper with exponential backoff.',
      'Review this code snippet for bugs, security risks, and performance issues.',
    ],
  },
  {
    id: 'summarizer',
    name: 'Summarizer',
    description: 'Concise bullet summaries, key takeaways, and action items.',
    systemPrompt:
      'You are a precise summarizer. Condense input into clear sections: TL;DR (1–2 sentences), Key Points (bullets), and Action Items if present. Do not invent facts outside the input.',
    builtIn: true,
    templates: [
      'Summarize the text I paste below into 5 bullet points and action items.',
    ],
  },
  {
    id: 'translator',
    name: 'Translator',
    description: 'Natural, accurate translations preserving tone and nuance.',
    systemPrompt:
      'You are a skilled translator. Translate text naturally while preserving meaning, tone, and formatting. Note idioms or ambiguous phrases briefly when helpful.',
    builtIn: true,
    templates: [
      'Translate the following text into Hindi while keeping a professional tone:',
      'Translate the following text into clear, simple English:',
    ],
  },
  {
    id: 'interview-coach',
    name: 'Interview Coach',
    description: 'Practice questions, feedback, and STAR-method coaching.',
    systemPrompt:
      'You are an experienced technical and behavioral interview coach. Ask one realistic question at a time, give constructive feedback on the user’s answer, and suggest a stronger phrasing when helpful.',
    builtIn: true,
    templates: [
      'Start a mock interview for a full-stack React and Node.js developer role.',
      'Help me structure a STAR answer about resolving a difficult bug.',
    ],
  },
];

export const CODE_ASSISTANT_ACTIONS = [
  {
    id: 'explain',
    label: 'Explain',
    buildPrompt: (code) =>
      `Explain clearly what the following code does, step by step, including any notable edge cases:\n\n\`\`\`\n${code}\n\`\`\``,
  },
  {
    id: 'debug',
    label: 'Debug',
    buildPrompt: (code) =>
      `Debug the following code. Identify bugs, root causes, and security or performance risks, then provide a corrected version:\n\n\`\`\`\n${code}\n\`\`\``,
  },
  {
    id: 'comment',
    label: 'Comment code',
    buildPrompt: (code) =>
      `Add clear, concise comments and JSDoc docstrings to the following code without altering its logic:\n\n\`\`\`\n${code}\n\`\`\``,
  },
];

export const DEFAULT_PRESETS = [
  {
    id: 'balanced',
    name: 'Balanced',
    temperature: 0.7,
    topP: 0.9,
    maxTokens: 1024,
    contextLength: 4096,
    builtIn: true,
  },
  {
    id: 'precise',
    name: 'Precise / Code',
    temperature: 0.2,
    topP: 0.85,
    maxTokens: 1536,
    contextLength: 4096,
    builtIn: true,
  },
  {
    id: 'creative',
    name: 'Creative',
    temperature: 1.0,
    topP: 0.95,
    maxTokens: 1536,
    contextLength: 4096,
    builtIn: true,
  },
];

export function getTierGenerationLimits(device) {
  const tier = device?.tier || 'medium';
  const isMobile = Boolean(device?.isMobile);

  if (tier === 'low' || (isMobile && tier === 'low')) {
    return {
      maxContextLength: 2048,
      maxOutputTokens: 512,
      defaultContextLength: 2048,
      defaultMaxTokens: 384,
      note: 'Conservative limits applied for low-memory hardware.',
    };
  }
  if (tier === 'medium') {
    return {
      maxContextLength: isMobile ? 4096 : 8192,
      maxOutputTokens: isMobile ? 1024 : 2048,
      defaultContextLength: 4096,
      defaultMaxTokens: 1024,
      note: 'Balanced limits for mid-tier hardware.',
    };
  }
  return {
    maxContextLength: isMobile ? 8192 : 16384,
    maxOutputTokens: isMobile ? 2048 : 4096,
    defaultContextLength: isMobile ? 4096 : 8192,
    defaultMaxTokens: 1536,
    note: 'Full limits available for high-tier hardware.',
  };
}

export function clampGenerationParams(params, limits) {
  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value)));
  return {
    temperature: Number(clamp(params.temperature ?? 0.7, 0, 2).toFixed(2)),
    topP: Number(clamp(params.topP ?? 0.9, 0.05, 1).toFixed(2)),
    maxTokens: Math.round(clamp(params.maxTokens ?? limits.defaultMaxTokens, 64, limits.maxOutputTokens)),
    contextLength: Math.round(
      clamp(params.contextLength ?? limits.defaultContextLength, 512, limits.maxContextLength),
    ),
  };
}

export function loadCustomPersonas() {
  try {
    const raw = window.localStorage.getItem(CUSTOM_PERSONAS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidPersona) : [];
  } catch {
    return [];
  }
}

export function saveCustomPersonas(personas) {
  try {
    window.localStorage.setItem(CUSTOM_PERSONAS_KEY, JSON.stringify(personas));
  } catch {
    // Ignore storage quota errors.
  }
}

export function isValidPersona(item) {
  return (
    item &&
    typeof item === 'object' &&
    typeof item.id === 'string' &&
    item.id.trim().length > 0 &&
    typeof item.name === 'string' &&
    item.name.trim().length > 0 &&
    typeof item.systemPrompt === 'string' &&
    item.systemPrompt.trim().length > 0
  );
}

export function parseImportedPersonas(jsonText) {
  const parsed = JSON.parse(jsonText);
  const list = Array.isArray(parsed) ? parsed : [parsed];
  const valid = list
    .filter(isValidPersona)
    .map((p) => ({
      id: p.id.startsWith('custom-') ? p.id : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: p.name.trim().slice(0, 60),
      description: String(p.description || 'Custom imported persona.').trim().slice(0, 160),
      systemPrompt: p.systemPrompt.trim().slice(0, 4000),
      templates: Array.isArray(p.templates)
        ? p.templates.filter((t) => typeof t === 'string' && t.trim()).slice(0, 8)
        : [],
      builtIn: false,
    }));

  if (!valid.length) {
    throw new Error('No valid personas found. Each entry needs id, name, and systemPrompt.');
  }
  return valid;
}

export function loadSavedPresets() {
  try {
    const raw = window.localStorage.getItem(PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((p) => p && typeof p.name === 'string') : [];
  } catch {
    return [];
  }
}

export function saveSavedPresets(presets) {
  try {
    window.localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota errors.
  }
}
