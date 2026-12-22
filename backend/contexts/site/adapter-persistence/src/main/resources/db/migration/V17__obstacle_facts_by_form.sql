-- What an obstacle can be, and which facts it takes, depends on its form too: a
-- point, a line or an area (Q79, Q93 to Q95, Q97, A94, A96, A102).
--
-- A site revision never changes (ADR 039). As in V13, this corrects revisions
-- all the same, once: no customer data exists yet. Once there are customers, a
-- change of this kind must leave the confirmed revisions as they are.
ALTER TABLE site_obstacle DROP CONSTRAINT site_obstacle_check3;
ALTER TABLE site_draft_shape DROP CONSTRAINT site_draft_shape_check1;

ALTER TABLE site_obstacle ADD COLUMN canopy_width_m double precision CHECK (canopy_width_m > 0);
ALTER TABLE site_draft_shape ADD COLUMN canopy_width_m double precision CHECK (canopy_width_m > 0);

-- A type that the form cannot be becomes "other", without the facts of the old type.
UPDATE site_obstacle
SET obstacle_kind = 'OTHER', line_voltage_v = NULL, line_current = NULL, width_m = NULL
WHERE (shape_kind = 'LINE' AND obstacle_kind = 'TREE')
   OR (shape_kind = 'POINT' AND obstacle_kind NOT IN ('TREE', 'BUILDING', 'OTHER'));

UPDATE site_draft_shape
SET obstacle_kind = 'OTHER', line_voltage_v = NULL, line_current = NULL, width_m = NULL
WHERE (shape_kind = 'LINE' AND obstacle_kind = 'TREE')
   OR (shape_kind = 'POINT' AND obstacle_kind NOT IN ('TREE', 'BUILDING', 'OTHER'));

-- A building or another obstacle has a height only as an area. A tree that is a
-- point gets the canopy width that a new one starts with. A tree keeps its
-- height, also 0, because the user may have given it.
UPDATE site_obstacle SET height_m = NULL WHERE shape_kind <> 'AREA' AND obstacle_kind <> 'TREE';
UPDATE site_draft_shape SET height_m = NULL WHERE shape_kind <> 'AREA' AND obstacle_kind <> 'TREE';
UPDATE site_obstacle SET canopy_width_m = 5 WHERE shape_kind = 'POINT' AND obstacle_kind = 'TREE';
UPDATE site_draft_shape SET canopy_width_m = 5 WHERE shape_kind = 'POINT' AND obstacle_kind = 'TREE';

ALTER TABLE site_obstacle
    ADD CONSTRAINT site_obstacle_type_of_form
        CHECK (CASE shape_kind WHEN 'POINT' THEN obstacle_kind IN ('TREE', 'BUILDING', 'OTHER')
                               WHEN 'LINE' THEN obstacle_kind <> 'TREE' ELSE true END),
    ADD CONSTRAINT site_obstacle_height
        CHECK ((height_m IS NOT NULL) = (obstacle_kind = 'TREE'
               OR (shape_kind = 'AREA' AND obstacle_kind IN ('BUILDING', 'OTHER')))),
    ADD CONSTRAINT site_obstacle_canopy_width
        CHECK ((canopy_width_m IS NOT NULL) = (shape_kind = 'POINT' AND obstacle_kind = 'TREE'));

-- In a draft, a shape may have no type yet.
ALTER TABLE site_draft_shape
    ADD CONSTRAINT site_draft_shape_type_of_form
        CHECK (CASE shape_kind WHEN 'POINT' THEN obstacle_kind IN ('TREE', 'BUILDING', 'OTHER')
                               WHEN 'LINE' THEN obstacle_kind <> 'TREE' ELSE true END),
    ADD CONSTRAINT site_draft_shape_height
        CHECK ((height_m IS NOT NULL) = coalesce(obstacle_kind = 'TREE'
               OR (shape_kind = 'AREA' AND obstacle_kind IN ('BUILDING', 'OTHER')), false)),
    ADD CONSTRAINT site_draft_shape_canopy_width
        CHECK ((canopy_width_m IS NOT NULL) = coalesce(shape_kind = 'POINT' AND obstacle_kind = 'TREE', false));

-- A change in a draft holds the facts before and after it, with such types and
-- heights. The drafts stay as they are, and only Undo starts afresh.
DELETE FROM site_draft_change;
