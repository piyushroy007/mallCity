import { Router } from 'express';
import * as searchController from '../controllers/search.controller';
import { validate } from '../middlewares/validate.middleware';
import { intentSearchSchema } from '../validators/search.validator';

const router = Router();

router.get('/', validate(intentSearchSchema), searchController.searchCatalog);

export default router;
