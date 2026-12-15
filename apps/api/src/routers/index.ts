import { Router } from 'express';
import authRouter from './auth.router';
import cityRouter from './city.router';
import mallRouter from './mall.router';
import shopRouter from './shop.router';
import categoryRouter from './category.router';
import brandRouter from './brand.router';
import logRouter from './log.router';
import auditLogRouter from './audit-log.router';
import importRouter from './import.router';
import adminOpsRouter from './admin-ops.router';
import healthRouter from './health.router';
import searchRouter from './search.router';

const router = Router();

// API V1 Routes
router.use('/v1/auth', authRouter);
router.use('/v1/admin', authRouter); // backward compatibility alias for auth
router.use('/v1/admin', adminOpsRouter);
router.use('/v1/city', cityRouter);
router.use('/v1/cities', cityRouter);
router.use('/v1/mall', mallRouter);
router.use('/v1/malls', mallRouter);
router.use('/v1/shop', shopRouter);
router.use('/v1/shops', shopRouter);
router.use('/v1/category', categoryRouter);
router.use('/v1/categories', categoryRouter);
router.use('/v1/brand', brandRouter);
router.use('/v1/brands', brandRouter);
router.use('/v1/shared/malls', mallRouter);
router.use('/v1/shared/shops', shopRouter);
router.use('/v1/logs', logRouter);
router.use('/v1/audit-logs', auditLogRouter);
router.use('/v1/audit-log', auditLogRouter);
router.use('/v1/imports', importRouter);
router.use('/v1/search', searchRouter);
router.use('/v1/health', healthRouter);
router.use('/health', healthRouter);

export default router;
