import { ApiError } from '../utils/ApiError.js';

/** Validates and replaces req.body (or req.query values) using a zod schema. */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const fields = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || '_';
      fields[key] ??= issue.message;
    }
    return next(ApiError.badRequest('Please correct the highlighted fields', fields));
  }
  if (source === 'body') req.body = result.data;
  else req.validated = result.data; // req.query is read-only in Express 5
  next();
};
