DO $e2e$
BEGIN
  EXECUTE 'GRANT USAGE ON SCHEMA public TO service_role';
  EXECUTE 'GRANT INSERT, SELECT, UPDATE ON TABLE public.profiles, public.user_roles TO service_role';
  EXECUTE 'GRANT INSERT, SELECT ON TABLE public.clients, public.plan_versions TO service_role';
  EXECUTE 'GRANT INSERT, SELECT, UPDATE ON TABLE public.nutrition_plans TO service_role';
  EXECUTE 'GRANT INSERT ON TABLE public.client_progress_entries, public.training_plans, public.daily_checkins, public.coach_messages TO service_role';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.e2e_force_delete_test_user(text), public.e2e_test_user_exists(text) TO service_role';
END
$e2e$;
