-- Table privileges complement the existing ownership RLS policies. These
-- grants enable the authenticated coach workflow without broadening row access.
GRANT SELECT, INSERT ON TABLE public.clients TO authenticated;
GRANT SELECT ON TABLE
  public.profiles,
  public.nutrition_plans,
  public.plan_versions,
  public.coaching_decisions,
  public.daily_checkins,
  public.weekly_reviews,
  public.client_progress_entries
TO authenticated;
