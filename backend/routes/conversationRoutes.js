import { Router } from 'express';
import {
  deleteConversation,
  exportAllConversations,
  getConversation,
  importConversations,
  listConversations,
  purgeOlderThanDays,
  updateConversationMeta,
  upsertConversation,
} from '../database/store.js';

const router = Router();
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,100}$/;

function validId(id) {
  return typeof id === 'string' && VALID_ID_RE.test(id);
}

router.get('/', async (req, res) => {
  try {
    const items = await listConversations({
      q: String(req.query.q || ''),
      folder: String(req.query.folder || ''),
      tag: String(req.query.tag || ''),
      pinned: req.query.pinned === 'true',
      favorite: req.query.favorite === 'true',
    });
    res.json({ conversations: items });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to list conversations.' });
  }
});

router.get('/workspace/export', async (_req, res) => {
  try {
    const conversations = await exportAllConversations();
    res.json({ version: 1, exportedAt: new Date().toISOString(), conversations });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to export workspace.' });
  }
});

router.post('/workspace/import', async (req, res) => {
  const { conversations, mode = 'merge' } = req.body || {};
  if (!Array.isArray(conversations)) {
    return res.status(400).json({ error: 'conversations must be an array.' });
  }
  try {
    const result = await importConversations(conversations, mode === 'replace' ? 'replace' : 'merge');
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to import workspace.' });
  }
});

router.post('/purge', async (req, res) => {
  const maxAgeDays = Number(req.body?.maxAgeDays);
  if (!Number.isFinite(maxAgeDays) || maxAgeDays <= 0) {
    return res.status(400).json({ error: 'maxAgeDays must be a positive number.' });
  }
  try {
    res.json(await purgeOlderThanDays(maxAgeDays));
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to purge old conversations.' });
  }
});

router.get('/:id', async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid conversation ID.' });
  }
  try {
    const conv = await getConversation(req.params.id);
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    res.json(conv);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to load conversation.' });
  }
});

router.put('/:id', async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid conversation ID.' });
  }
  try {
    const saved = await upsertConversation({ ...req.body, id: req.params.id });
    res.json(saved);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to save conversation.' });
  }
});

router.patch('/:id', async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid conversation ID.' });
  }
  try {
    const updated = await updateConversationMeta(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Conversation not found.' });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to update conversation.' });
  }
});

router.delete('/:id', async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid conversation ID.' });
  }
  try {
    const result = await deleteConversation(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to delete conversation.' });
  }
});

export default router;
