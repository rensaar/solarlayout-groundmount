-- The tenancy context: the local read-only copy of Clerk's users,
-- organisations (tenants) and memberships (ADR 009, ADR 028). Clerk is the
-- source of truth; idp_ref holds the Clerk ID each row maps to (ADR 010).
-- tenant and user_account are global; membership is tenant-owned.

CREATE TABLE tenant (
    id          uuid        PRIMARY KEY,
    idp_ref     text        NOT NULL UNIQUE CHECK (idp_ref LIKE 'org\_%'),
    name        text        NOT NULL,
    created_at  timestamptz NOT NULL,
    created_by  uuid        NOT NULL,
    updated_at  timestamptz NOT NULL,
    updated_by  uuid        NOT NULL
);

CREATE TABLE user_account (
    id          uuid        PRIMARY KEY,
    idp_ref     text        NOT NULL UNIQUE CHECK (idp_ref LIKE 'user\_%'),
    email       text        NOT NULL,
    name        text,
    created_at  timestamptz NOT NULL,
    created_by  uuid        NOT NULL,
    updated_at  timestamptz NOT NULL,
    updated_by  uuid        NOT NULL
);

CREATE TABLE membership (
    id          uuid        PRIMARY KEY,
    tenant_id   uuid        NOT NULL REFERENCES tenant (id),
    user_id     uuid        NOT NULL REFERENCES user_account (id),
    role        text        NOT NULL CHECK (role IN ('admin', 'member', 'viewer')),
    created_at  timestamptz NOT NULL,
    created_by  uuid        NOT NULL,
    updated_at  timestamptz NOT NULL,
    updated_by  uuid        NOT NULL,
    UNIQUE (tenant_id, user_id)
);

CREATE INDEX membership_user_id ON membership (user_id);
