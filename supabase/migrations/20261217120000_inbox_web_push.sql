-- Hide a delivery for one recipient without deleting a shared announcement
-- or changing its read statistics.
ALTER TABLE public.user_notifications ADD COLUMN IF NOT EXISTS dismissed_at timestamptz;
CREATE INDEX IF NOT EXISTS active_inbox_by_recipient
  ON public.user_notifications(user_id, created_at DESC) WHERE dismissed_at IS NULL;

CREATE OR REPLACE FUNCTION public.dismiss_my_notifications(p_scope text, p_id uuid DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  affected integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE insufficient_privilege; END IF;
  UPDATE public.user_notifications SET dismissed_at = now()
  WHERE user_id = auth.uid() AND dismissed_at IS NULL
    AND (p_scope = 'all' OR (p_scope = 'read' AND is_read)
      OR (p_scope = 'one' AND id = p_id));
  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END $$;
REVOKE ALL ON FUNCTION public.dismiss_my_notifications(text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dismiss_my_notifications(text,uuid) TO authenticated;

-- Browser endpoints and subscription keys are private. Only the sender can
-- read them, and only for a live session of the intended recipient.
CREATE TABLE IF NOT EXISTS public.web_push_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id uuid NOT NULL,
  endpoint text UNIQUE NOT NULL CHECK (length(endpoint) BETWEEN 20 AND 2048),
  p256dh text NOT NULL CHECK (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth_key text NOT NULL CHECK (auth_key ~ '^[A-Za-z0-9_-]{22}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.web_push_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_push_devices FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.web_push_devices TO service_role;
CREATE INDEX IF NOT EXISTS push_devices_user ON public.web_push_devices(user_id);

CREATE OR REPLACE FUNCTION public.my_web_push_device(
  p_action text, p_endpoint text, p_p256dh text DEFAULT NULL, p_auth text DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := auth.uid();
  sid uuid := (auth.jwt()->>'session_id')::uuid;
BEGIN
  IF uid IS NULL OR sid IS NULL THEN RAISE insufficient_privilege; END IF;
  IF p_action = 'remove' THEN
    DELETE FROM public.web_push_devices WHERE endpoint = p_endpoint AND user_id = uid;
    RETURN false;
  ELSIF p_action = 'register' THEN
    IF NOT EXISTS (SELECT FROM auth.sessions WHERE id = sid AND user_id = uid)
      OR NOT EXISTS (SELECT FROM public.profiles WHERE id = uid AND NOT is_suspended AND NOT is_deactivated)
    THEN RAISE insufficient_privilege; END IF;
    INSERT INTO public.web_push_devices(user_id,session_id,endpoint,p256dh,auth_key)
    VALUES(uid,sid,p_endpoint,p_p256dh,p_auth)
    ON CONFLICT(endpoint) DO UPDATE SET session_id = sid, p256dh = p_p256dh,
      auth_key = p_auth, updated_at = now()
      WHERE web_push_devices.user_id = uid;
    IF NOT FOUND THEN RAISE EXCEPTION 'Subscription belongs to another account'; END IF;
    -- Keep a bounded number of recent devices per user.
    DELETE FROM public.web_push_devices WHERE id IN (
      SELECT id FROM public.web_push_devices WHERE user_id = uid
      ORDER BY updated_at DESC, id OFFSET 10
    );
  END IF;
  RETURN EXISTS (SELECT FROM public.web_push_devices
    WHERE endpoint = p_endpoint AND user_id = uid AND session_id = sid);
END $$;
REVOKE ALL ON FUNCTION public.my_web_push_device(text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_web_push_device(text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.web_push_delivery(p_delivery_id uuid)
RETURNS TABLE(device_id uuid, endpoint text, p256dh text, auth_key text, title text, message text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT d.id, d.endpoint, d.p256dh, d.auth_key, n.title, n.message
  FROM public.user_notifications u
  JOIN public.notifications n ON n.id = u.notification_id
  JOIN public.web_push_devices d ON d.user_id = u.user_id
  JOIN auth.sessions s ON s.id = d.session_id AND s.user_id = d.user_id
  JOIN public.profiles p ON p.id = d.user_id
  WHERE u.id = p_delivery_id AND u.dismissed_at IS NULL AND NOT u.is_read
    AND NOT p.is_suspended AND NOT p.is_deactivated
    AND (s.not_after IS NULL OR s.not_after > now())
    AND d.updated_at <= u.created_at
$$;
REVOKE ALL ON FUNCTION public.web_push_delivery(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.web_push_delivery(uuid) TO service_role;
NOTIFY pgrst, 'reload schema';
