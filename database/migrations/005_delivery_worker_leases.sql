
-- =========================================
-- RELAYFORGE
-- Migration: 005_delivery_worker_leases
-- Description: Worker ownership and leases
-- =========================================


-- 1. Add worker ownership columns.

ALTER TABLE deliveries

ADD COLUMN locked_at TIMESTAMPTZ,

ADD COLUMN locked_by TEXT,

ADD COLUMN lease_expires_at TIMESTAMPTZ;


-- 2. A processing job must have a complete lease.
-- Non-processing jobs must not retain a lease.

ALTER TABLE deliveries

ADD CONSTRAINT deliveries_lease_state_valid

CHECK (

    (
        status = 'processing'

        AND locked_at IS NOT NULL

        AND locked_by IS NOT NULL

        AND LENGTH(TRIM(locked_by)) > 0

        AND lease_expires_at IS NOT NULL
    )

    OR

    (
        status <> 'processing'

        AND locked_at IS NULL

        AND locked_by IS NULL

        AND lease_expires_at IS NULL
    )
);


-- 3. Index expired processing jobs for recovery.

CREATE INDEX idx_deliveries_expired_processing

ON deliveries(lease_expires_at)

WHERE status = 'processing';
