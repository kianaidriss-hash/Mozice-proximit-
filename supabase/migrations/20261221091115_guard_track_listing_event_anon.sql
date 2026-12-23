CREATE OR REPLACE FUNCTION public.track_listing_event(p_listing_id uuid, p_event_type public.listing_event_type)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  bid uuid;
  vid uuid;
BEGIN
  vid := CASE WHEN auth.role() = 'authenticated' THEN auth.uid() ELSE NULL END;

  SELECT business_id INTO bid FROM public.listings WHERE id = p_listing_id;
  IF bid IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.listing_events (listing_id, business_id, event_type, viewer_id)
  VALUES (p_listing_id, bid, p_event_type, vid);

  IF p_event_type = 'listing_view' THEN
    UPDATE public.listings SET views_count = views_count + 1 WHERE id = p_listing_id;
  ELSIF p_event_type = 'phone_click' THEN
    UPDATE public.listings SET phone_clicks = phone_clicks + 1 WHERE id = p_listing_id;
  ELSIF p_event_type = 'whatsapp_click' THEN
    UPDATE public.listings SET whatsapp_clicks = whatsapp_clicks + 1 WHERE id = p_listing_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_listing_event(uuid, public.listing_event_type) TO anon, authenticated;
