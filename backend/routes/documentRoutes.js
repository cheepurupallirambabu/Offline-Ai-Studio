import { Router } from 'express';
import { generateDocument } from '../controllers/documentController.js';

const router = Router();
router.post('/generate', generateDocument);

export default router;
