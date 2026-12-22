-- A project's contract and its state (ADR 046, ADR 047). The contracted
-- capacity stays in its column and is read as part of the contract, so each
-- project keeps the value it has. A project from before is active, and its
-- contract has no kind yet.

ALTER TABLE project
    ADD COLUMN contract_kind text CHECK (contract_kind IN ('TENDER', 'PPA', 'CAPTIVE')),
    ADD COLUMN state         text NOT NULL DEFAULT 'ACTIVE' CHECK (state IN ('ACTIVE', 'ARCHIVED', 'DELETED')),
    -- Since when the project is archived or deleted.
    ADD COLUMN state_since   timestamptz,
    ADD CONSTRAINT project_state_since_check CHECK ((state = 'ACTIVE') = (state_since IS NULL));

-- Lists page newest first within a tenant and a state.
DROP INDEX project_tenant_id;
CREATE INDEX project_tenant_id ON project (tenant_id, state, id DESC);
