import Joi from 'joi';

export const createShopSchema = Joi.object({
  body: Joi.object({
    name: Joi.string().required().trim(),
    cityId: Joi.string().optional().trim().allow(''),
    city: Joi.string().optional().trim().allow(''),
    mallName: Joi.string().optional().trim().allow(''),
    mallId: Joi.string().optional().trim().allow(''),
    description: Joi.string().required(),
    shopType: Joi.string().required().trim(),
    floorNo: Joi.string().required().trim(),
    address: Joi.string().optional().allow(''),
    contactNumber: Joi.string().optional().allow(''),
    rating: Joi.number().min(0).max(5).optional(),
    shopImg: Joi.string().optional().allow(''),
  })
    .or('mallId', 'mallName')
    .required(),
});
