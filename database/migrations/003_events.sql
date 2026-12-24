-- =========================================
-- RELAYFORGE
-- Migration: 003_events
-- Description: Event ingestion and storage
-- =========================================

CREATE TABLE events (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    project_id UUID NOT NULL,

    event_type TEXT NOT NULL,

    payload JSONB NOT NULL,

    idempotency_key TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),


    -- Every event belongs to a project.
    CONSTRAINT fk_events_project

        FOREIGN KEY (project_id)

        REFERENCES projects(id)

        ON DELETE CASCADE,


    -- Event type must follow our naming convention.
    CONSTRAINT events_type_valid

        CHECK (
            event_type ~ '^[a-z][a-z0-9._-]{0,199}$'
        ),


    -- Event payload must be a JSON object.
    CONSTRAINT events_payload_object

        CHECK (
            jsonb_typeof(payload) = 'object'
        ),


    -- Idempotency keys must be valid and bounded.
    CONSTRAINT events_idempotency_key_valid

        CHECK (
            idempotency_key IS NULL
            OR idempotency_key ~ '^[A-Za-z0-9._:-]{1,255}$'
        ),


    -- The same project cannot reuse an idempotency key.
    CONSTRAINT unique_project_idempotency_key

        UNIQUE (project_id, idempotency_key)

);


-- Efficient retrieval of events belonging to a project.
CREATE INDEX idx_events_project_created_at

ON events(project_id, created_at DESC, id DESC);