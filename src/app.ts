import express from "express";

import { pool } from "./config/database.js";
import eventRoutes from "./routes/event.routes.js";
import projectRoutes from "./routes/project.routes.js";
import endpointRoutes from "./routes/endpoint.routes.js";

import { authenticateApiKey } from "./middleware/authenticate-api-key.js";

import { AppError } from "./utils/app-error.js";
import { errorHandler } from "./middleware/error-handler.js";

const app = express();

// Parse incoming JSON.
app.use(express.json({
  limit: "100kb",
}));

// Public health check.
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

// All API routes below /v1 require authentication.
app.use("/v1", authenticateApiKey);

// Public health check is above this section.

// All API routes require authentication.
app.use("/v1", authenticateApiKey);

// Protected project routes.
app.use("/v1/projects", projectRoutes);

// Protected endpoint routes.
app.use("/v1/endpoints", endpointRoutes);

// Protected event routes.
app.use("/v1/events", eventRoutes);

// Unknown route handler.
app.use((req, _res, next) => {
  next(
    new AppError(
      404,
      `Route ${req.method} ${req.originalUrl} not found`
    )
  );
});

// Centralized error handler.

app.use(errorHandler);

export default app;