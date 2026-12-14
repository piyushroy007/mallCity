import { Router } from 'express';
import * as logController from '../controllers/log.controller';
import { validate } from '../middlewares/validate.middleware';
import { ingestLogSchema } from '../validators/log.validator';

const router = Router();

router.post('/', validate(ingestLogSchema), logController.ingestLog);

export default router;
