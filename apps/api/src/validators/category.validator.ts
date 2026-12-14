import Joi from 'joi';
import { slugRule } from './common.validator';

export const listCategoriesSchema = Joi.object({
  query: Joi.object({
    q: Joi.string().optional().trim().allow(''),
    parentId: Joi.string().optional().trim().allow('', 'null'),
    includeInactive: Joi.boolean().optional(),
    tree: Joi.boolean().optional(),
  }).optional(),
});

export const createCategorySchema = Joi.object({
  body: Joi.object({
    name: Joi.string().required().trim(),
    slug: slugRule.optional(),
    aliases: Joi.array().items(Joi.string().trim().min(1)).optional(),
    parentId: Joi.string().trim().allow(null, '').optional(),
    icon: Joi.string().optional().trim().allow(''),
    isActive: Joi.boolean().optional(),
  }).required(),
});

export const updateCategorySchema = Joi.object({
  params: Joi.object({
    categoryId: Joi.string().required(),
  }).required(),
  body: Joi.object({
    name: Joi.string().optional().trim(),
    slug: slugRule.optional(),
    aliases: Joi.array().items(Joi.string().trim().min(1)).optional(),
    parentId: Joi.string().trim().allow(null, '').optional(),
    icon: Joi.string().optional().trim().allow('', null),
    isActive: Joi.boolean().optional(),
    reassignToCategoryId: Joi.string().optional().trim(),
  })
    .min(1)
    .required(),
});

export const retireCategorySchema = Joi.object({
  params: Joi.object({
    categoryId: Joi.string().required(),
  }).required(),
  body: Joi.object({
    reassignToCategoryId: Joi.string().optional().trim(),
  }).optional(),
});

export const categoryParamSchema = Joi.object({
  params: Joi.object({
    categoryId: Joi.string().trim().min(1).required(),
  }).required(),
});
