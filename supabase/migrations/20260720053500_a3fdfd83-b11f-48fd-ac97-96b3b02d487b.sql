-- Fix public exposure of email column in profiles table
DROP POLICY IF EXISTS "Profiles are public" ON public.profiles;

-- Allow authenticated users to read only their own profile
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);
