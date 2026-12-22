import { Router } from 'express';
import { getPrivacySummary, wipeAllData } from '../database/store.js';

const router = Router();

router.get('/summary', async (_req, res) => {
  try {
    res.json(await getPrivacySummary());
  } catch (error) {
    res.status(500).json({ error: error.message || 'Unable to inspect database.' });
  }
});

router.post('/wipe', async (req, res) => {
  if (req.body?.confirm !== 'DELETE_ALL_DATA') {
    return res.status(400).json({
      error: 'Explicit confirmation token "DELETE_ALL_DATA" is required.',
    });
  }
  try {
    res.json(await wipeAllData());
  } catch (error) {
    res.status(500).json({ error: error.message || 'Database wipe failed.' });
  }
});

export default router;
