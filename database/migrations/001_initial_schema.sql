-- =========================================
-- RELAYFORGE
-- Migration: 001_initial_schema
-- Description: Initial project and endpoint
-- tables.
-- =========================================

CREATE TABLE IF NOT EXISTS projects(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT projects_name_not_empty
        CHECK (LENGTH(TRIM(name))>0)
        --since this is last line no constraint after this so need to add a comma after this line
);

CREATE TABLE IF NOT EXISTS endpoints(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL,
    url TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    --EVERY ENDPOINT MUST BELONG TO AN EXISTING PROJECT
    CONSTRAINT fk_endpoints_project
        FOREIGN KEY (project_id)
        REFERENCES projects(id)
        ON DELETE CASCADE,

    --PREVENT EMPTY ENDPOINT URLS
    CONSTRAINT endpoint_url_not_empty
        CHECK (LENGTH(TRIM(url))>0),
        --remember to add a comma after this line since there is another constraint after this

    --PREVENT DUPLICATE URLS INSIDE THE SAME PROJECT
    CONSTRAINT unique_project_endpoint
        UNIQUE(project_id,url) 
);