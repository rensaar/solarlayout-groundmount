-- The audit log and the transactional outbox (architecture, "Audit and
-- events"; ADR 028). Both are written in the transaction of each change.
-- Both are global: each row names its tenant, which a staff action on
-- another tenant cannot take from the caller's scope.

CREATE TABLE audit_log (
    id               uuid        PRIMARY KEY,
    occurred_at      timestamptz NOT NULL,
    tenant_id        uuid,
    actor_id         uuid,
    impersonator_id  uuid,
    action           text        NOT NULL,
    target_type      text        NOT NULL,
    target_id        text        NOT NULL,
    details          jsonb       NOT NULL
);

CREATE INDEX audit_log_tenant_occurred_at ON audit_log (tenant_id, occurred_at);

-- Append-only: no row of the audit log is ever changed or removed.
CREATE FUNCTION audit_log_append_only() RETURNS trigger
    LANGUAGE plpgsql AS
$$
BEGIN
    RAISE EXCEPTION 'The audit log is append-only';
END;
$$;

CREATE TRIGGER audit_log_append_only
    BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_log
    FOR EACH STATEMENT EXECUTE FUNCTION audit_log_append_only();

-- Events waiting for the relay (phase 6), which sets published_at.
CREATE TABLE outbox (
    id            uuid        PRIMARY KEY,
    occurred_at   timestamptz NOT NULL,
    tenant_id     uuid,
    event_type    text        NOT NULL,
    payload       jsonb       NOT NULL,
    published_at  timestamptz
);

CREATE INDEX outbox_unpublished ON outbox (occurred_at) WHERE published_at IS NULL;
