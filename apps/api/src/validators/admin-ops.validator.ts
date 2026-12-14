import Joi from 'joi';

export const verifyEntitySchema = Joi.object({
  params: Joi.object({
    entityType: Joi.string().valid('Mall', 'Shop').required(),
    entityId: Joi.string().trim().min(1).required(),
  }).required(),
  body: Joi.object({
    source: Joi.string().trim().min(2).required(),
    verifiedBy: Joi.string().trim().optional().allow(''),
    reviewDueAt: Joi.date().iso().optional(),
  }).required(),
});

export const verificationReportSchema = Joi.object({
  query: Joi.object({
    city: Joi.string().trim().optional().allow(''),
  }).optional(),
});
