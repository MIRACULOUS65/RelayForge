-- =========================================
-- RELAYFORGE
-- Migration: 002_api_keys
-- Description: API key storage
-- =========================================

CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    project_id UUID NOT NULL,

    name TEXT NOT NULL,

    key_id TEXT NOT NULL UNIQUE,

    key_hash TEXT NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    expires_at TIMESTAMPTZ,

    revoked_at TIMESTAMPTZ,

    -- API key must belong to an existing project.
    CONSTRAINT fk_api_keys_project
        FOREIGN KEY (project_id)
        REFERENCES projects(id)
        ON DELETE CASCADE,

    -- Key name cannot be empty.
    CONSTRAINT api_keys_name_not_empty
        CHECK (
            LENGTH(TRIM(name)) BETWEEN 1 AND 100
        ),

    -- Key ID must be 24 hexadecimal characters.
    CONSTRAINT api_keys_key_id_format
        CHECK (
            key_id ~ '^[0-9a-f]{24}$'
        ),

    -- SHA-256 hash must be 64 hexadecimal characters.
    CONSTRAINT api_keys_key_hash_format
        CHECK (
            key_hash ~ '^[0-9a-f]{64}$'
        )
);


-- Find API keys belonging to a particular project.
CREATE INDEX idx_api_keys_project_id
ON api_keys(project_id);