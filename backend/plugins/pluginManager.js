import fs from 'node:fs';
import path from 'node:path';

/**
 * Versioned plugin manifest registry with explicit permission scopes.
 * No arbitrary shell/code execution is permitted.
 */
const BUILT_IN_PLUGINS = [
  {
    manifestVersion: 1,
    id: 'core-math-units',
    name: 'Math & Unit Tools',
    version: '1.0.0',
    description: 'Safe recursive-descent calculator and local unit conversion.',
    permissions: ['tools.compute'],
    enabled: true,
  },
  {
    manifestVersion: 1,
    id: 'core-rag-search',
    name: 'Knowledge Base Search',
    version: '1.0.0',
    description: 'Allows chat and workflows to query indexed RAG collections.',
    permissions: ['rag.read'],
    enabled: true,
  },
  {
    manifestVersion: 1,
    id: 'core-approved-files',
    name: 'Approved Folder Search',
    version: '1.0.0',
    description: 'Read-only search restricted strictly to APPROVED_SEARCH_FOLDER with user confirmation.',
    permissions: ['files.read_approved'],
    enabled: true,
  },
];

const state = new Map(BUILT_IN_PLUGINS.map((p) => [p.id, { ...p }]));

export function listPlugins() {
  return [...state.values()];
}

export function setPluginEnabled(id, enabled) {
  const existing = state.get(id);
  if (!existing) return null;
  const updated = { ...existing, enabled: Boolean(enabled) };
  state.set(id, updated);
  return updated;
}

export function searchApprovedFolder(query = '') {
  const plugin = state.get('core-approved-files');
  if (!plugin?.enabled) {
    throw new Error('Approved Folder Search plugin is disabled.');
  }

  const configured = (process.env.APPROVED_SEARCH_FOLDER || '').trim();
  if (!configured) {
    throw new Error(
      'APPROVED_SEARCH_FOLDER is not configured in .env. Set it to a dedicated folder to enable safe file search.',
    );
  }

  const root = path.resolve(configured);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new Error('Configured APPROVED_SEARCH_FOLDER does not exist or is not a directory.');
  }

  const needle = String(query || '').trim().toLowerCase();
  if (!needle) throw new Error('Search query cannot be empty.');

  const results = [];
  const entries = fs.readdirSync(root, { withFileTypes: true }).slice(0, 200);
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const full = path.resolve(root, entry.name);
    // Strict containment check prevents traversal/symlinks escaping approved root.
    if (!full.startsWith(root + path.sep)) continue;

    const ext = path.extname(entry.name).toLowerCase();
    let snippet = '';
    let matched = entry.name.toLowerCase().includes(needle);
    if (['.txt', '.md', '.csv', '.json'].includes(ext)) {
      const stat = fs.statSync(full);
      if (stat.size <= 512 * 1024) {
        const text = fs.readFileSync(full, 'utf8');
        const idx = text.toLowerCase().indexOf(needle);
        if (idx !== -1) {
          matched = true;
          snippet = text.slice(Math.max(0, idx - 60), idx + 120).replace(/\s+/g, ' ').trim();
        }
      }
    }

    if (matched) {
      results.push({ filename: entry.name, snippet: snippet || '(filename match)' });
    }
    if (results.length >= 20) break;
  }

  return { folder: path.basename(root), query: needle, matches: results };
}
