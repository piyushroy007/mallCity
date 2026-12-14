import Joi from 'joi';

export const ingestLogSchema = Joi.object({
  body: Joi.object({
    level: Joi.string().valid('info', 'warn', 'error').optional(),
    message: Joi.string().trim().min(1).max(4000).required(),
    timestamp: Joi.string().isoDate().optional(),
  }).required(),
});
