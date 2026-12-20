-- Auto mode (Q82 to Q85): what a shape is when its name starts with a word. The
-- same for every tenant, and changed only by a migration, like the default
-- setbacks. The domain expert approved these words as a start on 20 Dec 2026.
CREATE TABLE obstacle_word (
    word            text        PRIMARY KEY CHECK (word = lower(btrim(word)) AND word <> ''),
    obstacle_kind   text        NOT NULL CHECK (obstacle_kind IN ('TREE', 'BUILDING', 'WATER_BODY', 'STREAM', 'CANAL',
                                        'ROAD', 'TRANSMISSION_LINE', 'OTHER'))
);

INSERT INTO obstacle_word (word, obstacle_kind) VALUES
    ('pond', 'WATER_BODY'),
    ('water', 'WATER_BODY'),
    ('lake', 'WATER_BODY'),
    ('tank', 'WATER_BODY'),
    ('stream', 'STREAM'),
    ('river', 'STREAM'),
    ('nala', 'STREAM'),
    ('nallah', 'STREAM'),
    ('nalla', 'STREAM'),
    ('canal', 'CANAL'),
    ('tl', 'TRANSMISSION_LINE'),
    ('ht', 'TRANSMISSION_LINE'),
    ('ht line', 'TRANSMISSION_LINE'),
    ('transmission line', 'TRANSMISSION_LINE'),
    ('road', 'ROAD'),
    ('rasta', 'ROAD'),
    ('sadak', 'ROAD'),
    ('path', 'ROAD'),
    ('building', 'BUILDING'),
    ('house', 'BUILDING'),
    ('room', 'BUILDING'),
    ('borewell', 'OTHER'),
    ('borwell', 'OTHER'),
    ('bw', 'OTHER'),
    ('obstruction', 'OTHER');

-- Accepting the suggested obstacles is 1 change of a draft.
ALTER TABLE site_draft_change DROP CONSTRAINT site_draft_change_action_check;

ALTER TABLE site_draft_change
    ADD CONSTRAINT site_draft_change_action_check
    CHECK (action IN ('ACCEPT_OUTLINES', 'ACCEPT_OBSTACLES', 'MARK', 'DESCRIBE', 'JOIN_POINTS', 'RESOLVE',
                      'UNDO_REPAIR', 'CONFIRM_MATCH', 'MARK_AS_NEW', 'CHECK_OBSTACLES'));
