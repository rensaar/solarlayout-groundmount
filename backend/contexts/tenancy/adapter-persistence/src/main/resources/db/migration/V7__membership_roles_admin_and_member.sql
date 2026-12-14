-- Only Clerk's built-in roles, admin and member, are tenant roles (ADR 034).
-- No membership holds the viewer role: it was never used outside development.
ALTER TABLE membership DROP CONSTRAINT membership_role_check;
ALTER TABLE membership ADD CONSTRAINT membership_role_check CHECK (role IN ('admin', 'member'));
