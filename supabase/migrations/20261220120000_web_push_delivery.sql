-- Run after 20261217120000_inbox_web_push.sql. This migration does not send
-- existing messages. To activate the relay see docs/web-push.md.
CREATE OR REPLACE FUNCTION public.inbox_push_route()
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  -- Prefer an existing Supabase Database Webhook. Never send a second copy.
  IF EXISTS (
    SELECT FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_proc p ON p.oid = t.tgfoid
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE t.tgrelid = 'public.user_notifications'::regclass AND t.tgenabled IN ('O','A') AND (t.tgtype & 4) = 4
      AND n.nspname = 'supabase_functions' AND p.proname = 'http_request'
      AND position('/api/web-push' IN encode(t.tgargs, 'escape')) > 0
  ) THEN RETURN 'webhook'; END IF;

  IF to_regclass('vault.decrypted_secrets') IS NOT NULL
    AND to_regnamespace('net') IS NOT NULL THEN
    IF EXISTS (SELECT FROM vault.decrypted_secrets WHERE name='pixel_minds_push_url'
      AND decrypted_secret ~ '^https://[A-Za-z0-9.-]+/api/web-push$')
      AND EXISTS (SELECT FROM vault.decrypted_secrets WHERE name='pixel_minds_push_secret'
        AND length(decrypted_secret) >= 32) THEN RETURN 'relay'; END IF;
  END IF;
  RETURN 'missing';
END $$;
REVOKE ALL ON FUNCTION public.inbox_push_route() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dispatch_inbox_push()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  target text;
  secret text;
BEGIN
  IF NEW.is_read OR NEW.dismissed_at IS NOT NULL OR
    NOT EXISTS (SELECT FROM public.web_push_devices WHERE user_id = NEW.user_id)
  THEN RETURN NEW; END IF;

  IF public.inbox_push_route() <> 'relay' THEN RETURN NEW; END IF;
  SELECT decrypted_secret INTO target FROM vault.decrypted_secrets WHERE name='pixel_minds_push_url';
  IF target IS NULL OR target !~ '^https://[A-Za-z0-9.-]+/api/web-push$' THEN RETURN NEW; END IF;
  SELECT decrypted_secret INTO secret FROM vault.decrypted_secrets WHERE name='pixel_minds_push_secret';
  IF secret IS NULL OR length(secret) < 32 THEN RETURN NEW; END IF;
  -- pg_net starts after commit. Send only the delivery ID, never the message or device keys.
  PERFORM net.http_post(
    url := target,
    headers := jsonb_build_object('Content-Type','application/json','x-push-secret',secret),
    body := jsonb_build_object('type','INSERT','schema','public','table','user_notifications',
      'record',jsonb_build_object('id',NEW.id)),
    timeout_milliseconds := 10000
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Push outages must never roll back the inbox entry or its parent transaction.
  RAISE WARNING 'Pixel Minds could not queue a Web Push request (%)', SQLSTATE;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.dispatch_inbox_push() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS pixel_minds_inbox_push ON public.user_notifications;
CREATE TRIGGER pixel_minds_inbox_push AFTER INSERT ON public.user_notifications
  FOR EACH ROW EXECUTE FUNCTION public.dispatch_inbox_push();

-- A fixed, rate-limited test follows exactly the same route as a normal inbox delivery.
ALTER TABLE public.web_push_devices ADD COLUMN IF NOT EXISTS last_test_at timestamptz;
CREATE OR REPLACE FUNCTION public.test_my_web_push(p_endpoint text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  owner_id uuid := auth.uid();
  sid uuid := (auth.jwt()->>'session_id')::uuid;
  note_id uuid;
  delivery_id uuid;
BEGIN
  IF NOT EXISTS (
    SELECT FROM public.web_push_devices d
    JOIN auth.sessions s ON s.id = d.session_id AND s.user_id = d.user_id
    JOIN public.profiles p ON p.id = d.user_id
    WHERE d.user_id = owner_id AND d.session_id = sid AND d.endpoint = p_endpoint
      AND NOT p.is_suspended AND NOT p.is_deactivated
      AND (s.not_after IS NULL OR s.not_after > now())
  ) THEN RAISE insufficient_privilege; END IF;
  IF public.inbox_push_route() = 'missing' THEN
    RAISE EXCEPTION 'Push webhook is missing';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  IF EXISTS (SELECT FROM public.web_push_devices WHERE user_id = owner_id
    AND last_test_at > now() - interval '1 minute') THEN
    RAISE EXCEPTION 'Wait one minute between push tests';
  END IF;
  UPDATE public.web_push_devices SET last_test_at=now()
    WHERE user_id=owner_id AND session_id=sid AND endpoint=p_endpoint;
  INSERT INTO public.notifications(title,message,type,created_by)
    VALUES ('Pixel Minds push test','This is your test notification.','system',owner_id)
    RETURNING id INTO note_id;
  INSERT INTO public.user_notifications(user_id,notification_id)
    VALUES(owner_id,note_id) RETURNING id INTO delivery_id;
  RETURN delivery_id;
END $$;
REVOKE ALL ON FUNCTION public.test_my_web_push(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.test_my_web_push(text) TO authenticated;
NOTIFY pgrst, 'reload schema';

-- Reconnect only an existing opt-in for this same account and browser.
-- Do not move the delivery cutoff when the current binding is already valid.
CREATE OR REPLACE FUNCTION public.resume_my_web_push(p_endpoint text, p_p256dh text, p_auth text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  binding public.web_push_devices;
BEGIN
  SELECT * INTO binding FROM public.web_push_devices
    WHERE user_id=auth.uid() AND endpoint=p_endpoint FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF binding.session_id=(auth.jwt()->>'session_id')::uuid AND binding.p256dh=p_p256dh
    AND binding.auth_key=p_auth THEN RETURN true; END IF;
  RETURN public.my_web_push_device('register',p_endpoint,p_p256dh,p_auth);
END $$;
REVOKE ALL ON FUNCTION public.resume_my_web_push(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resume_my_web_push(text,text,text) TO authenticated;
NOTIFY pgrst, 'reload schema';
