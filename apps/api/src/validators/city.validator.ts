import Joi from 'joi';
import { isValidIanaTimezone } from '@mallcity/shared';

const geoPointSchema = Joi.object({
  type: Joi.string().valid('Point').required(),
  coordinates: Joi.array()
    .ordered(
      Joi.number().min(-180).max(180).required(),
      Joi.number().min(-90).max(90).required(),
    )
    .length(2)
    .required(),
});

const timezoneRule = Joi.string()
  .trim()
  .custom((value: string, helpers) => {
    if (!isValidIanaTimezone(value)) {
      return helpers.message({ custom: 'timezone must be a valid IANA timezone identifier' });
    }
    return value;
  });

const slugRule = Joi.string()
  .trim()
  .lowercase()
  .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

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
