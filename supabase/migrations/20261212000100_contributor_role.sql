-- Commit this enum change before using the new label. No role assignments.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'contributor';
