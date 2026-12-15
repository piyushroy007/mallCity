import Joi from 'joi';
import { ANALYTICS_EVENT_TYPES } from '@mallcity/shared';

export const ingestLogSchema = Joi.object({
  body: Joi.object({
    level: Joi.string().valid('info', 'warn', 'error').optional(),
    message: Joi.string().trim().min(1).max(4000).required(),
    timestamp: Joi.string().isoDate().optional(),
  }).required(),
});

export const analyticsEventSchema = Joi.object({
  body: Joi.object({
    eventType: Joi.string()
      .valid(...ANALYTICS_EVENT_TYPES)
      .required(),
    citySlug: Joi.string().trim().max(120).optional(),
    entityType: Joi.string().valid('City', 'Mall', 'Shop', 'Brand', 'Category').optional(),
    entityId: Joi.string().trim().max(120).optional(),
  })
    .unknown(false)
    .required(),
});
