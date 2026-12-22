-- A site can be removed, and it and its revisions are kept (ADR 049). A project
-- has at most 1 site that is not removed.
ALTER TABLE site
    ADD COLUMN state text NOT NULL DEFAULT 'ACTIVE' CHECK (state IN ('ACTIVE', 'REMOVED'));
ALTER TABLE site
    ALTER COLUMN state DROP DEFAULT;

-- Holds the limit for 2 confirmations at the same moment.
ALTER TABLE site
    DROP CONSTRAINT site_project_id_key;
CREATE UNIQUE INDEX site_one_active ON site (project_id) WHERE state = 'ACTIVE';
