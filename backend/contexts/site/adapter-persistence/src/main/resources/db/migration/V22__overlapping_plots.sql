-- Who keeps the land that 2 plots of a draft share, as the user said, in order
-- (Q112). The rest follows from the shapes, and is never stored. An older draft
-- has no answers, and is asked when it is opened.
ALTER TABLE site_import
    ADD COLUMN shared_land_answers jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(shared_land_answers) = 'array');
ALTER TABLE site_import ALTER COLUMN shared_land_answers DROP DEFAULT;

-- The answers before and after a change in a draft.
ALTER TABLE site_draft_change
    ADD COLUMN shared_land_before jsonb,
    ADD COLUMN shared_land_after jsonb,
    ADD CONSTRAINT site_draft_change_shared_land CHECK ((shared_land_before IS NULL) = (shared_land_after IS NULL));

ALTER TABLE site_draft_change DROP CONSTRAINT site_draft_change_action_check;
ALTER TABLE site_draft_change
    ADD CONSTRAINT site_draft_change_action_check
    CHECK (action IN ('ACCEPT_OUTLINES', 'ACCEPT_OBSTACLES', 'MARK', 'DESCRIBE', 'JOIN_POINTS', 'RESOLVE',
                      'UNDO_REPAIR', 'CONFIRM_MATCH', 'MARK_AS_NEW', 'CHECK_OBSTACLES', 'ADD_OBSTACLE',
                      'REDRAW_OBSTACLE', 'REMOVE_OBSTACLE', 'BRING_BACK_OBSTACLE', 'GIVE_PLOT_SETBACK',
                      'JOIN_PLOTS', 'KEEP_SHARED_LAND'));
