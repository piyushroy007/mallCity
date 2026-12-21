/**
 * Preserve ISO timestamp strings and Joi-coerced Date instances from validated query params.
 */
export function parseDateQueryParam(value: unknown): string | Date | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  if (typeof value === 'string') {
    return value;
  }
  return undefined;
}
