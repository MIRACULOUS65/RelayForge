import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

import { AppError } from "../utils/app-error.js";

// Check whether the error contains a PostgreSQL error code.
const isDatabaseError = (
  error: unknown
): error is { code: string } => {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  );
};

export const errorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  _next
) => {
  // Handle our custom application errors.
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: {
        message: error.message,
      },
    });

    return;
  }

  // Handle Zod validation errors.
  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        message: "Validation failed",
        details: error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
    });

    return;
  }

  // Handle malformed JSON request bodies.
  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.parse.failed"
  ) {
    res.status(400).json({
      error: {
        message: "Invalid JSON request body",
      },
    });

    return;
  }

  // Handle request bodies exceeding the configured size limit.
  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.too.large"
  ) {
    res.status(413).json({
      error: {
        message: "Request body is too large",
      },
    });

    return;
  }

  // Handle known PostgreSQL errors.
  if (isDatabaseError(error)) {
    if (error.code === "23505") {
      res.status(409).json({
        error: {
          message: "This resource already exists",
        },
      });

      return;
    }

    if (error.code === "23503") {
      res.status(404).json({
        error: {
          message: "Referenced resource does not exist",
        },
      });

      return;
    }

    if (error.code === "23514" || error.code === "23502") {
      res.status(400).json({
        error: {
          message: "Database constraint violation",
        },
      });

      return;
    }
  }

  // Unexpected internal errors.
  console.error("Unexpected application error:", error);

  res.status(500).json({
    error: {
      message: "Internal server error",
    },
  });
};