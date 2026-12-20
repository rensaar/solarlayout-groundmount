-- Only a tree, a building or another obstacle has a height, and it is 0 until
-- the user gives one (Q79 to Q81).
--
-- A site revision never changes (ADR 039). This clears heights in revisions
-- all the same, once: no customer data exists yet, and the heights that it
-- clears were never meaningful, as 0 for a road. Once there are customers, a
-- change of this kind must leave the confirmed revisions as they are.
ALTER TABLE site_obstacle ALTER COLUMN height_m DROP NOT NULL;

UPDATE site_obstacle SET height_m = NULL WHERE obstacle_kind NOT IN ('TREE', 'BUILDING', 'OTHER');

ALTER TABLE site_obstacle
    ADD CHECK ((height_m IS NOT NULL) = (obstacle_kind IN ('TREE', 'BUILDING', 'OTHER')));

UPDATE site_draft_shape
SET height_m = CASE WHEN obstacle_kind IN ('TREE', 'BUILDING', 'OTHER') THEN coalesce(height_m, 0) END;

ALTER TABLE site_draft_shape
    ADD CHECK ((height_m IS NOT NULL) = coalesce(obstacle_kind IN ('TREE', 'BUILDING', 'OTHER'), false));

-- A change in a draft holds the facts before and after it, with such heights.
-- The drafts stay as they are, and only Undo starts afresh.
DELETE FROM site_draft_change;
