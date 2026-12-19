-- What the user did in a draft, in order, so that Undo and Redo work after the
-- page closes (Q78, A59). A row keeps only what 1 change touched, before and
-- after, and never a copy of the draft. Each JSON array of a shape's values
-- holds 2: before and after. A column is null when the change did not touch
-- it. The rows go when the import is confirmed or discarded.
CREATE TABLE site_draft_change (
    tenant_id           uuid        NOT NULL CHECK (tenant_id <> '00000000-0000-0000-0000-000000000000'),
    import_id           uuid        NOT NULL REFERENCES site_import (id),
    number              integer     NOT NULL CHECK (number >= 1),
    action              text        NOT NULL CHECK (action IN ('ACCEPT_OUTLINES', 'LEAVE_OUT_REST', 'MARK', 'DESCRIBE',
                                        'JOIN_POINTS', 'RESOLVE', 'UNDO_REPAIR', 'CONFIRM_MATCH', 'MARK_AS_NEW',
                                        'CHECK_OBSTACLES')),
    undone              boolean     NOT NULL,
    shapes              jsonb       NOT NULL CHECK (jsonb_typeof(shapes) = 'array'),
    added               jsonb       NOT NULL CHECK (jsonb_typeof(added) = 'array'),
    outlines_before     jsonb       CHECK (jsonb_typeof(outlines_before) = 'array'),
    outlines_after      jsonb       CHECK (jsonb_typeof(outlines_after) = 'array'),
    checked_before      boolean,
    checked_after       boolean,
    answered_before     jsonb       CHECK (jsonb_typeof(answered_before) = 'array'),
    answered_after      jsonb       CHECK (jsonb_typeof(answered_after) = 'array'),
    PRIMARY KEY (import_id, number),
    CHECK ((outlines_before IS NULL) = (outlines_after IS NULL)),
    CHECK ((checked_before IS NULL) = (checked_after IS NULL)),
    CHECK ((answered_before IS NULL) = (answered_after IS NULL))
);

-- Whether the user said that the obstacles are complete (A61), and the
-- questions that the user answered in this import (A62). A draft stored before
-- this migration has neither, and no change to undo.
ALTER TABLE site_import
    ADD COLUMN obstacles_checked boolean NOT NULL DEFAULT false,
    ADD COLUMN answered jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(answered) = 'array');
