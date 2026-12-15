import Joi from 'joi';
import { CATALOG_STATUSES, isValidIanaTimezone, MAX_PAGE_LIMIT } from '@mallcity/shared';
import { geoPointSchema, slugRule } from './common.validator';

const statusValues = Object.values(CATALOG_STATUSES);

const timezoneRule = Joi.string()
  .trim()
  .custom((value: string, helpers) => {
    if (!isValidIanaTimezone(value)) {
      return helpers.message({ custom: 'timezone must be a valid IANA timezone identifier' });
    }
    return value;
  });

export const listCitiesSchema = Joi.object({
  query: Joi.object({
    q: Joi.string().optional().trim().allow(''),
    countryCode: Joi.string().optional().trim().uppercase().length(2),
    state: Joi.string().optional().trim().allow(''),
    includeInactive: Joi.boolean().optional(),
  }).optional(),
});

export const createCitySchema = Joi.object({
  body: Joi.object({
    name: Joi.string().required().trim(),
    displayName: Joi.string().optional().trim().allow(''),
    aliases: Joi.array().items(Joi.string().trim().min(1)).optional(),
    slug: slugRule.optional(),
    cityCode: Joi.number().integer().required(),
    state: Joi.string().required().trim(),
    countryCode: Joi.string().optional().trim().uppercase().length(2),
    timezone: timezoneRule.optional(),
    center: geoPointSchema.optional(),
    isActive: Joi.boolean().optional(),
  }).required(),
});

export const updateCitySchema = Joi.object({
  params: Joi.object({
    cityId: Joi.string().required(),
  }).required(),
  body: Joi.object({
    name: Joi.string().optional().trim(),
    displayName: Joi.string().optional().trim().allow(''),
    aliases: Joi.array().items(Joi.string().trim().min(1)).optional(),
    slug: slugRule.optional(),
    cityCode: Joi.number().integer().optional(),
    state: Joi.string().optional().trim(),
    countryCode: Joi.string().optional().trim().uppercase().length(2),
    timezone: timezoneRule.optional(),
    center: geoPointSchema.allow(null).optional(),
    isActive: Joi.boolean().optional(),
  })
    .min(1)
    .required(),
});

export const getCitySchema = Joi.object({
  params: Joi.object({
    cityId: Joi.string().trim().min(1).required(),
  }).required(),
});

export const indianStateSchema = Joi.object({
  params: Joi.object({
    state: Joi.string().trim().min(1).max(120).required(),
  }).required(),
});

export const indianDistrictSchema = Joi.object({
  params: Joi.object({
    district: Joi.string().trim().min(1).max(120).required(),
  }).required(),
});

export const getCityMallsSchema = Joi.object({
  params: Joi.object({
    cityId: Joi.string().trim().min(1).required(),
  }).required(),
  query: Joi.object({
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

export const getCityBrandBranchesSchema = Joi.object({
  params: Joi.object({
    cityId: Joi.string().trim().min(1).required(),
    brandSlug: Joi.string().trim().min(1).required(),
  }).required(),
});
