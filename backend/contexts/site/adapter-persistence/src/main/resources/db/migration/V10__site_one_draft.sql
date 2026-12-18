-- A project has at most 1 change in progress (ADR 043). A project that has
-- several drafts keeps the 1 that changed last; the others are discarded, and
-- can still be read. updated_at and updated_by stay: they name the last change
-- that a person made.
UPDATE site_import AS draft
SET state = 'DISCARDED', version = version + 1
WHERE state = 'DRAFT'
  AND EXISTS (
      SELECT 1
      FROM site_import AS newer
      WHERE newer.project_id = draft.project_id
        AND newer.state = 'DRAFT'
        AND (newer.updated_at, newer.id) > (draft.updated_at, draft.id));

-- Holds the limit for 2 starts at the same moment.
CREATE UNIQUE INDEX site_import_one_draft ON site_import (project_id) WHERE state = 'DRAFT';
