-- The site context: a project's land in numbered revisions that never change
-- (ADR 039), and the drafts they come from. Shapes are PostGIS geometry in
-- WGS 84, kept as read and never rounded (ADR 041). No foreign key to project
-- or tenant: contexts share no tables. The CHECK on tenant_id refuses the nil
-- tenant that Hibernate writes when no tenant is in scope. Quantities are SI.

-- The default setbacks, the same for every tenant. A row is for 1 kind of
-- obstacle, for the plot boundary, or for a transmission line at 1 voltage.
-- The values and their sources are in docs/domain/site/interview.md, "Default
-- setbacks". Change a value in a new migration.
CREATE TABLE default_setback (
    id                  integer     PRIMARY KEY,
    applies_to          text        NOT NULL CHECK (applies_to IN ('PLOT_BOUNDARY', 'TREE', 'BUILDING', 'WATER_BODY',
                                        'STREAM', 'CANAL', 'ROAD', 'TRANSMISSION_LINE', 'OTHER')),
    line_current        text        CHECK (line_current IN ('AC', 'DC')),
    line_voltage_v      double precision CHECK (line_voltage_v > 0),
    distance_m          double precision NOT NULL CHECK (distance_m >= 0),
    source              text        NOT NULL,
    CHECK ((applies_to = 'TRANSMISSION_LINE') = (line_current IS NOT NULL AND line_voltage_v IS NOT NULL)),
    UNIQUE NULLS NOT DISTINCT (applies_to, line_current, line_voltage_v)
);

INSERT INTO default_setback (id, applies_to, line_current, line_voltage_v, distance_m, source) VALUES
    (1,  'TRANSMISSION_LINE', 'AC', 11000,   3.5,  'MoEF right-of-way guidelines, 5 May 2014, from a width of 7 m'),
    (2,  'TRANSMISSION_LINE', 'AC', 33000,   7.5,  'MoEF right-of-way guidelines, 5 May 2014, from a width of 15 m'),
    (3,  'TRANSMISSION_LINE', 'AC', 66000,   9,    'MoEF right-of-way guidelines, 5 May 2014'),
    (4,  'TRANSMISSION_LINE', 'AC', 110000,  11,   'MoEF right-of-way guidelines, 5 May 2014'),
    (5,  'TRANSMISSION_LINE', 'AC', 132000,  13.5, 'MoEF right-of-way guidelines, 5 May 2014'),
    (6,  'TRANSMISSION_LINE', 'AC', 220000,  17.5, 'MoEF right-of-way guidelines, 5 May 2014'),
    (7,  'TRANSMISSION_LINE', 'AC', 400000,  23,   'MoEF right-of-way guidelines, 5 May 2014'),
    (8,  'TRANSMISSION_LINE', 'AC', 765000,  33.5, 'MoEF right-of-way guidelines, 5 May 2014, from a width of 67 m'),
    (9,  'TRANSMISSION_LINE', 'AC', 1200000, 44.5, 'MoEF right-of-way guidelines, 5 May 2014, from a width of 89 m'),
    (10, 'TRANSMISSION_LINE', 'DC', 500000,  26,   'MoEF right-of-way guidelines, 5 May 2014, from a width of 52 m'),
    (11, 'TRANSMISSION_LINE', 'DC', 800000,  34.5, 'MoEF right-of-way guidelines, 5 May 2014, from a width of 69 m'),
    (12, 'PLOT_BOUNDARY',     NULL, NULL,    5,    'Estimate'),
    (13, 'ROAD',              NULL, NULL,    5,    'Estimate'),
    (14, 'STREAM',            NULL, NULL,    5,    'Estimate'),
    (15, 'CANAL',             NULL, NULL,    10,   'Estimate'),
    (16, 'WATER_BODY',        NULL, NULL,    10,   'Estimate'),
    (17, 'BUILDING',          NULL, NULL,    5,    'Estimate'),
    (18, 'TREE',              NULL, NULL,    0,    'Estimate. Shading covers it.'),
    (19, 'OTHER',             NULL, NULL,    0,    'Estimate');

-- A project has at most 1 site (ADR 040).
CREATE TABLE site (
    id                  uuid        PRIMARY KEY,
    tenant_id           uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    project_id          uuid        NOT NULL UNIQUE,
    current_revision    integer     NOT NULL CHECK (current_revision >= 1),
    version             bigint      NOT NULL DEFAULT 0,
    created_at          timestamptz NOT NULL,
    created_by          uuid        NOT NULL,
    updated_at          timestamptz NOT NULL,
    updated_by          uuid        NOT NULL
);

-- A revision is measured once, when it is made. edited_from names the
-- revision it was edited from, for a revision without a file.
CREATE TABLE site_revision (
    tenant_id           uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    site_id             uuid        NOT NULL REFERENCES site (id),
    number              integer     NOT NULL CHECK (number >= 1),
    centroid            geometry(Point, 4326) NOT NULL,
    time_zone           text        NOT NULL,
    area_m2             double precision NOT NULL CHECK (area_m2 >= 0),
    perimeter_m         double precision NOT NULL CHECK (perimeter_m >= 0),
    source_date         timestamptz NOT NULL,
    source_added_by     uuid        NOT NULL,
    edited_from         integer     CHECK (edited_from >= 1),
    coordinate_system   text,
    accuracy_m          double precision CHECK (accuracy_m > 0),
    survey_date         date,
    file_name           text        CHECK (length(file_name) BETWEEN 1 AND 255),
    file_sha256         text        CHECK (file_sha256 ~ '^[0-9a-f]{64}$'),
    file_size_bytes     bigint      CHECK (file_size_bytes > 0),
    file_type           text,
    created_at          timestamptz NOT NULL,
    created_by          uuid        NOT NULL,
    PRIMARY KEY (site_id, number)
);

-- A plot keeps its ID from 1 revision to the next. place is its order.
CREATE TABLE site_plot (
    tenant_id           uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    site_id             uuid        NOT NULL,
    revision            integer     NOT NULL,
    id                  uuid        NOT NULL,
    place               integer     NOT NULL CHECK (place >= 1),
    name                text        NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
    shape               geometry(Polygon, 4326) NOT NULL,
    area_m2             double precision NOT NULL CHECK (area_m2 >= 0),
    perimeter_m         double precision NOT NULL CHECK (perimeter_m >= 0),
    PRIMARY KEY (site_id, revision, id),
    FOREIGN KEY (site_id, revision) REFERENCES site_revision (site_id, number)
);

-- An obstacle keeps its ID as a plot does. A transmission line without a
-- voltage has one that is not known.
CREATE TABLE site_obstacle (
    tenant_id           uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    site_id             uuid        NOT NULL,
    revision            integer     NOT NULL,
    id                  uuid        NOT NULL,
    place               integer     NOT NULL CHECK (place >= 1),
    name                text        NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
    shape_kind          text        NOT NULL CHECK (shape_kind IN ('POINT', 'LINE', 'AREA')),
    shape               geometry(Geometry, 4326) NOT NULL,
    obstacle_kind       text        NOT NULL CHECK (obstacle_kind IN ('TREE', 'BUILDING', 'WATER_BODY', 'STREAM', 'CANAL',
                                        'ROAD', 'TRANSMISSION_LINE', 'OTHER')),
    line_voltage_v      double precision CHECK (line_voltage_v > 0),
    line_current        text        CHECK (line_current IN ('AC', 'DC')),
    height_m            double precision NOT NULL CHECK (height_m >= 0),
    width_m             double precision CHECK (width_m > 0),
    PRIMARY KEY (site_id, revision, id),
    FOREIGN KEY (site_id, revision) REFERENCES site_revision (site_id, number),
    CHECK ((obstacle_kind = 'TRANSMISSION_LINE') = (line_current IS NOT NULL)),
    CHECK (line_voltage_v IS NULL OR obstacle_kind = 'TRANSMISSION_LINE'),
    CHECK (width_m IS NULL OR obstacle_kind IN ('STREAM', 'CANAL', 'ROAD'))
);

-- A draft, or an import that was confirmed or discarded. Rows stay: file_key
-- finds the original file of every revision made from it.
CREATE TABLE site_import (
    id                  uuid        PRIMARY KEY,
    tenant_id           uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    project_id          uuid        NOT NULL,
    site_id             uuid        REFERENCES site (id),
    started_from        integer     CHECK (started_from >= 1),
    state               text        NOT NULL CHECK (state IN ('DRAFT', 'CONFIRMED', 'DISCARDED')),
    not_shown           jsonb       NOT NULL,
    source_date         timestamptz NOT NULL,
    source_added_by     uuid        NOT NULL,
    edited_from         integer     CHECK (edited_from >= 1),
    coordinate_system   text,
    accuracy_m          double precision CHECK (accuracy_m > 0),
    survey_date         date,
    file_name           text        CHECK (length(file_name) BETWEEN 1 AND 255),
    file_sha256         text        CHECK (file_sha256 ~ '^[0-9a-f]{64}$'),
    file_size_bytes     bigint      CHECK (file_size_bytes > 0),
    file_type           text,
    file_key            text        CHECK (length(file_key) BETWEEN 1 AND 400),
    version             bigint      NOT NULL DEFAULT 0,
    created_at          timestamptz NOT NULL,
    created_by          uuid        NOT NULL,
    updated_at          timestamptz NOT NULL,
    updated_by          uuid        NOT NULL,
    CHECK ((site_id IS NULL) = (started_from IS NULL)),
    CHECK (jsonb_array_length(not_shown) = jsonb_array_length(jsonb_path_query_array(not_shown,
        '$[*] ? (@.kind == "IMAGE_OVERLAY" || @.kind == "MODEL" || @.kind == "TRACK" || @.kind == "LINK")'))),
    CHECK ((file_key IS NULL) = (file_sha256 IS NULL))
);

CREATE INDEX site_import_project ON site_import (tenant_id, project_id, id DESC);
CREATE INDEX site_import_file ON site_import (tenant_id, file_sha256);

-- A shape of a draft, as uploaded and as repaired. An uploaded area whose
-- boundaries are not all closed is a collection of 1 line, or point, for each
-- boundary, so nothing is lost before the user resolves its defect.
CREATE TABLE site_draft_shape (
    tenant_id           uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    import_id           uuid        NOT NULL REFERENCES site_import (id),
    place               integer     NOT NULL CHECK (place >= 1),
    name                text        CHECK (length(name) BETWEEN 1 AND 120),
    folder              text[]      NOT NULL,
    shape_kind          text        NOT NULL CHECK (shape_kind IN ('POINT', 'LINE', 'AREA')),
    uploaded            geometry(Geometry, 4326) NOT NULL,
    area_in_file        text,
    joined_from         integer[]   NOT NULL,
    repaired            geometry(Geometry, 4326),
    defects             jsonb       NOT NULL,
    shape_mark          text        CHECK (shape_mark IN ('PLOT', 'OBSTACLE', 'LEFT_OUT')),
    obstacle_kind       text        CHECK (obstacle_kind IN ('TREE', 'BUILDING', 'WATER_BODY', 'STREAM', 'CANAL', 'ROAD',
                                        'TRANSMISSION_LINE', 'OTHER')),
    line_voltage_v      double precision CHECK (line_voltage_v > 0),
    line_current        text        CHECK (line_current IN ('AC', 'DC')),
    height_m            double precision CHECK (height_m >= 0),
    width_m             double precision CHECK (width_m > 0),
    match_mark          text        CHECK (match_mark IN ('PLOT', 'OBSTACLE')),
    match_id            uuid,
    match_state         text        CHECK (match_state IN ('IDENTICAL', 'PROPOSED', 'CONFIRMED')),
    PRIMARY KEY (import_id, place),
    CHECK (num_nulls(match_mark, match_id, match_state) IN (0, 3)),
    CHECK (jsonb_array_length(defects) = jsonb_array_length(jsonb_path_query_array(defects,
        '$[*] ? ((@.kind == "GAP" || @.kind == "SELF_CROSSING" || @.kind == "CROSSING_HOLE" || @.kind == "OTHER")
            && (@.state == "OPEN" || @.state == "REPAIRED" || @.state == "RESOLVED"))')))
);
