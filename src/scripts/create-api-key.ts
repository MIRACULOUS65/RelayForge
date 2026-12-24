import {
  createHash,
  randomBytes,
} from "node:crypto";

import { pool } from "../config/database.js";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const main = async (): Promise<void> => {
  try {
    const projectId = process.argv[2];

    const name =
      process.argv.slice(3).join(" ").trim() ||
      "Local development";

    if (!projectId || !UUID_PATTERN.test(projectId)) {
      throw new Error(
        "Usage: npm run keys:create -- <PROJECT_UUID> [KEY_NAME]"
      );
    }

    if (name.length > 100) {
      throw new Error("API key name cannot exceed 100 characters");
    }

    // Generate a public key identifier.
    const keyId = randomBytes(12).toString("hex");

    // Generate a 256-bit secret.
    const secret = randomBytes(32).toString("base64url");

    // Construct the complete API key.
    const apiKey = `rf_live_${keyId}.${secret}`;

    // Hash only the secret before storing it.
    const keyHash = createHash("sha256")
      .update(secret, "utf8")
      .digest("hex");

    // Insert the key only if the project exists.
    const result = await pool.query<{ id: string }>(
      `
        INSERT INTO api_keys (
          project_id,
          name,
          key_id,
          key_hash
        )

        SELECT
          id,
          $2,
          $3,
          $4

        FROM projects

        WHERE id = $1

        RETURNING id
      `,
      [projectId, name, keyId, keyHash]
    );

    if (!result.rows[0]) {
      throw new Error("Project not found");
    }

    console.log("\nAPI key created successfully!\n");

    console.log("Key name:", name);
    console.log("Key ID:", keyId);

    console.log("\nYour API key (shown only once):\n");

    console.log(apiKey);

    console.log(
      "\nSave this key securely. It cannot be recovered from the database."
    );
  } catch (error) {
    console.error(
      "API key generation failed:",
      error instanceof Error ? error.message : error
    );

    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

void main();