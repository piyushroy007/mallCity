import { Router } from 'express';
import { getRobotsTxt, getSitemapXml, handleSeoRequest } from '../controllers/seo.controller';

const router = Router();

router.get('/robots.txt', getRobotsTxt);
router.get('/sitemap.xml', getSitemapXml);
router.get('*', handleSeoRequest);

export default router;
