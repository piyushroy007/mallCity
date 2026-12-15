import Joi from 'joi';
import { AUDIENCE_CODES, MAX_PAGE_LIMIT } from '@mallcity/shared';

const stringOrArray = Joi.alternatives().try(
  Joi.string().trim(),
  Joi.array().items(Joi.string().trim()),
);

export const intentSearchSchema = Joi.object({
  query: Joi.object({
    q: Joi.string().optional().trim().allow(''),
    city: Joi.string().optional().trim().allow(''),
    cityId: Joi.string().optional().trim().allow(''),
    category: stringOrArray.optional(),
    audience: Joi.alternatives()
      .try(
        Joi.string().trim().uppercase().valid(...AUDIENCE_CODES, 'ALL'),
        Joi.array().items(Joi.string().trim().uppercase().valid(...AUDIENCE_CODES)),
      )
      .optional(),
    brand: stringOrArray.optional(),
    onlyMatches: Joi.boolean().optional(),
    openNow: Joi.boolean().optional(),
    at: Joi.date().iso().optional(),
    page: Joi.number().integer().min(1).optional(),
    limit: Joi.number().integer().min(1).max(MAX_PAGE_LIMIT).optional(),
  }).optional(),
});
