-- ============================================================
-- 1. Vidéo facultative sur les annonces
-- ============================================================
ALTER TABLE public.listings
  ADD COLUMN video_url text,
  ADD COLUMN video_thumbnail_url text;

-- ============================================================
-- 2. Flux de vidéos verticales (type TikTok)
-- ============================================================
CREATE TABLE public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  video_url text NOT NULL,
  thumbnail_url text,
  caption text,
  likes_count integer NOT NULL DEFAULT 0,
  comments_count integer NOT NULL DEFAULT 0,
  views_count integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX videos_created_at_idx ON public.videos (created_at DESC);
CREATE INDEX videos_user_id_idx ON public.videos (user_id);
CREATE INDEX videos_business_id_idx ON public.videos (business_id);
CREATE INDEX videos_listing_id_idx ON public.videos (listing_id);

CREATE TRIGGER videos_set_updated_at
  BEFORE UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.video_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT video_likes_unique UNIQUE (video_id, user_id)
);

CREATE INDEX video_likes_video_id_idx ON public.video_likes (video_id);
CREATE INDEX video_likes_user_id_idx ON public.video_likes (user_id);

CREATE TABLE public.video_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX video_comments_video_id_idx ON public.video_comments (video_id, created_at DESC);
CREATE INDEX video_comments_user_id_idx ON public.video_comments (user_id);

-- Compteurs dénormalisés maintenus par trigger
CREATE OR REPLACE FUNCTION public.sync_video_likes_count() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.videos SET likes_count = likes_count + 1 WHERE id = NEW.video_id;
    RETURN NEW;
  END IF;
  UPDATE public.videos SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = OLD.video_id;
  RETURN OLD;
END;
$$;

CREATE TRIGGER video_likes_sync_count
  AFTER INSERT OR DELETE ON public.video_likes
  FOR EACH ROW EXECUTE FUNCTION public.sync_video_likes_count();

CREATE OR REPLACE FUNCTION public.sync_video_comments_count() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.videos SET comments_count = comments_count + 1 WHERE id = NEW.video_id;
    RETURN NEW;
  END IF;
  UPDATE public.videos SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = OLD.video_id;
  RETURN OLD;
END;
$$;

CREATE TRIGGER video_comments_sync_count
  AFTER INSERT OR DELETE ON public.video_comments
  FOR EACH ROW EXECUTE FUNCTION public.sync_video_comments_count();

-- Compteur de vues appelable par les visiteurs anonymes
CREATE OR REPLACE FUNCTION public.track_video_view(p_video_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.videos SET views_count = views_count + 1 WHERE id = p_video_id AND is_published;
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_video_view(uuid) TO anon, authenticated;

-- ============================================================
-- 3. RLS
-- ============================================================
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "videos_anon_read" ON public.videos
  FOR SELECT TO anon USING (is_published);

CREATE POLICY "videos_auth_read" ON public.videos
  FOR SELECT TO authenticated
  USING (is_published OR user_id = auth.uid() OR public.is_admin());

CREATE POLICY "videos_auth_insert" ON public.videos
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE POLICY "videos_auth_update" ON public.videos
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "videos_auth_delete" ON public.videos
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "video_likes_anon_read" ON public.video_likes
  FOR SELECT TO anon USING (true);

CREATE POLICY "video_likes_auth_read" ON public.video_likes
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "video_likes_auth_insert" ON public.video_likes
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE POLICY "video_likes_auth_update" ON public.video_likes
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "video_likes_auth_delete" ON public.video_likes
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "video_comments_anon_read" ON public.video_comments
  FOR SELECT TO anon USING (true);

CREATE POLICY "video_comments_auth_read" ON public.video_comments
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "video_comments_auth_insert" ON public.video_comments
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE POLICY "video_comments_auth_update" ON public.video_comments
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "video_comments_auth_delete" ON public.video_comments
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- ============================================================
-- 4. Bucket vidéos (lecture publique, écriture authentifiée)
-- ============================================================
CREATE POLICY "Public read videos bucket" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'videos');

CREATE POLICY "Authenticated upload videos bucket" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'videos');

CREATE POLICY "Owners update videos bucket" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'videos') WITH CHECK (bucket_id = 'videos');

CREATE POLICY "Owners delete videos bucket" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'videos');

-- ============================================================
-- 5. Gestion de l'essai gratuit par l'administrateur
-- ============================================================
INSERT INTO public.platform_settings (key, value)
VALUES ('trial_enabled', 'true')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.create_trial_subscription() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  days integer;
  enabled boolean;
BEGIN
  SELECT COALESCE((SELECT value::boolean FROM public.platform_settings WHERE key = 'trial_enabled'), true)
    INTO enabled;
  IF NOT enabled THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE((SELECT value::integer FROM public.platform_settings WHERE key = 'trial_days'), 7)
    INTO days;
  IF days IS NULL OR days <= 0 THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.subscriptions (business_id, owner_id, status, started_at, expires_at)
  VALUES (NEW.id, NEW.owner_id, 'trial', now(), now() + make_interval(days => days));
  RETURN NEW;
END;
$$;

-- Expiration automatique des essais + notification au professionnel
CREATE OR REPLACE FUNCTION public.expire_trials() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  affected integer := 0;
BEGIN
  WITH expired AS (
    UPDATE public.subscriptions
    SET status = 'expired', updated_at = now()
    WHERE status = 'trial' AND expires_at IS NOT NULL AND expires_at < now()
    RETURNING id, owner_id
  ), notified AS (
    INSERT INTO public.notifications (user_id, title, body, type, link)
    SELECT owner_id,
           'Période d''essai terminée',
           'Votre essai gratuit est terminé. Souscrivez un abonnement pour réactiver la visibilité de vos annonces.',
           'subscription',
           '/pro/subscription'
    FROM expired
    RETURNING 1
  )
  SELECT count(*) INTO affected FROM notified;

  RETURN affected;
END;
$$;

CREATE EXTENSION pg_cron;

SELECT cron.schedule(
  'mozice-expire-trials',
  '15 1 * * *',
  $$SELECT public.expire_trials();$$
);

-- ============================================================
-- 6. Vidéos de démonstration du flux vertical
-- ============================================================
INSERT INTO public.videos (user_id, business_id, listing_id, video_url, thumbnail_url, caption, likes_count, comments_count, views_count, is_published)
SELECT
  '524be228-e431-4bd3-a687-135945df92b2'::uuid,
  b.id,
  l.id,
  v.video_url,
  v.thumbnail_url,
  v.caption,
  v.likes_count,
  v.comments_count,
  v.views_count,
  true
FROM (VALUES
  ('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
   'https://images.unsplash.com/photo-1445019980597-93fa8acb246c?w=800&q=80',
   'Suite Junior Horizon : la vue piscine au réveil. Réservez votre séjour à Brazzaville.', 248, 12, 3120),
  ('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
   'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=800&q=80',
   'Notre rooftop à Pointe-Noire au coucher du soleil. Un moment suspendu.', 512, 34, 8740),
  ('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
   'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80',
   'Appartement meublé tout juste rénové, prêt à vous accueillir.', 176, 8, 2210),
  ('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
   'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&q=80',
   'Location de voiture avec chauffeur : arrivez sereinement, repartez librement.', 389, 21, 5640),
  ('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
   'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&q=80',
   'Cuisine ouverte, produits frais : le service du soir chez Mozice Resto.', 634, 47, 10230),
  ('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
   'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&q=80',
   'Le hall de l''hôtel, pensé pour votre confort dès l''arrivée.', 297, 15, 4180)
) AS v(video_url, thumbnail_url, caption, likes_count, comments_count, views_count)
LEFT JOIN LATERAL (
  SELECT id FROM public.businesses ORDER BY created_at LIMIT 1
) b ON true
LEFT JOIN LATERAL (
  SELECT id FROM public.listings WHERE status = 'published' ORDER BY created_at LIMIT 1
) l ON true;
