import { Router } from 'express';
import {
  createOneTimePairingToken,
  getLanAddresses,
  listPairedDevices,
  readEncryptedSyncEnvelope,
  redeemPairingToken,
  revokePairedDevice,
  saveEncryptedSyncEnvelope,
} from '../services/pairingService.js';
import { requireLoopbackOnly } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/status', (_req, res) => {
  const port = Number(process.env.PORT || 3001);
  res.json({
    lanHostEnabled: process.env.ENABLE_LAN_HOST === 'true',
    port,
    addresses: getLanAddresses(port),
    pairedDeviceCount: listPairedDevices().filter((d) => !d.revoked).length,
  });
});

router.post('/token', requireLoopbackOnly, async (_req, res) => {
  try {
    const port = Number(process.env.PORT || 3001);
    const created = await createOneTimePairingToken(port);
    res.json(created);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not generate pairing token.' });
  }
});

router.post('/redeem', (req, res) => {
  const { token, deviceName } = req.body || {};
  if (!token || typeof token !== 'string') {
    return res.status(400).json({ error: 'One-time pairing token is required.' });
  }
  try {
    const result = redeemPairingToken(token, deviceName || 'Remote Device');
    res.json(result);
  } catch (err) {
    res.status(401).json({ error: err.message || 'Pairing failed.' });
  }
});

router.get('/devices', requireLoopbackOnly, (_req, res) => {
  res.json({ devices: listPairedDevices() });
});

router.delete('/devices/:id', requireLoopbackOnly, (req, res) => {
  res.json(revokePairedDevice(req.params.id));
});

router.post('/sync/push', (req, res) => {
  const { envelope } = req.body || {};
  if (!envelope || envelope.encrypted !== true || typeof envelope.ciphertext !== 'string') {
    return res.status(400).json({
      error: 'Sync only accepts end-to-end encrypted AES-GCM envelopes.',
    });
  }
  try {
    res.json(saveEncryptedSyncEnvelope(envelope));
  } catch (err) {
    res.status(500).json({ error: err.message || 'Sync push failed.' });
  }
});

router.get('/sync/pull', (_req, res) => {
  try {
    const stored = readEncryptedSyncEnvelope();
    res.json(stored || { envelope: null, updatedAt: null });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Sync pull failed.' });
  }
});

export default router;
