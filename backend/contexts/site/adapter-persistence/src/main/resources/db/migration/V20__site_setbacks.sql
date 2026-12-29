-- The setbacks that a user gives on the site: 1 for all plots, and 1 of its own
-- for a plot or an obstacle (Q103). Without one, the default applies, which is
-- looked up and never stored here.
ALTER TABLE site_revision ADD COLUMN plot_setback_m double precision CHECK (plot_setback_m >= 0);
ALTER TABLE site_plot ADD COLUMN own_setback_m double precision CHECK (own_setback_m >= 0);
ALTER TABLE site_obstacle ADD COLUMN own_setback_m double precision CHECK (own_setback_m >= 0);
ALTER TABLE site_import ADD COLUMN plot_setback_m double precision CHECK (plot_setback_m >= 0);
ALTER TABLE site_draft_shape ADD COLUMN own_setback_m double precision CHECK (own_setback_m >= 0);

-- The plot setback before and after a change in a draft, each a number or null.
ALTER TABLE site_draft_change ADD COLUMN plot_setback jsonb CHECK (jsonb_array_length(plot_setback) = 2);

-- The room for the perimeter road (issue 178, 29 Dec 2026).
UPDATE default_setback
SET distance_m = 6, source = 'Domain expert, 29 Dec 2026: the room for the perimeter road'
WHERE applies_to = 'PLOT_BOUNDARY';

-- An AC line whose voltage is not known is taken as 132 kV (Q105, A130). There is
-- at most 1 such voltage for each kind of current.
ALTER TABLE default_setback
    ADD COLUMN assumed_when_not_known boolean NOT NULL DEFAULT false
        CHECK (NOT assumed_when_not_known OR applies_to = 'TRANSMISSION_LINE');
CREATE UNIQUE INDEX default_setback_assumed ON default_setback (line_current) WHERE assumed_when_not_known;
UPDATE default_setback SET assumed_when_not_known = true WHERE line_current = 'AC' AND line_voltage_v = 132000;

ALTER TABLE site_draft_change DROP CONSTRAINT site_draft_change_action_check;
ALTER TABLE site_draft_change
    ADD CONSTRAINT site_draft_change_action_check
    CHECK (action IN ('ACCEPT_OUTLINES', 'ACCEPT_OBSTACLES', 'MARK', 'DESCRIBE', 'JOIN_POINTS', 'RESOLVE',
                      'UNDO_REPAIR', 'CONFIRM_MATCH', 'MARK_AS_NEW', 'CHECK_OBSTACLES', 'ADD_OBSTACLE',
                      'REDRAW_OBSTACLE', 'REMOVE_OBSTACLE', 'BRING_BACK_OBSTACLE', 'GIVE_PLOT_SETBACK'));
