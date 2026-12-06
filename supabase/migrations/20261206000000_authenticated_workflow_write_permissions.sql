-- Limit authenticated workflow access to the operations used by the app.
-- Invitation claims remain the only path that assigns clients.user_profile_id.

REVOKE ALL PRIVILEGES ON TABLE
  public.user_roles,
  public.clients,
  public.profiles,
  public.nutrition_plans,
  public.plan_versions,
  public.coaching_decisions,
  public.daily_checkins,
  public.weekly_reviews,
  public.client_progress_entries
FROM authenticated;

REVOKE ALL PRIVILEGES ON TABLE
  public.user_roles,
  public.clients,
  public.profiles,
  public.nutrition_plans,
  public.plan_versions,
  public.coaching_decisions,
  public.daily_checkins,
  public.weekly_reviews,
  public.client_progress_entries
FROM anon;

GRANT SELECT ON TABLE
  public.user_roles,
  public.profiles,
  public.nutrition_plans,
  public.plan_versions,
  public.coaching_decisions
TO authenticated;

GRANT SELECT, INSERT ON TABLE public.clients TO authenticated;
GRANT UPDATE (
  first_name,
  last_name,
  email,
  phone,
  birth_date,
  gender,
  weight,
  height,
  primary_goal,
  activity_level,
  dietary_restrictions,
  allergies,
  disliked_foods,
  diet_type,
  medical_conditions,
  training_frequency,
  training_experience
) ON TABLE public.clients TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE
  public.daily_checkins,
  public.weekly_reviews
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.client_progress_entries
TO authenticated;

-- A trainer may only create an unlinked client under their own ownership.
-- Admins retain client creation capability, but also use invitation claims to link.
DROP POLICY IF EXISTS "Authenticated users can create owned clients" ON public.clients;
DROP POLICY IF EXISTS "Trainers and admins can insert clients" ON public.clients;
CREATE POLICY "Trainers and admins can create unlinked clients"
  ON public.clients
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_profile_id IS NULL
    AND (
      (
        public.has_role_v2(auth.uid(), 'trainer')
        AND created_by = auth.uid()
      )
      OR public.has_role_v2(auth.uid(), 'admin')
    )
  );

-- Direct edits are limited to editable client fields and the row's owner.
-- Ownership/linking changes remain behind their existing privileged RPCs.
DROP POLICY IF EXISTS "Authenticated users can update owned clients" ON public.clients;
DROP POLICY IF EXISTS "Trainers and admins can update clients" ON public.clients;
CREATE POLICY "Trainers and admins can update owned clients"
  ON public.clients
  FOR UPDATE
  TO authenticated
  USING (
    public.has_role_v2(auth.uid(), 'admin')
    OR (
      archived_at IS NULL
      AND public.has_role_v2(auth.uid(), 'trainer')
      AND created_by = auth.uid()
    )
  )
  WITH CHECK (
    public.has_role_v2(auth.uid(), 'admin')
    OR (
      archived_at IS NULL
      AND public.has_role_v2(auth.uid(), 'trainer')
      AND created_by = auth.uid()
    )
  );

-- The current ownership policy already hides archived clients. Remove the
-- legacy linked-client policy that would otherwise expose archived rows.
DROP POLICY IF EXISTS "Clients can view their own data" ON public.clients;
