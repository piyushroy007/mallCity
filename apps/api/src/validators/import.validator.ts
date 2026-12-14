import Joi from 'joi';

export const importTemplateSchema = Joi.object({
  params: Joi.object({
    mallId: Joi.string().trim().min(1).required(),
  }).required(),
  query: Joi.object({
    format: Joi.string().valid('csv', 'xlsx').default('xlsx').optional(),
  }).optional(),
});

export const importUploadSchema = Joi.object({
  params: Joi.object({
    mallId: Joi.string().trim().min(1).required(),
  }).required(),
});
