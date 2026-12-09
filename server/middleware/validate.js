import { ApiError } from "../utils/ApiError.js";

/**
 * Validate req.body (or part) against a Zod schema.
 *   validateBody(schema)              — validates req.body
 *   validate(schema, "query")         — validates req.query
 *   validate(schema, "params")         — validates req.params
 */
export function validateBody(schema) {
  return validate(schema, "body");
}

export function validate(schema, source = "body") {
  return (req, _res, next) => {
    const data = req[source];
    const result = schema.safeParse(data);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }));
      return next(ApiError.badRequest("Validation failed", details));
    }
    req[source] = result.data;
    next();
  };
}
