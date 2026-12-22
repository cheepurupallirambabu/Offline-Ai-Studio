import { Router } from 'express';
import {
  chat,
  deleteModel,
  embed,
  getStatus,
  listModels,
  pullModel,
  showModel,
  unloadModel,
} from '../controllers/ollamaController.js';

const router = Router();

router.get('/status', getStatus);
router.get('/models', listModels);
router.post('/show', showModel);
router.post('/pull', pullModel);
router.delete('/models/{*name}', deleteModel);
router.post('/unload', unloadModel);
router.post('/chat', chat);
router.post('/embed', embed);

export default router;
