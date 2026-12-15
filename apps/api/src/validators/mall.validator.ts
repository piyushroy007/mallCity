import Joi from 'joi';
import { CATALOG_STATUSES, MAX_PAGE_LIMIT } from '@mallcity/shared';
import {
  addressDetailsSchema,
  contactSchema,
  exceptionsSchema,
  geoPointSchema,
  openingHoursSchema,
  slugRule,
  verificationSchema,
} from './common.validator';

const floorItemSchema = Joi.object({
  code: Joi.string().required().trim().uppercase(),
  name: Joi.string().required().trim(),
  order: Joi.number().integer().required(),
});

const statusValues = Object.values(CATALOG_STATUSES);
const venueValues = ['MALL', 'SHOPPING_COMPLEX', 'HIGH_STREET', 'MARKET'];
const coverageValues = ['unknown', 'partial', 'verified'];

export const listMallsSchema = Joi.object({
  query: Joi.object({
    cityId: Joi.string().optional().trim().allow(''),
    city: Joi.string().optional().trim().allow(''),
    cityCode: Joi.number().integer().optional(),
    q: Joi.string().optional().trim().allow(''),
    status: Joi.string().valid(...statusValues).optional(),
    sort: Joi.string().valid('name', 'stores').optional(),
    openNow: Joi.boolean().optional(),
    at: Joi.date().iso().optional(),
    includeUnpublished: Joi.boolean().optional(),
    page: Joi.number().integer().min(1).optional(),
    limit: Joi.number().integer().min(1).max(MAX_PAGE_LIMIT).optional(),
  }).optional(),
});

export const createMallSchema = Joi.object({
  body: Joi.object({
    name: Joi.string().required().trim(),
    slug: slugRule.optional(),
    cityId: Joi.string().optional().trim().allow(''),
    city: Joi.string().optional().trim().allow(''),
    cityCode: Joi.number().integer().optional(),
    description: Joi.string().required(),
    noOffloor: Joi.number().integer().min(1).optional(),
    floors: Joi.array().items(floorItemSchema).min(1).optional(),
    address: Joi.string().optional().trim().allow(''),
    addressDetails: addressDetailsSchema.optional(),
    location: geoPointSchema.optional(),
    contact: contactSchema.optional(),
    website: Joi.string().uri({ scheme: ['http', 'https'] }).optional().trim().allow(''),
    mallImg: Joi.string().optional().allow(''),
    images: Joi.array().items(Joi.string().trim().min(1)).optional(),
    venueType: Joi.string().valid(...venueValues).optional(),
    facilities: Joi.array().items(Joi.string().trim().min(1)).optional(),
    status: Joi.string().valid(...statusValues).optional(),
    closureReason: Joi.string().optional().trim().allow(''),
    reopenAt: Joi.date().optional(),
    verification: verificationSchema.optional(),
    coverage: Joi.string().valid(...coverageValues).optional(),
    openingHours: openingHoursSchema.optional(),
    exceptions: exceptionsSchema.optional(),
  })
    .or('cityId', 'city', 'cityCode')
    .or('noOffloor', 'floors')
    .or('address', 'addressDetails')
    .required(),
});

const updateMallBodyFields = {
  name: Joi.string().optional().trim(),
  slug: slugRule.optional(),
  cityId: Joi.string().optional().trim().allow(''),
  city: Joi.string().optional().trim().allow(''),
  cityCode: Joi.number().integer().optional(),
  description: Joi.string().optional(),
  noOffloor: Joi.number().integer().min(1).optional(),
  floors: Joi.array().items(floorItemSchema).min(1).optional(),
  address: Joi.string().optional().trim(),
  addressDetails: addressDetailsSchema.optional(),
  location: geoPointSchema.allow(null).optional(),
  contact: contactSchema.optional(),
  website: Joi.string().uri({ scheme: ['http', 'https'] }).optional().trim().allow(''),
  mallImg: Joi.string().optional().allow(''),
  images: Joi.array().items(Joi.string().trim().min(1)).optional(),
  venueType: Joi.string().valid(...venueValues).optional(),
  facilities: Joi.array().items(Joi.string().trim().min(1)).optional(),
  status: Joi.string().valid(...statusValues).optional(),
  closureReason: Joi.string().optional().trim().allow('', null),
  reopenAt: Joi.date().allow(null).optional(),
  verification: verificationSchema.optional(),
  coverage: Joi.string().valid(...coverageValues).optional(),
  openingHours: openingHoursSchema.optional(),
  exceptions: exceptionsSchema.optional(),
};

export const updateMallSchema = Joi.object({
  params: Joi.object({
    mallId: Joi.string().required(),
  }).required(),
  body: Joi.when('$hasFile', {
    is: true,
    then: Joi.object(updateMallBodyFields).min(0),
    otherwise: Joi.object(updateMallBodyFields).min(1),
  }).required(),
});

export const mallParamSchema = Joi.object({
  params: Joi.object({
    mallId: Joi.string().trim().min(1).required(),
  }).required(),
});

export const getMallOverviewSchema = Joi.object({
  params: Joi.object({
    mallId: Joi.string().trim().min(1).required(),
  }).required(),
  query: Joi.object({
    cityId: Joi.string().optional().trim().allow(''),
    city: Joi.string().optional().trim().allow(''),
    cityCode: Joi.number().integer().optional(),
    at: Joi.date().iso().optional(),
    includeUnpublished: Joi.boolean().optional(),
  }).optional(),
});
