-- ============================================================
-- Mozice reference data
-- ============================================================

INSERT INTO public.cities (name, country) VALUES
  ('Brazzaville', 'Congo'),
  ('Pointe-Noire', 'Congo'),
  ('Dolisie', 'Congo'),
  ('Nkayi', 'Congo'),
  ('Ouesso', 'Congo'),
  ('Owando', 'Congo'),
  ('Impfondo', 'Congo'),
  ('Madingou', 'Congo'),
  ('Kinkala', 'Congo'),
  ('Sibiti', 'Congo'),
  ('Mossendjo', 'Congo'),
  ('Djambala', 'Congo'),
  ('Gamboma', 'Congo'),
  ('Ewo', 'Congo'),
  ('Dakar', 'Sénégal'),
  ('Abidjan', 'Côte d''Ivoire'),
  ('Douala', 'Cameroun'),
  ('Yaoundé', 'Cameroun'),
  ('Libreville', 'Gabon'),
  ('Kinshasa', 'RD Congo');

INSERT INTO public.districts (city_id, name)
SELECT c.id, d.name FROM public.cities c
JOIN (VALUES
  ('Brazzaville', 'Bacongo'),
  ('Brazzaville', 'Makélékélé'),
  ('Brazzaville', 'Poto-Poto'),
  ('Brazzaville', 'Moungali'),
  ('Brazzaville', 'Ouenzé'),
  ('Brazzaville', 'Talangaï'),
  ('Brazzaville', 'Mfilou'),
  ('Brazzaville', 'Madibou'),
  ('Brazzaville', 'Djiri'),
  ('Brazzaville', 'Centre-ville'),
  ('Pointe-Noire', 'Lumumba'),
  ('Pointe-Noire', 'Tié-Tié'),
  ('Pointe-Noire', 'Loandjili'),
  ('Pointe-Noire', 'Mongo-Poukou'),
  ('Pointe-Noire', 'Ngoyo'),
  ('Pointe-Noire', 'Centre-ville'),
  ('Dolisie', 'Centre'),
  ('Dolisie', 'Mangemba'),
  ('Nkayi', 'Centre'),
  ('Ouesso', 'Centre')
) AS d(city, name) ON d.city = c.name;

INSERT INTO public.subscription_plans (name, account_type, billing_period, price, currency, trial_days, features) VALUES
  ('Hôtel — Mensuel', 'hotel', 'monthly', 49000, 'XAF', 7, ARRAY['Annonces illimitées', 'Galerie photos', 'Messagerie client', 'Statistiques détaillées', 'Badge vérifié']),
  ('Hôtel — Annuel', 'hotel', 'yearly', 490000, 'XAF', 7, ARRAY['Annonces illimitées', 'Galerie photos', 'Messagerie client', 'Statistiques détaillées', 'Badge vérifié', '2 mois offerts']),
  ('Appartement — Mensuel', 'apartment', 'monthly', 29000, 'XAF', 7, ARRAY['Annonces illimitées', 'Galerie photos', 'Messagerie client', 'Statistiques détaillées']),
  ('Appartement — Annuel', 'apartment', 'yearly', 290000, 'XAF', 7, ARRAY['Annonces illimitées', 'Galerie photos', 'Messagerie client', 'Statistiques détaillées', '2 mois offerts']),
  ('Restaurant — Mensuel', 'restaurant', 'monthly', 39000, 'XAF', 7, ARRAY['Annonces illimitées', 'Menu et plats illimités', 'Messagerie client', 'Statistiques détaillées']),
  ('Restaurant — Annuel', 'restaurant', 'yearly', 390000, 'XAF', 7, ARRAY['Annonces illimitées', 'Menu et plats illimités', 'Messagerie client', 'Statistiques détaillées', '2 mois offerts']),
  ('Location de voitures — Mensuel', 'car_rental', 'monthly', 34000, 'XAF', 7, ARRAY['Annonces illimitées', 'Galerie photos', 'Messagerie client', 'Statistiques détaillées']),
  ('Location de voitures — Annuel', 'car_rental', 'yearly', 340000, 'XAF', 7, ARRAY['Annonces illimitées', 'Galerie photos', 'Messagerie client', 'Statistiques détaillées', '2 mois offerts']);

INSERT INTO public.platform_settings (key, value) VALUES
  ('site_name', '"Mozice"'::jsonb),
  ('tagline', '"Trouvez et réservez tout au même endroit."'::jsonb),
  ('hero_title', '"Trouvez et réservez tout au même endroit."'::jsonb),
  ('hero_subtitle', '"Hôtels, appartements, restaurants et location de voitures à portée de clic."'::jsonb),
  ('support_email', '"support@mozice.com"'::jsonb),
  ('support_phone', '"+242 06 000 00 00"'::jsonb),
  ('primary_color', '"#0E9F6E"'::jsonb),
  ('logo_url', '""'::jsonb),
  ('maps_api_key', '"AIzaSyB_LJOYJL-84SMuxNB7LtRGhxEQLjswvy0"'::jsonb),
  ('chariow_checkout_url', '"https://chariow.dev/"'::jsonb),
  ('trial_days', '7'::jsonb),
  ('terms', '"Mozice met en relation les clients et les professionnels de l''hébergement, de la restauration et de la location de véhicules. Les informations publiées relèvent de la responsabilité de chaque professionnel."'::jsonb),
  ('privacy', '"Mozice collecte uniquement les données nécessaires à la création de compte, à la publication d''annonces et à la mise en relation. Les données ne sont jamais revendues à des tiers."'::jsonb);
