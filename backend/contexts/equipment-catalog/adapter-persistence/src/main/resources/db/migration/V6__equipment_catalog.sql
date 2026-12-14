-- The equipment catalog (ADR 032): PV modules and inverters, each with
-- numbered revisions that never change (ADR 017). The global catalog, kept by
-- platform staff, has its own tables with no tenant; a tenant's items carry
-- tenant_id, which Hibernate fills and filters. The CHECK refuses the nil
-- tenant that Hibernate writes when no tenant is in scope. Quantities are SI.
-- copied_from keeps the ID of the global item a copy came from. It has no
-- foreign key: the copy holds its own revision and needs nothing from it.

-- Pv modules of the global catalog.

CREATE TABLE global_pv_module (
    id               uuid        PRIMARY KEY,
    archived_at      timestamptz,
    version          bigint      NOT NULL DEFAULT 0,
    created_at       timestamptz NOT NULL,
    created_by       uuid        NOT NULL,
    updated_at       timestamptz NOT NULL,
    updated_by       uuid        NOT NULL
);

CREATE INDEX global_pv_module_in_use ON global_pv_module (id DESC) WHERE archived_at IS NULL;

CREATE TABLE global_pv_module_revision (
    item_id          uuid        NOT NULL REFERENCES global_pv_module (id),
    number           integer     NOT NULL CHECK (number >= 1),
    manufacturer     text        NOT NULL CHECK (length(manufacturer) BETWEEN 1 AND 120),
    model            text        NOT NULL CHECK (length(model) BETWEEN 1 AND 120),
    technology       text        NOT NULL CHECK (length(technology) BETWEEN 1 AND 120),
    cells_in_series  integer     NOT NULL CHECK (cells_in_series > 0),
    cells_in_parallel integer    NOT NULL CHECK (cells_in_parallel > 0),
    bifaciality      double precision CHECK (bifaciality > 0 AND bifaciality <= 1),
    nominal_power_w  double precision NOT NULL CHECK (nominal_power_w > 0),
    short_circuit_current_a double precision NOT NULL CHECK (short_circuit_current_a > 0),
    open_circuit_voltage_v double precision NOT NULL CHECK (open_circuit_voltage_v > 0),
    max_power_current_a double precision NOT NULL CHECK (max_power_current_a > 0),
    max_power_voltage_v double precision NOT NULL CHECK (max_power_voltage_v > 0),
    isc_coefficient_a_per_k double precision NOT NULL,
    voc_coefficient_v_per_k double precision,
    pmax_coefficient_per_k double precision NOT NULL,
    width_m          double precision NOT NULL CHECK (width_m > 0),
    length_m         double precision NOT NULL CHECK (length_m > 0),
    weight_kg        double precision CHECK (weight_kg > 0),
    max_system_voltage_v double precision CHECK (max_system_voltage_v > 0),
    file_key         text        NOT NULL CHECK (length(file_key) BETWEEN 1 AND 400),
    file_name        text        NOT NULL CHECK (length(file_name) BETWEEN 1 AND 255),
    file_size_bytes  bigint      NOT NULL CHECK (file_size_bytes > 0),
    file_sha256      text        NOT NULL CHECK (file_sha256 ~ '^[0-9a-f]{64}$'),
    created_at       timestamptz NOT NULL,
    created_by       uuid        NOT NULL,
    PRIMARY KEY (item_id, number)
);

-- A tenant's pv modules.

CREATE TABLE pv_module (
    id               uuid        PRIMARY KEY,
    tenant_id        uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    copied_from      uuid,
    archived_at      timestamptz,
    version          bigint      NOT NULL DEFAULT 0,
    created_at       timestamptz NOT NULL,
    created_by       uuid        NOT NULL,
    updated_at       timestamptz NOT NULL,
    updated_by       uuid        NOT NULL
);

CREATE INDEX pv_module_in_use ON pv_module (tenant_id, id DESC) WHERE archived_at IS NULL;

CREATE TABLE pv_module_revision (
    tenant_id        uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    item_id          uuid        NOT NULL REFERENCES pv_module (id),
    number           integer     NOT NULL CHECK (number >= 1),
    manufacturer     text        NOT NULL CHECK (length(manufacturer) BETWEEN 1 AND 120),
    model            text        NOT NULL CHECK (length(model) BETWEEN 1 AND 120),
    technology       text        NOT NULL CHECK (length(technology) BETWEEN 1 AND 120),
    cells_in_series  integer     NOT NULL CHECK (cells_in_series > 0),
    cells_in_parallel integer    NOT NULL CHECK (cells_in_parallel > 0),
    bifaciality      double precision CHECK (bifaciality > 0 AND bifaciality <= 1),
    nominal_power_w  double precision NOT NULL CHECK (nominal_power_w > 0),
    short_circuit_current_a double precision NOT NULL CHECK (short_circuit_current_a > 0),
    open_circuit_voltage_v double precision NOT NULL CHECK (open_circuit_voltage_v > 0),
    max_power_current_a double precision NOT NULL CHECK (max_power_current_a > 0),
    max_power_voltage_v double precision NOT NULL CHECK (max_power_voltage_v > 0),
    isc_coefficient_a_per_k double precision NOT NULL,
    voc_coefficient_v_per_k double precision,
    pmax_coefficient_per_k double precision NOT NULL,
    width_m          double precision NOT NULL CHECK (width_m > 0),
    length_m         double precision NOT NULL CHECK (length_m > 0),
    weight_kg        double precision CHECK (weight_kg > 0),
    max_system_voltage_v double precision CHECK (max_system_voltage_v > 0),
    file_key         text        NOT NULL CHECK (length(file_key) BETWEEN 1 AND 400),
    file_name        text        NOT NULL CHECK (length(file_name) BETWEEN 1 AND 255),
    file_size_bytes  bigint      NOT NULL CHECK (file_size_bytes > 0),
    file_sha256      text        NOT NULL CHECK (file_sha256 ~ '^[0-9a-f]{64}$'),
    created_at       timestamptz NOT NULL,
    created_by       uuid        NOT NULL,
    PRIMARY KEY (item_id, number)
);

-- Inverters of the global catalog.

CREATE TABLE global_inverter (
    id               uuid        PRIMARY KEY,
    archived_at      timestamptz,
    version          bigint      NOT NULL DEFAULT 0,
    created_at       timestamptz NOT NULL,
    created_by       uuid        NOT NULL,
    updated_at       timestamptz NOT NULL,
    updated_by       uuid        NOT NULL
);

CREATE INDEX global_inverter_in_use ON global_inverter (id DESC) WHERE archived_at IS NULL;

CREATE TABLE global_inverter_revision (
    item_id          uuid        NOT NULL REFERENCES global_inverter (id),
    number           integer     NOT NULL CHECK (number >= 1),
    manufacturer     text        NOT NULL CHECK (length(manufacturer) BETWEEN 1 AND 120),
    model            text        NOT NULL CHECK (length(model) BETWEEN 1 AND 120),
    nominal_ac_power_w double precision NOT NULL CHECK (nominal_ac_power_w > 0),
    max_ac_power_w   double precision NOT NULL CHECK (max_ac_power_w > 0),
    nominal_ac_voltage_v double precision NOT NULL CHECK (nominal_ac_voltage_v > 0),
    phases           integer     NOT NULL CHECK (phases IN (1, 3)),
    min_mpp_voltage_v double precision NOT NULL CHECK (min_mpp_voltage_v > 0),
    max_mpp_voltage_v double precision NOT NULL CHECK (max_mpp_voltage_v > 0),
    max_dc_voltage_v double precision NOT NULL CHECK (max_dc_voltage_v > 0),
    mppt_count       integer     NOT NULL CHECK (mppt_count > 0),
    input_count      integer     CHECK (input_count > 0),
    max_efficiency   double precision NOT NULL CHECK (max_efficiency > 0 AND max_efficiency <= 1),
    euro_efficiency  double precision CHECK (euro_efficiency > 0 AND euro_efficiency <= 1),
    transformer      text        NOT NULL CHECK (transformer IN ('NONE', 'HIGH_FREQUENCY', 'LOW_FREQUENCY')),
    file_key         text        NOT NULL CHECK (length(file_key) BETWEEN 1 AND 400),
    file_name        text        NOT NULL CHECK (length(file_name) BETWEEN 1 AND 255),
    file_size_bytes  bigint      NOT NULL CHECK (file_size_bytes > 0),
    file_sha256      text        NOT NULL CHECK (file_sha256 ~ '^[0-9a-f]{64}$'),
    created_at       timestamptz NOT NULL,
    created_by       uuid        NOT NULL,
    PRIMARY KEY (item_id, number)
);

-- A tenant's inverters.

CREATE TABLE inverter (
    id               uuid        PRIMARY KEY,
    tenant_id        uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    copied_from      uuid,
    archived_at      timestamptz,
    version          bigint      NOT NULL DEFAULT 0,
    created_at       timestamptz NOT NULL,
    created_by       uuid        NOT NULL,
    updated_at       timestamptz NOT NULL,
    updated_by       uuid        NOT NULL
);

CREATE INDEX inverter_in_use ON inverter (tenant_id, id DESC) WHERE archived_at IS NULL;

CREATE TABLE inverter_revision (
    tenant_id        uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    item_id          uuid        NOT NULL REFERENCES inverter (id),
    number           integer     NOT NULL CHECK (number >= 1),
    manufacturer     text        NOT NULL CHECK (length(manufacturer) BETWEEN 1 AND 120),
    model            text        NOT NULL CHECK (length(model) BETWEEN 1 AND 120),
    nominal_ac_power_w double precision NOT NULL CHECK (nominal_ac_power_w > 0),
    max_ac_power_w   double precision NOT NULL CHECK (max_ac_power_w > 0),
    nominal_ac_voltage_v double precision NOT NULL CHECK (nominal_ac_voltage_v > 0),
    phases           integer     NOT NULL CHECK (phases IN (1, 3)),
    min_mpp_voltage_v double precision NOT NULL CHECK (min_mpp_voltage_v > 0),
    max_mpp_voltage_v double precision NOT NULL CHECK (max_mpp_voltage_v > 0),
    max_dc_voltage_v double precision NOT NULL CHECK (max_dc_voltage_v > 0),
    mppt_count       integer     NOT NULL CHECK (mppt_count > 0),
    input_count      integer     CHECK (input_count > 0),
    max_efficiency   double precision NOT NULL CHECK (max_efficiency > 0 AND max_efficiency <= 1),
    euro_efficiency  double precision CHECK (euro_efficiency > 0 AND euro_efficiency <= 1),
    transformer      text        NOT NULL CHECK (transformer IN ('NONE', 'HIGH_FREQUENCY', 'LOW_FREQUENCY')),
    file_key         text        NOT NULL CHECK (length(file_key) BETWEEN 1 AND 400),
    file_name        text        NOT NULL CHECK (length(file_name) BETWEEN 1 AND 255),
    file_size_bytes  bigint      NOT NULL CHECK (file_size_bytes > 0),
    file_sha256      text        NOT NULL CHECK (file_sha256 ~ '^[0-9a-f]{64}$'),
    created_at       timestamptz NOT NULL,
    created_by       uuid        NOT NULL,
    PRIMARY KEY (item_id, number)
);
