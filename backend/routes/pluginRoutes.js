import { Router } from 'express';
import {
  listPlugins,
  searchApprovedFolder,
  setPluginEnabled,
} from '../plugins/pluginManager.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({ plugins: listPlugins() });
});

router.patch('/:id', (req, res) => {
  const updated = setPluginEnabled(req.params.id, req.body?.enabled);
  if (!updated) return res.status(404).json({ error: 'Plugin not found.' });
  res.json(updated);
});

router.post('/search-files', (req, res) => {
  try {
    const result = searchApprovedFolder(req.body?.query || '');
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'File search failed.' });
  }
});

export default router;
