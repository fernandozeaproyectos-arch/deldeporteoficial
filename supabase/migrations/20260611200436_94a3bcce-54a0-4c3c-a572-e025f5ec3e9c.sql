
CREATE TABLE public.app_secrets (
  key text PRIMARY KEY,
  value text NOT NULL,
  expires_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.app_secrets TO service_role;

ALTER TABLE public.app_secrets ENABLE ROW LEVEL SECURITY;

-- Deny everyone except service_role (which bypasses RLS)
CREATE POLICY "no public access to app_secrets"
ON public.app_secrets
FOR SELECT
TO anon, authenticated
USING (false);
