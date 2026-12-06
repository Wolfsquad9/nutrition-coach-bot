-- Authenticated users need table-level SELECT to resolve their app role.
-- The existing "Users can view their own role" RLS policy limits rows to auth.uid().
GRANT SELECT ON TABLE public.user_roles TO authenticated;
