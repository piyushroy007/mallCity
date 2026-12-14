import Joi from 'joi';
import { slugRule } from './common.validator';

const websiteRule = Joi.string().uri({ scheme: ['http', 'https'] }).trim().allow('');
const objectIdHexRule = Joi.string().trim().pattern(/^[0-9a-fA-F]{24}$/);

export const listBrandsSchema = Joi.object({
  query: Joi.object({
    q: Joi.string().optional().trim().allow(''),
    includeInactive: Joi.boolean().optional(),
  }).optional(),
});

export const createBrandSchema = Joi.object({
  body: Joi.object({
    name: Joi.string().required().trim(),
    slug: slugRule.optional(),
    aliases: Joi.array().items(Joi.string().trim().min(1)).optional(),
    logo: Joi.string().optional().trim().allow(''),
    description: Joi.string().optional().trim().allow(''),
    website: websiteRule.optional(),
    defaultCategoryIds: Joi.array().items(objectIdHexRule).optional(),
    isActive: Joi.boolean().optional(),
  }).required(),
});

export const updateBrandSchema = Joi.object({
  params: Joi.object({
    brandId: Joi.string().required(),
  }).required(),
  body: Joi.object({
    name: Joi.string().optional().trim(),
    slug: slugRule.optional(),
    aliases: Joi.array().items(Joi.string().trim().min(1)).optional(),
    logo: Joi.string().optional().trim().allow('', null),
    description: Joi.string().optional().trim().allow('', null),
    website: websiteRule.allow(null).optional(),
    defaultCategoryIds: Joi.array().items(objectIdHexRule).optional(),
    isActive: Joi.boolean().optional(),
  })
    .min(1)
    .required(),
});

export const brandParamSchema = Joi.object({
  params: Joi.object({
    brandId: Joi.string().trim().min(1).required(),
  }).required(),
});
