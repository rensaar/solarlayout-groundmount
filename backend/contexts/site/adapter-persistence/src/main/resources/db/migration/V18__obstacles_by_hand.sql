-- Obstacles that the user adds, draws again and removes without a file (Q87).
-- Each obstacle knows whether it came from a file or was added by hand (A81).
-- Everything stored so far came from a file.
ALTER TABLE site_obstacle
    ADD COLUMN origin text NOT NULL DEFAULT 'FILE' CHECK (origin IN ('FILE', 'BY_HAND'));
ALTER TABLE site_obstacle ALTER COLUMN origin DROP DEFAULT;

-- The shape that the user drew in place of the 1 that the draft started with,
-- which stays in "uploaded". Only an obstacle added by hand has it (A85).
ALTER TABLE site_draft_shape
    ADD COLUMN origin text NOT NULL DEFAULT 'FILE' CHECK (origin IN ('FILE', 'BY_HAND')),
    ADD COLUMN redrawn_kind text CHECK (redrawn_kind IN ('POINT', 'LINE', 'AREA')),
    ADD COLUMN redrawn geometry(Geometry, 4326),
    ADD CONSTRAINT site_draft_shape_redrawn
        CHECK ((redrawn IS NULL) = (redrawn_kind IS NULL) AND (redrawn IS NULL OR origin = 'BY_HAND'));
ALTER TABLE site_draft_shape ALTER COLUMN origin DROP DEFAULT;

-- The type and the facts are those of the shape as it is drawn now.
ALTER TABLE site_draft_shape
    DROP CONSTRAINT site_draft_shape_type_of_form,
    DROP CONSTRAINT site_draft_shape_height,
    DROP CONSTRAINT site_draft_shape_canopy_width;
ALTER TABLE site_draft_shape
    ADD CONSTRAINT site_draft_shape_type_of_form
        CHECK (CASE coalesce(redrawn_kind, shape_kind)
                   WHEN 'POINT' THEN obstacle_kind IN ('TREE', 'BUILDING', 'OTHER')
                   WHEN 'LINE' THEN obstacle_kind <> 'TREE' ELSE true END),
    ADD CONSTRAINT site_draft_shape_height
        CHECK ((height_m IS NOT NULL) = coalesce(obstacle_kind = 'TREE'
               OR (coalesce(redrawn_kind, shape_kind) = 'AREA' AND obstacle_kind IN ('BUILDING', 'OTHER')), false)),
    ADD CONSTRAINT site_draft_shape_canopy_width
        CHECK ((canopy_width_m IS NOT NULL)
               = coalesce(coalesce(redrawn_kind, shape_kind) = 'POINT' AND obstacle_kind = 'TREE', false));

-- A change can add a point or a line now, so an added shape says what it is.
-- Those stored so far are areas joined from a file's shapes.
UPDATE site_draft_change
SET added = (SELECT jsonb_agg(shape || '{"kind": "AREA", "origin": "FILE"}' ORDER BY position)
             FROM jsonb_array_elements(added) WITH ORDINALITY AS item (shape, position))
WHERE added <> '[]';

ALTER TABLE site_draft_change DROP CONSTRAINT site_draft_change_action_check;
ALTER TABLE site_draft_change
    ADD CONSTRAINT site_draft_change_action_check
    CHECK (action IN ('ACCEPT_OUTLINES', 'ACCEPT_OBSTACLES', 'MARK', 'DESCRIBE', 'JOIN_POINTS', 'RESOLVE',
                      'UNDO_REPAIR', 'CONFIRM_MATCH', 'MARK_AS_NEW', 'CHECK_OBSTACLES', 'ADD_OBSTACLE',
                      'REDRAW_OBSTACLE', 'REMOVE_OBSTACLE', 'BRING_BACK_OBSTACLE'));
