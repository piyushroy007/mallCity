import Joi from 'joi';

export const listAuditLogsSchema = Joi.object({
  query: Joi.object({
    entityType: Joi.string()
      .valid('City', 'Mall', 'Category', 'Brand', 'Shop', 'Import', 'User')
      .optional(),
    entityId: Joi.string().trim().optional().allow(''),
    action: Joi.string()
      .valid(
        'CREATE',
        'UPDATE',
        'ARCHIVE',
        'RESTORE',
        'PUBLISH',
        'TEMP_CLOSE',
        'REOPEN',
        'MOVE',
        'IMPORT_COMMIT',
        'CATEGORY_RETIRE',
      )
      .optional(),
    q: Joi.string().trim().optional().allow(''),
    limit: Joi.number().integer().min(1).max(200).optional(),
  }).optional(),
});
