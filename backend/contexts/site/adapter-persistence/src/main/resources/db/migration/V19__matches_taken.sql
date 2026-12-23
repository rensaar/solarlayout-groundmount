-- The import takes each clear match itself, so a match has no state and
-- nothing waits for an answer (ADR 053). A draft from a file over a site was
-- matched by the old rule and may hold open questions. It is discarded, can
-- still be read, and its file can be uploaded again. updated_at and updated_by
-- stay: they name the last change that a person made.
UPDATE site_import
SET state = 'DISCARDED', version = version + 1
WHERE state = 'DRAFT' AND site_id IS NOT NULL AND edited_from IS NULL;

DELETE FROM site_draft_change AS change
USING site_import AS import
WHERE import.id = change.import_id AND import.state <> 'DRAFT';

-- The match_state column takes its 2 checks with it.
ALTER TABLE site_draft_shape DROP COLUMN match_state;
ALTER TABLE site_draft_shape
    ADD CONSTRAINT site_draft_shape_match CHECK ((match_mark IS NULL) = (match_id IS NULL));

-- The changes of the other drafts. The state is the last value of a match, and
-- a quote inside a name is escaped, so this text is always a match's state.
UPDATE site_draft_change
SET shapes = regexp_replace(shapes::text, ', "state": "(IDENTICAL|PROPOSED|CONFIRMED)"', '', 'g')::jsonb
WHERE shapes::text ~ '"state": "(IDENTICAL|PROPOSED|CONFIRMED)"';

-- An answered question is now only about the defects of the obstacle at a place.
UPDATE site_import
SET answered = jsonb_path_query_array(answered, '$[*] ? (exists(@.place))')
WHERE answered <> '[]';

-- The name that a shape takes again when it is new after all (A114), and
-- whether no plot of the file matched when the draft started (A109). Both stay
-- null for what is stored so far: no draft that is left can use them.
ALTER TABLE site_draft_shape
    ADD COLUMN name_in_file text CHECK (length(name_in_file) BETWEEN 1 AND 120);
ALTER TABLE site_import
    ADD COLUMN different_land boolean CHECK (different_land IS NULL OR site_id IS NOT NULL);
