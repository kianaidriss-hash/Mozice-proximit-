-- ============================================================
-- Mozice core schema
-- ============================================================

CREATE TYPE public.user_role AS ENUM ('user', 'admin');
CREATE TYPE public.account_type AS ENUM ('hotel', 'apartment', 'restaurant', 'car_rental');
CREATE TYPE public.listing_status AS ENUM ('draft', 'pending', 'published', 'rejected', 'suspended', 'expired');
CREATE TYPE public.subscription_status AS ENUM ('trial', 'active', 'expired', 'suspended', 'cancelled');
CREATE TYPE public.payment_status AS ENUM ('succeeded', 'failed', 'pending');
CREATE TYPE public.billing_period AS ENUM ('monthly', 'yearly');
CREATE TYPE public.listing_event_type AS ENUM ('profile_view', 'listing_view', 'phone_click', 'whatsapp_click');
CREATE TYPE public.license_status AS ENUM ('active', 'expired', 'invalid', 'pending');

CREATE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- profiles
-- ------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  phone text,
  first_name text,
  last_name text,
  username text UNIQUE,
  city text,
  role public.user_role NOT NULL DEFAULT 'user',
  account_type public.account_type,
  secret_question text,
  secret_answer_hash text,
  secret_phrase_hash text,
  avatar_url text,
  is_suspended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.get_user_role(uid uuid) RETURNS public.user_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.profiles WHERE id = uid;
$$;

CREATE FUNCTION public.get_user_suspended(uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT is_suspended FROM public.profiles WHERE id = uid), false);
$$;

CREATE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT role = 'admin' FROM public.profiles WHERE id = auth.uid()), false);
$$;

CREATE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, phone, role, first_name, last_name, username, city, account_type)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.phone,
    'user'::public.user_role,
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'last_name',
    NEW.raw_user_meta_data->>'username',
    NEW.raw_user_meta_data->>'city',
    NULLIF(NEW.raw_user_meta_data->>'account_type', '')::public.account_type
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------
-- businesses
-- ------------------------------------------------------------
CREATE TABLE public.businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  account_type public.account_type NOT NULL,
  city text,
  district text,
  street text,
  address text,
  phone text,
  whatsapp text,
  latitude double precision,
  longitude double precision,
  maps_url text,
  opening_hours text,
  logo_url text,
  banner_url text,
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX businesses_owner_idx ON public.businesses (owner_id);
CREATE TRIGGER businesses_set_updated_at BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------
-- listings
-- ------------------------------------------------------------
CREATE TABLE public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  category public.account_type NOT NULL,
  title text NOT NULL,
  description text,
  city text,
  district text,
  street text,
  address text,
  phone text,
  whatsapp text,
  latitude double precision,
  longitude double precision,
  maps_url text,
  price_hour numeric(12,2),
  price_day numeric(12,2),
  price_night numeric(12,2),
  price_week numeric(12,2),
  price_month numeric(12,2),
  price_sejour numeric(12,2),
  currency text NOT NULL DEFAULT 'XAF',
  amenities text[] NOT NULL DEFAULT '{}',
  services text[] NOT NULL DEFAULT '{}',
  bedrooms integer,
  bathrooms integer,
  seats integer,
  transmission text,
  vehicle_brand text,
  vehicle_model text,
  vehicle_year integer,
  with_driver boolean,
  conditions text,
  opening_hours text,
  status public.listing_status NOT NULL DEFAULT 'draft',
  rejection_reason text,
  is_sponsored boolean NOT NULL DEFAULT false,
  is_verified boolean NOT NULL DEFAULT false,
  views_count integer NOT NULL DEFAULT 0,
  phone_clicks integer NOT NULL DEFAULT 0,
  whatsapp_clicks integer NOT NULL DEFAULT 0,
  rating_avg numeric(3,2) NOT NULL DEFAULT 0,
  reviews_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX listings_business_idx ON public.listings (business_id);
CREATE INDEX listings_owner_idx ON public.listings (owner_id);
CREATE INDEX listings_category_status_idx ON public.listings (category, status);
CREATE INDEX listings_city_idx ON public.listings (city);
CREATE TRIGGER listings_set_updated_at BEFORE UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------
-- listing_images
-- ------------------------------------------------------------
CREATE TABLE public.listing_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX listing_images_listing_idx ON public.listing_images (listing_id, sort_order);

-- ------------------------------------------------------------
-- restaurant_dishes
-- ------------------------------------------------------------
CREATE TABLE public.restaurant_dishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'Plats',
  name text NOT NULL,
  description text,
  price numeric(12,2) NOT NULL DEFAULT 0,
  image_url text,
  is_available boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX restaurant_dishes_listing_idx ON public.restaurant_dishes (listing_id, sort_order);

-- ------------------------------------------------------------
-- reviews
-- ------------------------------------------------------------
CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name text NOT NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviews_listing_idx ON public.reviews (listing_id, created_at DESC);

CREATE FUNCTION public.sync_listing_rating() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE lid uuid;
BEGIN
  lid := COALESCE(NEW.listing_id, OLD.listing_id);
  UPDATE public.listings l SET
    rating_avg = COALESCE((SELECT ROUND(AVG(r.rating)::numeric, 2) FROM public.reviews r WHERE r.listing_id = lid), 0),
    reviews_count = (SELECT COUNT(*) FROM public.reviews r WHERE r.listing_id = lid)
  WHERE l.id = lid;
  RETURN NULL;
END;
$$;
CREATE TRIGGER reviews_sync_rating AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.sync_listing_rating();

-- ------------------------------------------------------------
-- conversations / messages
-- ------------------------------------------------------------
CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  client_email text,
  client_phone text,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX conversations_owner_idx ON public.conversations (owner_id, last_message_at DESC);
CREATE INDEX conversations_client_idx ON public.conversations (client_id, last_message_at DESC);

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_role text NOT NULL DEFAULT 'client',
  body text,
  image_url text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_conversation_idx ON public.messages (conversation_id, created_at);

CREATE FUNCTION public.is_conversation_participant(cid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = cid AND (c.owner_id = auth.uid() OR c.client_id = auth.uid())
  );
$$;

CREATE FUNCTION public.touch_conversation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.conversations SET last_message_at = now() WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER messages_touch_conversation AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.touch_conversation();

-- ------------------------------------------------------------
-- favorites
-- ------------------------------------------------------------
CREATE TABLE public.favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, listing_id)
);

-- ------------------------------------------------------------
-- subscription_plans / subscriptions / payments / licenses
-- ------------------------------------------------------------
CREATE TABLE public.subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  account_type public.account_type NOT NULL,
  billing_period public.billing_period NOT NULL,
  price numeric(12,2) NOT NULL,
  currency text NOT NULL DEFAULT 'XAF',
  trial_days integer NOT NULL DEFAULT 7,
  features text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.subscription_plans(id) ON DELETE SET NULL,
  status public.subscription_status NOT NULL DEFAULT 'trial',
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX subscriptions_business_idx ON public.subscriptions (business_id, expires_at DESC);
CREATE TRIGGER subscriptions_set_updated_at BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.create_trial_subscription() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE days integer;
BEGIN
  SELECT COALESCE(MIN(trial_days), 7) INTO days
  FROM public.subscription_plans
  WHERE account_type = NEW.account_type AND is_active;
  INSERT INTO public.subscriptions (business_id, owner_id, status, started_at, expires_at)
  VALUES (NEW.id, NEW.owner_id, 'trial', now(), now() + make_interval(days => COALESCE(days, 7)));
  RETURN NEW;
END;
$$;
CREATE TRIGGER businesses_create_trial AFTER INSERT ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.create_trial_subscription();

CREATE FUNCTION public.business_is_visible(bid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.subscriptions s
    WHERE s.business_id = bid
      AND s.status IN ('trial', 'active')
      AND s.expires_at > now()
  );
$$;

CREATE FUNCTION public.listing_is_public(lid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = lid
      AND l.status = 'published'
      AND public.business_is_visible(l.business_id)
  );
$$;


CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  plan_id uuid REFERENCES public.subscription_plans(id) ON DELETE SET NULL,
  amount numeric(12,2) NOT NULL,
  currency text NOT NULL DEFAULT 'XAF',
  status public.payment_status NOT NULL DEFAULT 'pending',
  provider text NOT NULL DEFAULT 'chariow',
  reference text,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_owner_idx ON public.payments (owner_id, created_at DESC);

CREATE TABLE public.user_licenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  license_key text NOT NULL UNIQUE,
  plan_id uuid REFERENCES public.subscription_plans(id) ON DELETE SET NULL,
  status public.license_status NOT NULL DEFAULT 'pending',
  expires_at timestamptz,
  validated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- notifications / events / geo / settings / audit
-- ------------------------------------------------------------
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  type text NOT NULL DEFAULT 'info',
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications (user_id, created_at DESC);

CREATE TABLE public.listing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid REFERENCES public.listings(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  event_type public.listing_event_type NOT NULL,
  viewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX listing_events_business_idx ON public.listing_events (business_id, created_at DESC);

CREATE TABLE public.cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  country text NOT NULL DEFAULT 'Congo',
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.districts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  name text NOT NULL,
  UNIQUE (city_id, name)
);

CREATE TABLE public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.admin_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text,
  target_id text,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid REFERENCES public.listings(id) ON DELETE CASCADE,
  reporter_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================
-- RLS
-- ============================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_dishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY "Admins manage all profiles" ON public.profiles
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role IS NOT DISTINCT FROM public.get_user_role(auth.uid())
    AND is_suspended IS NOT DISTINCT FROM public.get_user_suspended(auth.uid())
  );

CREATE VIEW public.public_profiles AS
  SELECT id, username, first_name, last_name, avatar_url, city FROM public.profiles;

-- businesses
CREATE POLICY "Public reads visible businesses" ON public.businesses
  FOR SELECT TO anon, authenticated USING (public.business_is_visible(id));
CREATE POLICY "Owners read own business" ON public.businesses
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Owners insert business" ON public.businesses
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners update business" ON public.businesses
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners delete business" ON public.businesses
  FOR DELETE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Admins manage businesses" ON public.businesses
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- listings
CREATE POLICY "Public reads visible published listings" ON public.listings
  FOR SELECT TO anon, authenticated
  USING (status = 'published' AND public.business_is_visible(business_id));
CREATE POLICY "Owners read own listings" ON public.listings
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Owners insert listings" ON public.listings
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners update own listings" ON public.listings
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners delete own listings" ON public.listings
  FOR DELETE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Admins manage listings" ON public.listings
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- listing_images
CREATE POLICY "Public reads images of public listings" ON public.listing_images
  FOR SELECT TO anon, authenticated USING (public.listing_is_public(listing_id));
CREATE POLICY "Owners read own images" ON public.listing_images
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Owners insert images" ON public.listing_images
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners update images" ON public.listing_images
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners delete images" ON public.listing_images
  FOR DELETE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Admins manage images" ON public.listing_images
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- restaurant_dishes
CREATE POLICY "Public reads dishes of public listings" ON public.restaurant_dishes
  FOR SELECT TO anon, authenticated USING (public.listing_is_public(listing_id));
CREATE POLICY "Owners read own dishes" ON public.restaurant_dishes
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Owners insert dishes" ON public.restaurant_dishes
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners update dishes" ON public.restaurant_dishes
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners delete dishes" ON public.restaurant_dishes
  FOR DELETE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Admins manage dishes" ON public.restaurant_dishes
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- reviews
CREATE POLICY "Public reads reviews of public listings" ON public.reviews
  FOR SELECT TO anon, authenticated USING (public.listing_is_public(listing_id));
CREATE POLICY "Authors read own reviews" ON public.reviews
  FOR SELECT TO authenticated USING (author_id = auth.uid());
CREATE POLICY "Authenticated create reviews" ON public.reviews
  FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid());
CREATE POLICY "Authors update own reviews" ON public.reviews
  FOR UPDATE TO authenticated USING (author_id = auth.uid()) WITH CHECK (author_id = auth.uid());
CREATE POLICY "Authors delete own reviews" ON public.reviews
  FOR DELETE TO authenticated USING (author_id = auth.uid());
CREATE POLICY "Admins manage reviews" ON public.reviews
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- conversations
CREATE POLICY "Owners read conversations" ON public.conversations
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Clients read own conversations" ON public.conversations
  FOR SELECT TO authenticated USING (client_id = auth.uid());
CREATE POLICY "Clients create conversations" ON public.conversations
  FOR INSERT TO authenticated WITH CHECK (client_id = auth.uid());
CREATE POLICY "Owners update conversations" ON public.conversations
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Admins manage conversations" ON public.conversations
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- messages
CREATE POLICY "Participants read messages" ON public.messages
  FOR SELECT TO authenticated USING (public.is_conversation_participant(conversation_id));
CREATE POLICY "Participants send messages" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND public.is_conversation_participant(conversation_id));
CREATE POLICY "Participants update messages" ON public.messages
  FOR UPDATE TO authenticated USING (public.is_conversation_participant(conversation_id))
  WITH CHECK (public.is_conversation_participant(conversation_id));
CREATE POLICY "Admins manage messages" ON public.messages
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- favorites
CREATE POLICY "Users read own favorites" ON public.favorites
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users insert own favorites" ON public.favorites
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users delete own favorites" ON public.favorites
  FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins manage favorites" ON public.favorites
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- subscription_plans
CREATE POLICY "Public reads active plans" ON public.subscription_plans
  FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY "Admins manage plans" ON public.subscription_plans
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- subscriptions
CREATE POLICY "Owners read own subscriptions" ON public.subscriptions
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Admins manage subscriptions" ON public.subscriptions
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- payments
CREATE POLICY "Owners read own payments" ON public.payments
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Admins manage payments" ON public.payments
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- user_licenses
CREATE POLICY "Owners read own licenses" ON public.user_licenses
  FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Admins manage licenses" ON public.user_licenses
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- notifications
CREATE POLICY "Users read own notifications" ON public.notifications
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users update own notifications" ON public.notifications
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users delete own notifications" ON public.notifications
  FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins manage notifications" ON public.notifications
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- listing_events
CREATE POLICY "Anyone records events" ON public.listing_events
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Owners read own events" ON public.listing_events
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid()));
CREATE POLICY "Admins manage events" ON public.listing_events
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- cities / districts
CREATE POLICY "Public reads cities" ON public.cities
  FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY "Admins manage cities" ON public.cities
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Public reads districts" ON public.districts
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage districts" ON public.districts
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- platform_settings
CREATE POLICY "Public reads settings" ON public.platform_settings
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage settings" ON public.platform_settings
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- admin_logs
CREATE POLICY "Admins read logs" ON public.admin_logs
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admins write logs" ON public.admin_logs
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

-- reports
CREATE POLICY "Users create reports" ON public.reports
  FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
CREATE POLICY "Users read own reports" ON public.reports
  FOR SELECT TO authenticated USING (reporter_id = auth.uid());
CREATE POLICY "Admins manage reports" ON public.reports
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================
-- RPC: event tracking
-- ============================================================
CREATE FUNCTION public.track_listing_event(p_listing_id uuid, p_event_type public.listing_event_type)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE bid uuid;
BEGIN
  SELECT business_id INTO bid FROM public.listings WHERE id = p_listing_id;
  IF bid IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO public.listing_events (listing_id, business_id, event_type, viewer_id)
  VALUES (p_listing_id, bid, p_event_type, auth.uid());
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

-- ============================================================
-- Storage policies
-- ============================================================
CREATE POLICY "Public read images bucket" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'images');
CREATE POLICY "Authenticated upload images bucket" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Owners update images bucket" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Owners delete images bucket" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'images' AND (storage.foldername(name))[1] = auth.uid()::text);
