import { ApiError } from "../utils/ApiError.js";
import { config } from "../config/env.js";

/**
 * Central error handler. Converts ApiError to a structured response and
 * normalises Mongoose/JWT errors into appropriate status codes.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let details = err.details;

  // Mongoose validation
  if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Validation failed";
    details = Object.values(err.errors).map((e) => ({
      path: e.path,
      message: e.message,
    }));
  }

  // Duplicate key
  if (err.code === 11000) {
    statusCode = 409;
    message = "A record with this value already exists";
    details = err.keyValue;
  }

  // Bad ObjectId
  if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  if (statusCode >= 500) {
    console.error("[error]", err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { details } : {}),
    ...(config.isProd ? {} : { stack: err.stack }),
  });
}

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}
