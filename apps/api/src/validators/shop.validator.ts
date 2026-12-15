import Joi from 'joi';
import { AUDIENCE_CODES, CATALOG_STATUSES, MAX_PAGE_LIMIT } from '@mallcity/shared';
import {
  contactSchema,
  exceptionsSchema,
  openingHoursSchema,
  slugRule,
  verificationSchema,
} from './common.validator';

const objectIdHexRule = Joi.string().trim().pattern(/^[0-9a-fA-F]{24}$/);
const stringOrStringArray = Joi.alternatives().try(
  Joi.string().trim(),
  Joi.array().items(Joi.string().trim()),
);

const offeringSchema = Joi.object({
  categoryId: Joi.string().required().trim(),
  categorySlug: Joi.string().optional().trim().lowercase(),
  categoryName: Joi.string().optional().trim(),
  audiences: Joi.array()
    .items(Joi.string().trim().uppercase().valid(...AUDIENCE_CODES))
    .default([]),
});

const statusValues = Object.values(CATALOG_STATUSES);

export const listShopsSchema = Joi.object({
  params: Joi.object({
    mallId: Joi.string().optional().trim().allow(''),
  }).optional(),
  query: Joi.object({
    mallId: Joi.string().optional().trim().allow(''),
    mallName: Joi.string().optional().trim().allow(''),
    cityId: Joi.string().optional().trim().allow(''),
    city: Joi.string().optional().trim().allow(''),
    brandId: Joi.string().optional().trim().allow(''),
    floor: stringOrStringArray.optional(),
    floorNo: stringOrStringArray.optional(),
    category: stringOrStringArray.optional(),
    shopType: stringOrStringArray.optional(),
    audience: stringOrStringArray.optional(),
    cuisine: stringOrStringArray.optional(),
    q: Joi.string().optional().trim().allow(''),
    status: Joi.string().valid(...statusValues).optional(),
    openNow: Joi.boolean().optional(),
    at: Joi.date().iso().optional(),
    includeUnpublished: Joi.boolean().optional(),
    page: Joi.number().integer().min(1).optional(),
    limit: Joi.number().integer().min(1).max(MAX_PAGE_LIMIT).optional(),
  }).optional(),
});

export const createShopSchema = Joi.object({
  body: Joi.object({
    name: Joi.string().required().trim(),
    slug: slugRule.optional(),
    cityId: Joi.string().optional().trim().allow(''),
    city: Joi.string().optional().trim().allow(''),
    mallName: Joi.string().optional().trim().allow(''),
    mallId: Joi.string().optional().trim().allow(''),
    brandId: objectIdHexRule.optional().allow('', null),
    externalKey: Joi.string().optional().trim().allow(''),
    shopNumber: Joi.string().optional().trim().allow(''),
    floorCodes: Joi.array().items(Joi.string().trim().min(1)).min(1).optional(),
    zone: Joi.string().optional().trim().allow(''),
    description: Joi.string().required(),
    shopType: Joi.string().optional().trim().allow(''),
    offerings: Joi.array().items(offeringSchema).optional(),
    cuisineIds: Joi.array().items(Joi.string().trim().min(1)).optional(),
    floorNo: Joi.string().optional().trim().allow(''),
    address: Joi.string().optional().allow(''),
    contactNumber: Joi.string().optional().allow(''),
    contact: contactSchema.optional(),
    shopImg: Joi.string().optional().allow(''),
    images: Joi.array().items(Joi.string().trim().min(1)).optional(),
    status: Joi.string().valid(...statusValues).optional(),
    closureReason: Joi.string().optional().trim().allow(''),
    reopenAt: Joi.date().optional(),
    verification: verificationSchema.optional(),
    hoursMode: Joi.string().valid('INHERIT', 'OVERRIDE').optional(),
    openingHours: openingHoursSchema.optional(),
    exceptions: exceptionsSchema.optional(),
  })
    .or('mallId', 'mallName')
    .or('floorNo', 'floorCodes')
    .or('shopType', 'offerings')
    .required(),
});

const updateShopBodyFields = {
  name: Joi.string().optional().trim(),
  slug: slugRule.optional(),
  cityId: Joi.string().optional().trim().allow(''),
  city: Joi.string().optional().trim().allow(''),
  mallName: Joi.string().optional().trim().allow(''),
  mallId: Joi.string().optional().trim().allow(''),
  brandId: objectIdHexRule.allow(null, '').optional(),
  externalKey: Joi.string().optional().trim().allow('', null),
  shopNumber: Joi.string().optional().trim().allow('', null),
  floorCodes: Joi.array().items(Joi.string().trim().min(1)).min(1).optional(),
  zone: Joi.string().optional().trim().allow('', null),
  description: Joi.string().optional(),
  shopType: Joi.string().optional().trim(),
  offerings: Joi.array().items(offeringSchema).optional(),
  cuisineIds: Joi.array().items(Joi.string().trim().min(1)).optional(),
  floorNo: Joi.string().optional().trim(),
  address: Joi.string().optional().allow('', null),
  contactNumber: Joi.string().optional().allow('', null),
  contact: contactSchema.optional(),
  shopImg: Joi.string().optional().allow(''),
  images: Joi.array().items(Joi.string().trim().min(1)).optional(),
  status: Joi.string().valid(...statusValues).optional(),
  closureReason: Joi.string().optional().trim().allow('', null),
  reopenAt: Joi.date().allow(null).optional(),
  verification: verificationSchema.optional(),
  hoursMode: Joi.string().valid('INHERIT', 'OVERRIDE').optional(),
  openingHours: openingHoursSchema.optional(),
  exceptions: exceptionsSchema.optional(),
};

export const updateShopSchema = Joi.object({
  params: Joi.object({
    shopId: Joi.string().required(),
  }).required(),
  body: Joi.when('$hasFile', {
    is: true,
    then: Joi.object(updateShopBodyFields).min(0),
    otherwise: Joi.object(updateShopBodyFields).min(1),
  }).required(),
});

export const getShopDetailSchema = Joi.object({
  params: Joi.object({
    shopId: Joi.string().trim().min(1).required(),
  }).required(),
  query: Joi.object({
    mallId: Joi.string().optional().trim().allow(''),
    at: Joi.date().iso().optional(),
    includeUnpublished: Joi.boolean().optional(),
  }).optional(),
});

export const shopParamSchema = Joi.object({
  params: Joi.object({
    shopId: Joi.string().trim().min(1).required(),
  }).required(),
});
