import { Router } from 'express';
import * as cityController from '../controllers/city.controller';
import * as mallController from '../controllers/mall.controller';
import * as brandController from '../controllers/brand.controller';
import { validate } from '../middlewares/validate.middleware';
import {
  createCitySchema,
  listCitiesSchema,
  updateCitySchema,
} from '../validators/city.validator';
import { verifyToken, requireRole } from '../middlewares/auth.middleware';
import { USER_ROLES } from '@mallcity/shared';

const router = Router();

router.get('/', validate(listCitiesSchema), cityController.getAllCities);
router.post('/', verifyToken, requireRole(USER_ROLES.ADMIN), validate(createCitySchema), cityController.createCity);

router.get('/indianCities', cityController.getIndianCities);
router.get('/indianCities/state/:state', cityController.getIndianCitiesByState);
router.get('/indianCities/district/:district', cityController.getIndianCitiesByDistrict);

router.get('/:cityId/malls', mallController.getMallsByCity);
router.get('/:cityId/brands/:brandSlug/shops', brandController.getCityBrandBranches);
router.get('/:cityId', cityController.getOneCity);
router.put('/:cityId', verifyToken, requireRole(USER_ROLES.ADMIN), validate(updateCitySchema), cityController.updateCity);
router.patch('/:cityId', verifyToken, requireRole(USER_ROLES.ADMIN), validate(updateCitySchema), cityController.updateCity);

export default router;
