import express from "express";

import { pool } from "./config/database.js";

import projectRoutes from "./routes/project.routes.js";
import endpointRoutes from "./routes/endpoint.routes.js";

import { AppError } from "./utils/app-error.js";
import { errorHandler } from "./middleware/error-handler.js";

const app = express();

// Middleware to parse JSON request bodies.
app.use(express.json());

// Health check.
app.get("/health", async (_req, res) => {
  const result = await pool.query(
    "SELECT NOW() AS database_time"
  );

  res.status(200).json({
    status: "ok",
    service: "RelayForge API",
    database: "connected",
    databaseTime: result.rows[0].database_time,
  });
});

// Project APIs.
app.use("/v1/projects", projectRoutes);

// Endpoint APIs.
app.use("/v1/endpoints", endpointRoutes);

// Handle unknown routes.
app.use((req, _res, next) => {
  next(
    new AppError(
      404,
      `Route ${req.method} ${req.originalUrl} not found`
    )
  );
});

// Centralized error handler must be registered last.
app.use(errorHandler);

export default app;