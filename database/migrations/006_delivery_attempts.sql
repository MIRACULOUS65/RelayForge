
-- =========================================
-- RELAYFORGE
-- Migration: 006_delivery_attempts
-- Description: HTTP delivery attempt history
-- =========================================


-- 1. Extend the delivery record.

ALTER TABLE deliveries

ADD COLUMN attempt_count INTEGER NOT NULL DEFAULT 0,

ADD COLUMN last_attempt_at TIMESTAMPTZ,

ADD COLUMN completed_at TIMESTAMPTZ;


-- 2. Allow endpoint deactivation to cancel
-- delivery jobs that haven't been processed.

ALTER TABLE deliveries

DROP CONSTRAINT deliveries_status_valid;


ALTER TABLE deliveries

ADD CONSTRAINT deliveries_status_valid

CHECK (
    status IN (
        'pending',
        'processing',
        'succeeded',
        'failed',
        'cancelled'
    )
);


-- 3. Validate the attempt counter.

ALTER TABLE deliveries

ADD CONSTRAINT deliveries_attempt_count_valid

CHECK (attempt_count >= 0);


-- 4. Create attempt history.

CREATE TABLE delivery_attempts (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    delivery_id UUID NOT NULL,

    attempt_number INTEGER NOT NULL,

    request_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    response_received_at TIMESTAMPTZ,

    duration_ms INTEGER,

    http_status_code SMALLINT,

    response_body TEXT,

    error_message TEXT,


    CONSTRAINT fk_delivery_attempts_delivery

        FOREIGN KEY (delivery_id)

        REFERENCES deliveries(id)

        ON DELETE CASCADE,


    CONSTRAINT delivery_attempt_number_valid

        CHECK (attempt_number > 0),


    CONSTRAINT delivery_attempt_http_status_valid

        CHECK (
            http_status_code IS NULL
            OR http_status_code BETWEEN 100 AND 599
        ),


    CONSTRAINT delivery_attempt_duration_valid

        CHECK (
            duration_ms IS NULL
            OR duration_ms >= 0
        ),


    CONSTRAINT delivery_attempt_response_size_valid

        CHECK (
            response_body IS NULL
            OR OCTET_LENGTH(response_body) <= 4096
        ),


    CONSTRAINT delivery_attempt_error_size_valid

        CHECK (
            error_message IS NULL
            OR LENGTH(error_message) <= 1000
        ),


    CONSTRAINT unique_delivery_attempt_number

        UNIQUE (delivery_id, attempt_number)

);


-- 5. Efficiently retrieve the history of a delivery.

CREATE INDEX idx_delivery_attempts_delivery_id

ON delivery_attempts(delivery_id, attempt_number DESC);
