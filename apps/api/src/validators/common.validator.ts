import Joi from 'joi';
import {
  validateDatedExceptions,
  validateWeeklySchedule,
  WEEKDAYS,
} from '@mallcity/shared';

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

const timeIntervalSchema = Joi.object({
  open: Joi.string().required().trim().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
  close: Joi.string().required().trim().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endsNextDay: Joi.boolean().optional(),
});

const weekdayScheduleItemSchema = Joi.object({
  day: Joi.string().valid(...WEEKDAYS).required(),
  isClosed: Joi.boolean().optional(),
  intervals: Joi.array().items(timeIntervalSchema).default([]),
});

const datedExceptionItemSchema = Joi.object({
  date: Joi.string().required().trim().pattern(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/),
  isClosed: Joi.boolean().optional(),
  intervals: Joi.array().items(timeIntervalSchema).optional(),
  reason: Joi.string().optional().trim().allow(''),
});

export const openingHoursSchema = Joi.array()
  .items(weekdayScheduleItemSchema)
  .custom((value, helpers) => {
    const errors = validateWeeklySchedule(value);
    if (errors.length > 0) {
      return helpers.message({ custom: errors.join('; ') });
    }
    return value;
  });

export const exceptionsSchema = Joi.array()
  .items(datedExceptionItemSchema)
  .custom((value, helpers) => {
    const errors = validateDatedExceptions(value);
    if (errors.length > 0) {
      return helpers.message({ custom: errors.join('; ') });
    }
    return value;
  });
