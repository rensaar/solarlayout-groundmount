-- Baseline: the extensions every later migration may rely on. Each context's
-- tables arrive in its own migrations, in this 1 history (ADR 005). A script
-- never changes after it reaches main: make verify checks this.
CREATE EXTENSION IF NOT EXISTS postgis;
