-- A project's offtaker: the company that buys the plant's power (ADR 030).
ALTER TABLE project
    ADD COLUMN offtaker text CHECK (length(offtaker) BETWEEN 1 AND 200);
