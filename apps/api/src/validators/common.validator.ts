import Joi from 'joi';

export const geoPointSchema = Joi.object({
  type: Joi.string().valid('Point').required(),
  coordinates: Joi.array()
    .ordered(
      Joi.number().min(-180).max(180).required(),
      Joi.number().min(-90).max(90).required(),
    )
    .length(2)
    .required(),
});

export const slugRule = Joi.string()
  .trim()
  .lowercase()
  .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const addressDetailsSchema = Joi.object({
  street: Joi.string().required().trim(),
  locality: Joi.string().optional().trim().allow(''),
  postalCode: Joi.string().optional().trim().allow(''),
});

export const contactSchema = Joi.object({
  phone: Joi.string().optional().trim().allow(''),
  email: Joi.string().email().optional().trim().allow(''),
  website: Joi.string().uri({ scheme: ['http', 'https'] }).optional().trim().allow(''),
});

export const verificationSchema = Joi.object({
  source: Joi.string().optional().trim().allow(''),
  verifiedBy: Joi.string().optional().trim().allow(''),
  lastVerifiedAt: Joi.date().optional(),
  reviewDueAt: Joi.date().optional(),
});
