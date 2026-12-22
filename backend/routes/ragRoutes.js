import { Router } from 'express';
import {
  addRagDocument,
  createRagCollection,
  deleteRagCollection,
  deleteRagDocument,
  listRagCollections,
  listRagDocuments,
  queryRagChunks,
  updateRagCollection,
} from '../database/store.js';

const router = Router();

router.get('/collections', async (_req, res) => {
  try {
    res.json({ collections: await listRagCollections() });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to list collections.' });
  }
});

router.post('/collections', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Collection name is required.' });
  try {
    const col = await createRagCollection({
      name,
      description: req.body?.description || '',
      embeddingModel: req.body?.embeddingModel || null,
    });
    res.status(201).json(col);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to create collection.' });
  }
});

router.patch('/collections/:id', async (req, res) => {
  try {
    const updated = await updateRagCollection(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Collection not found.' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to update collection.' });
  }
});

router.delete('/collections/:id', async (req, res) => {
  try {
    res.json(await deleteRagCollection(req.params.id));
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to delete collection.' });
  }
});

router.get('/collections/:id/documents', async (req, res) => {
  try {
    res.json({ documents: await listRagDocuments(req.params.id) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to list documents.' });
  }
});

router.post('/collections/:id/documents', async (req, res) => {
  const { filename, fileType, sizeBytes, embeddingModel, chunks } = req.body || {};
  if (!filename || !Array.isArray(chunks) || chunks.length === 0) {
    return res.status(400).json({ error: 'filename and non-empty chunks array are required.' });
  }
  try {
    const doc = await addRagDocument({
      collectionId: req.params.id,
      filename,
      fileType: fileType || 'txt',
      sizeBytes: Number(sizeBytes || 0),
      embeddingModel: embeddingModel || null,
      chunks,
    });
    res.status(201).json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to store indexed document.' });
  }
});

router.delete('/documents/:docId', async (req, res) => {
  try {
    res.json(await deleteRagDocument(req.params.docId));
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to delete document.' });
  }
});

router.post('/query', async (req, res) => {
  const { collectionIds, queryEmbedding = null, queryText = '', topK = 4, minScore = 0.2 } = req.body || {};
  if (!Array.isArray(collectionIds) || collectionIds.length === 0) {
    return res.status(400).json({ error: 'collectionIds must be a non-empty array.' });
  }
  try {
    const citations = await queryRagChunks({
      collectionIds,
      queryEmbedding,
      queryText: String(queryText || ''),
      topK: Math.max(1, Math.min(12, Number(topK) || 4)),
      minScore: Number(minScore) || 0.2,
    });
    res.json({ citations });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to query knowledge base.' });
  }
});

export default router;
