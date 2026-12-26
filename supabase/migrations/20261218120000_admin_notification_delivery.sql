-- Each send creates a fresh notification ID. The inbox allows repeated
-- user/notification pairs, so a targeted ON CONFLICT has no matching index.
CREATE OR REPLACE FUNCTION public.send_notification_rpc(
  p_title TEXT,
  p_message TEXT,
  p_type TEXT DEFAULT 'system',
  p_link TEXT DEFAULT NULL,
  p_target_user_id UUID DEFAULT NULL, -- NULL means broadcast to Everyone
  p_admin_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_notif_id UUID;
  v_inserted_count INTEGER := 0;
  v_caller_id UUID;
BEGIN
  -- 1. Strictly enforce Admin role on the caller
  IF public.is_admin() IS NOT TRUE THEN
    RAISE EXCEPTION 'Access denied: Only administrators can dispatch notifications.';
  END IF;

  v_caller_id := auth.uid();

  -- 2. Validate parameters
  IF p_title IS NULL OR TRIM(p_title) = '' THEN
    RAISE EXCEPTION 'Notification title is required.';
  END IF;
  IF p_message IS NULL OR TRIM(p_message) = '' THEN
    RAISE EXCEPTION 'Notification message is required.';
  END IF;

  -- 3. Insert master notification
  INSERT INTO public.notifications (
    title,
    message,
    type,
    link,
    created_by
  )
  VALUES (
    TRIM(p_title),
    TRIM(p_message),
    COALESCE(p_type, 'system'),
    p_link,
    v_caller_id
  )
  RETURNING id INTO v_notif_id;

  -- 4. Insert user_notifications recipient records
  IF p_target_user_id IS NOT NULL THEN
    -- Specific user delivery
    INSERT INTO public.user_notifications (user_id, notification_id, is_read)
    VALUES (p_target_user_id, v_notif_id, FALSE);
    v_inserted_count := 1;
  ELSE
    -- Broadcast to Everyone: insert for all registered profiles
    INSERT INTO public.user_notifications (user_id, notification_id, is_read)
    SELECT id, v_notif_id, FALSE
    FROM public.profiles;
    GET DIAGNOSTICS v_inserted_count = ROW_COUNT;
  END IF;

  RETURN json_build_object(
    'success', true,
    'notification_id', v_notif_id,
    'recipients_count', v_inserted_count
  );
END;
$$;

-- Restrict execution permissions
REVOKE ALL ON FUNCTION public.send_notification_rpc(TEXT, TEXT, TEXT, TEXT, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_notification_rpc(TEXT, TEXT, TEXT, TEXT, UUID, UUID) TO authenticated;
