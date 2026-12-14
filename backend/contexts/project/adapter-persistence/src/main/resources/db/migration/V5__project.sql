-- The project context: a tenant's projects (ADR 030). version counts the
-- changes and guards concurrent ones (ADR 031). No foreign key to tenant:
-- contexts share no tables, and the CHECK refuses the nil tenant that
-- Hibernate writes when no tenant is in scope.

CREATE TABLE project (
    id                          uuid        PRIMARY KEY,
    tenant_id                   uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    name                        text        NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
    description                 text        CHECK (length(description) BETWEEN 1 AND 1000),
    notes                       text        CHECK (length(notes) BETWEEN 1 AND 10000),
    contracted_capacity_ac_w    double precision CHECK (contracted_capacity_ac_w > 0),
    version                     bigint      NOT NULL DEFAULT 0,
    created_at                  timestamptz NOT NULL,
    created_by                  uuid        NOT NULL,
    updated_at                  timestamptz NOT NULL,
    updated_by                  uuid        NOT NULL
);

-- Lists page newest first within a tenant.
CREATE INDEX project_tenant_id ON project (tenant_id, id DESC);
