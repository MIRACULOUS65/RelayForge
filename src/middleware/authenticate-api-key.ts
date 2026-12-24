import {
  createHash,
  timingSafeEqual,
} from "node:crypto";

import type {
  RequestHandler,
  Response,
} from "express";

import * as apiKeyRepository from "../repositories/api-key.repository.js";

// Send the same response for missing, malformed,
// unknown, expired and revoked credentials.
const sendUnauthorized = (res: Response): void => {
  res.setHeader("WWW-Authenticate", "Bearer");

  res.status(401).json({
    error: {
      message: "Missing or invalid API key",
    },
  });
};

export const authenticateApiKey: RequestHandler = async (
  req,
  res,
  next
) => {
  // 1. Read the Authorization header.
  const authorization = req.get("authorization");

  if (!authorization) {
    sendUnauthorized(res);
    return;
  }

  // 2. Parse the Bearer token.
  const parts = authorization.trim().split(/\s+/);

  if (
    parts.length !== 2 ||
    parts[0].toLowerCase() !== "bearer"
  ) {
    sendUnauthorized(res);
    return;
  }

  const token = parts[1];

  // 3. Extract the key ID and secret.
  const match = /^rf_live_([a-f0-9]{24})\.([A-Za-z0-9_-]{43})$/.exec(
    token
  );

  if (!match) {
    sendUnauthorized(res);
    return;
  }

  const keyId = match[1];
  const secret = match[2];

  // 4. Retrieve the usable API key record.
  const apiKey =
    await apiKeyRepository.findUsableApiKeyByKeyId(keyId);

  if (!apiKey) {
    sendUnauthorized(res);
    return;
  }

  // 5. Hash the supplied secret.
  const providedHash = createHash("sha256")
    .update(secret, "utf8")
    .digest();

  // 6. Convert the stored hexadecimal hash into a Buffer.
  const storedHash = Buffer.from(apiKey.key_hash, "hex");

  // 7. Compare hashes using a constant-time comparison.
  if (
    storedHash.length !== providedHash.length ||
    !timingSafeEqual(storedHash, providedHash)
  ) {
    sendUnauthorized(res);
    return;
  }

  // 8. Attach authenticated identity to the request.
  req.auth = {
    apiKeyId: apiKey.id,
    projectId: apiKey.project_id,
  };

  // 9. Authentication succeeded.
  next();
};