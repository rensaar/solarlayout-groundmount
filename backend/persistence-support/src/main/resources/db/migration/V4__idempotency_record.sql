-- The first response to each create sent with an Idempotency-Key, per
-- user within a tenant (ADR 031). A row with no status is a request still running. Rows
-- expire after 24 hours; an expired key is claimed again.

CREATE TABLE idempotency_record (
    id               uuid        PRIMARY KEY,
    tenant_id        uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    idempotency_key  text        NOT NULL CHECK (length(idempotency_key) BETWEEN 1 AND 255),
    fingerprint      text        NOT NULL,
    expires_at       timestamptz NOT NULL,
    status           integer,
    content_type     text,
    location         text,
    etag             text,
    body             text,
    created_at       timestamptz NOT NULL,
    created_by       uuid        NOT NULL,
    updated_at       timestamptz NOT NULL,
    updated_by       uuid        NOT NULL,
    UNIQUE (tenant_id, created_by, idempotency_key)
);

CREATE INDEX idempotency_record_expires_at ON idempotency_record (expires_at);
