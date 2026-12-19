-- The outlines that a draft suggests as plots, found once, when it starts
-- (Q68, A48). 1 element for each, the largest first: its name in the file, its
-- folder, the places of its shapes, and its area in square metres. A draft
-- stored before this migration has none.
ALTER TABLE site_import
    ADD COLUMN suggested_outlines jsonb NOT NULL DEFAULT '[]'
        CHECK (jsonb_typeof(suggested_outlines) = 'array');

-- A defect whose repair the user undid waits for an answer, like an open 1,
-- but it is no news to them (Q66).
ALTER TABLE site_draft_shape
    DROP CONSTRAINT site_draft_shape_defects_check,
    ADD CONSTRAINT site_draft_shape_defects_check CHECK (
        jsonb_array_length(defects) = jsonb_array_length(jsonb_path_query_array(defects,
            '$[*] ? ((@.kind == "GAP" || @.kind == "SELF_CROSSING" || @.kind == "CROSSING_HOLE" || @.kind == "OTHER")
                && (@.state == "OPEN" || @.state == "UNDONE" || @.state == "REPAIRED" || @.state == "RESOLVED"))')));
