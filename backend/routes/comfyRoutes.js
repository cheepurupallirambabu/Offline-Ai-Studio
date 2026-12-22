import { Router } from 'express';
import {
  getComfyStatus,
  interruptComfy,
  queueAndWaitComfyImage,
} from '../services/comfyService.js';
import {
  deleteCatalogItem,
  downloadCatalogItem,
  getCatalogItem,
  getComfyInstallStatus,
  launchComfyPortable,
} from '../services/comfyInstallerService.js';
import { requireLoopbackOnly } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/status', async (_req, res) => {
  res.json(await getComfyStatus());
});

router.get('/catalog', (_req, res) => {
  try {
    res.json(getComfyInstallStatus());
  } catch (err) {
    res.status(500).json({ error: err.message || 'Unable to inspect ComfyUI install directory.' });
  }
});

router.post('/download', requireLoopbackOnly, async (req, res) => {
  const itemId = String(req.body?.itemId || '');
  const item = getCatalogItem(itemId);
  if (!item) {
    return res.status(400).json({ error: 'Invalid or disallowed ComfyUI/Stable Diffusion itemId.' });
  }

  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });

  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const writeLine = (obj) => {
    if (!res.writableEnded) res.write(`${JSON.stringify(obj)}\n`);
  };

  try {
    await downloadCatalogItem(itemId, {
      signal: controller.signal,
      onProgress: writeLine,
    });
    if (!res.writableEnded) res.end();
  } catch (err) {
    writeLine({ error: err.message || 'Download failed.' });
    if (!res.writableEnded) res.end();
  }
});

router.delete('/files/:itemId', requireLoopbackOnly, (req, res) => {
  try {
    res.json(deleteCatalogItem(req.params.itemId));
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not remove file.' });
  }
});

router.post('/launch', requireLoopbackOnly, async (req, res) => {
  try {
    const mode = req.body?.mode === 'cpu' ? 'cpu' : 'gpu';
    res.json(await launchComfyPortable({ mode }));
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not launch ComfyUI.' });
  }
});

router.post('/generate', async (req, res) => {
  const { prompt, negativePrompt, steps, cfg, width, height, seed, checkpoint } = req.body || {};
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'Prompt is required.' });
  }

  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const result = await queueAndWaitComfyImage(
      { prompt: prompt.trim(), negativePrompt, steps, cfg, width, height, seed, checkpoint },
      { signal: controller.signal },
    );
    res.json(result);
  } catch (error) {
    const msg = error.message || 'Image generation failed.';
    const isUnreachable = /not reachable/i.test(msg);
    const isMissingSetup = /no stable diffusion checkpoint/i.test(msg);
    res.status(isUnreachable ? 503 : isMissingSetup ? 400 : 500).json({
      error: msg,
    });
  }
});

router.post('/interrupt', async (_req, res) => {
  try {
    res.json(await interruptComfy());
  } catch {
    res.status(503).json({ error: 'ComfyUI is not reachable.' });
  }
});

export default router;
