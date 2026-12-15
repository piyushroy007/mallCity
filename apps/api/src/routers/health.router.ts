import { Router } from 'express';
import * as healthController from '../controllers/health.controller';

const router = Router();

router.get('/', healthController.getHealth);
router.get('/ready', healthController.getReadiness);

export default router;
