import Joi from 'joi';

export const createMallSchema = Joi.object({
  body: Joi.object({
    name: Joi.string().required().trim(),
    cityId: Joi.string().optional().trim().allow(''),
    city: Joi.string().optional().trim().allow(''),
    cityCode: Joi.number().integer().optional(),
    description: Joi.string().required(),
    noOffloor: Joi.number().integer().min(1).required(),
    address: Joi.string().required(),
    mallImg: Joi.string().optional().allow(''),
  })
    .or('cityId', 'city', 'cityCode')
    .required(),
});
