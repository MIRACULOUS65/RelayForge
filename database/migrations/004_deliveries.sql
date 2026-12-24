
-- =========================================
-- RELAYFORGE
-- Migration: 004_deliveries
-- Description: Delivery job creation
-- =========================================


CREATE TABLE deliveries (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    event_id UUID NOT NULL,

    endpoint_id UUID NOT NULL,

    status TEXT NOT NULL DEFAULT 'pending',

    available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),


    -- Every delivery belongs to an event.
    CONSTRAINT fk_deliveries_event

        FOREIGN KEY (event_id)

        REFERENCES events(id)

        ON DELETE CASCADE,


    -- Every delivery belongs to an existing endpoint.
    -- Keep endpoint history rather than cascading its deletion.
    CONSTRAINT fk_deliveries_endpoint

        FOREIGN KEY (endpoint_id)

        REFERENCES endpoints(id),


    -- Allowed delivery lifecycle states.
    CONSTRAINT deliveries_status_valid

        CHECK (
            status IN (
                'pending',
                'processing',
                'succeeded',
                'failed'
            )
        ),


    -- One event should have only one delivery
    -- record per endpoint.
    CONSTRAINT unique_event_endpoint

        UNIQUE (event_id, endpoint_id)

);


-- Index for future background worker polling.
-- Workers will process pending deliveries whose
-- available_at timestamp is due.
CREATE INDEX idx_deliveries_pending_queue

ON deliveries(available_at, created_at, id)

WHERE status = 'pending';
