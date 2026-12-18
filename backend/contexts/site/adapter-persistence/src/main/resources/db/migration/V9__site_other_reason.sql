-- An "other" defect has its reason, and no other kind has one (Q50).
-- Drafts stored before this migration have no "other" defect without a
-- reason: none was stored outside tests when it was written.
ALTER TABLE site_draft_shape
    ADD CONSTRAINT site_draft_shape_other_reason CHECK (
        jsonb_array_length(defects) = jsonb_array_length(jsonb_path_query_array(defects,
            '$[*] ? ((@.kind == "OTHER"
                        && (@.reason == "TOO_FEW_CORNERS" || @.reason == "HOLE_CANNOT_BE_CUT" || @.reason == "LOOP_IN_A_HOLE"))
                     || (@.kind != "OTHER" && (!exists(@.reason) || @.reason == null)))')));
