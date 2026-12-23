-- ============================================================
-- Promote the platform owner account and seed showcase content
-- ============================================================

UPDATE auth.users
SET email_confirmed_at = COALESCE(email_confirmed_at, now())
WHERE email = 'immocongo@idriss.com';

UPDATE public.profiles
SET role = 'admin'::public.user_role,
    first_name = 'Idriss',
    last_name = 'Immocongo',
    username = 'immocongo',
    city = 'Brazzaville'
WHERE email = 'immocongo@idriss.com';

-- Showcase businesses owned by the platform account
INSERT INTO public.businesses (owner_id, name, description, account_type, city, district, street, address, phone, whatsapp, latitude, longitude, maps_url, opening_hours, is_verified)
SELECT p.id, v.name, v.description, v.account_type::public.account_type, v.city, v.district, v.street, v.address, v.phone, v.whatsapp, v.lat, v.lng, v.maps, v.hours, true
FROM public.profiles p
CROSS JOIN (VALUES
  ('Hôtel & Résidence Horizon', 'Hôtellerie haut de gamme au cœur de Brazzaville : chambres climatisées, piscine, restaurant et salle de conférence.', 'hotel', 'Brazzaville', 'Centre-ville', 'Avenue Amilcar Cabral', 'Avenue Amilcar Cabral, Centre-ville, Brazzaville', '+242 06 512 34 56', '+242 06 512 34 56', -4.2694, 15.2712, 'https://www.google.com/maps?q=-4.2694,15.2712', '24h/24', true),
  ('Horizon Appartements', 'Appartements meublés et studios en location courte et longue durée, entièrement équipés.', 'apartment', 'Brazzaville', 'Bacongo', 'Rue Mbochis', 'Rue Mbochis, Bacongo, Brazzaville', '+242 06 478 90 12', '+242 06 478 90 12', -4.2836, 15.2681, 'https://www.google.com/maps?q=-4.2836,15.2681', '08h00 - 20h00', true),
  ('L''Horizon Gourmand', 'Cuisine congolaise et internationale, produits frais du marché, terrasse ombragée.', 'restaurant', 'Brazzaville', 'Poto-Poto', 'Avenue de la Paix', 'Avenue de la Paix, Poto-Poto, Brazzaville', '+242 05 331 22 88', '+242 05 331 22 88', -4.2741, 15.2795, 'https://www.google.com/maps?q=-4.2741,15.2795', '11h00 - 23h00', true),
  ('Horizon Rent A Car', 'Location de véhicules avec ou sans chauffeur, courte et longue durée, assistance 24h.', 'car_rental', 'Pointe-Noire', 'Centre-ville', 'Boulevard Général de Gaulle', 'Boulevard Général de Gaulle, Centre-ville, Pointe-Noire', '+242 06 990 45 77', '+242 06 990 45 77', -4.7889, 11.8653, 'https://www.google.com/maps?q=-4.7889,11.8653', '07h00 - 21h00', true)
) AS v(name, description, account_type, city, district, street, address, phone, whatsapp, lat, lng, maps, hours)
WHERE p.email = 'immocongo@idriss.com';

-- Showcase listings
INSERT INTO public.listings (
  business_id, owner_id, category, title, description, city, district, street, address, phone, whatsapp,
  latitude, longitude, maps_url, price_hour, price_day, price_night, price_week, price_month, price_sejour,
  amenities, services, bedrooms, bathrooms, seats, transmission, vehicle_brand, vehicle_model, vehicle_year,
  with_driver, conditions, opening_hours, status, is_sponsored, is_verified
)
SELECT b.id, b.owner_id, v.category::public.account_type, v.title, v.description, b.city, b.district, b.street, b.address, b.phone, b.whatsapp,
  b.latitude, b.longitude, b.maps_url, v.price_hour, v.price_day, v.price_night, v.price_week, v.price_month, v.price_sejour,
  v.amenities::text[], v.services::text[], v.bedrooms, v.bathrooms, v.seats, v.transmission, v.brand, v.model, v.year,
  v.with_driver, v.conditions, v.hours, 'published'::public.listing_status, v.sponsored, true
FROM public.businesses b
JOIN (VALUES
  ('Hôtel & Résidence Horizon', 'hotel', 'Grand Hôtel Horizon', 'Un hôtel 4 étoiles au centre de Brazzaville avec piscine extérieure, spa et restaurant gastronomique. Chambres insonorisées, climatisation, Wi-Fi fibre et parking sécurisé.', 15000::numeric, 85000::numeric, 85000::numeric, NULL::numeric, NULL::numeric, 420000::numeric, '{Piscine,Wi-Fi,Climatisation,Parking,Restaurant,Spa,Salle de sport,Petit-déjeuner}', '{Réception 24h,Blanchisserie,Navette aéroport,Salle de conférence}', 1, 1, NULL::integer, NULL, NULL, NULL, NULL::integer, NULL::boolean, 'Annulation gratuite jusqu''à 48h avant l''arrivée. Pièce d''identité requise.', '24h/24', true),
  ('Hôtel & Résidence Horizon', 'hotel', 'Suite Junior Horizon — Vue Piscine', 'Suite de 45 m² avec balcon donnant sur la piscine, coin salon séparé, lit king size et salle de bain en marbre. Idéale pour les séjours longue durée.', 20000::numeric, 120000::numeric, 120000::numeric, NULL::numeric, NULL::numeric, 600000::numeric, '{Piscine,Wi-Fi,Climatisation,Balcon,Minibar,Coffre-fort,Bureau}', '{Réception 24h,Room service,Blanchisserie}', 1, 1, NULL::integer, NULL, NULL, NULL, NULL::integer, NULL::boolean, 'Annulation gratuite jusqu''à 48h avant l''arrivée.', '24h/24', false),
  ('Horizon Appartements', 'apartment', 'Appartement Lumineux Vue Canal', 'Appartement de 2 chambres entièrement meublé, cuisine équipée, salon spacieux et balcon avec vue dégagée. Quartier calme à 10 minutes du centre.', 5000::numeric, 70000::numeric, 65000::numeric, NULL::numeric, 900000::numeric, 380000::numeric, '{Wi-Fi,Cuisine équipée,Climatisation,Machine à laver,Balcon,Parking}', '{Ménage hebdomadaire,Eau et électricité inclus}', 2, 1, NULL::integer, NULL, NULL, NULL, NULL::integer, NULL::boolean, 'Caution d''un mois. Séjour minimum 2 nuits.', '08h00 - 20h00', true),
  ('Horizon Appartements', 'apartment', 'Studio Cosy Bacongo', 'Studio moderne de 30 m², idéal pour un voyageur seul ou un couple. Proche des commerces et des transports.', 3000::numeric, 35000::numeric, 32000::numeric, NULL::numeric, 450000::numeric, 190000::numeric, '{Wi-Fi,Cuisine équipée,Climatisation,Eau chaude}', '{Ménage hebdomadaire}', 1, 1, NULL::integer, NULL, NULL, NULL, NULL::integer, NULL::boolean, 'Séjour minimum 1 nuit. Caution remboursable.', '08h00 - 20h00', false),
  ('L''Horizon Gourmand', 'restaurant', 'Le Bistro Gourmand — Cuisine Locale', 'Bistrot convivial proposant les grands classiques congolais revisités : poulet moambé, saka-saka, poisson braisé. Terrasse ombragée et salle climatisée.', NULL, NULL, NULL, NULL, NULL, NULL, '{Terrasse,Wi-Fi,Climatisation,Groupes acceptés}', '{Service continu,Plats à emporter,Réservation de table}', NULL::integer, NULL::integer, 80, NULL, NULL, NULL, NULL::integer, NULL::boolean, 'Réservation conseillée le week-end.', '11h00 - 23h00', true),
  ('L''Horizon Gourmand', 'restaurant', 'Saveurs du Fleuve — Grillades', 'Grillades au feu de bois, poissons du fleuve et brochettes marinées. Ambiance musicale live le vendredi soir.', NULL, NULL, NULL, NULL, NULL, NULL, '{Terrasse,Bar,Musique live,Wi-Fi}', '{Service continu,Plats à emporter}', NULL::integer, NULL::integer, 60, NULL, NULL, NULL, NULL::integer, NULL::boolean, 'Tenue correcte exigée après 20h.', '17h00 - 00h00', false),
  ('Horizon Rent A Car', 'car_rental', 'SUV Hyundai Tucson (2023)', 'SUV récent, 5 places, boîte automatique, climatisation et GPS. Parfait pour les déplacements en ville comme sur route.', NULL, 45000::numeric, NULL, 270000::numeric, NULL, NULL, '{Climatisation,GPS,Bluetooth,Caméra de recul}', '{Assurance tous risques,Assistance 24h,Kilométrage illimité}', NULL::integer, NULL::integer, 5, 'Automatique', 'Hyundai', 'Tucson', 2023, true, 'Permis de plus de 2 ans. Caution de 200 000 XAF. Carburant à la charge du locataire.', '07h00 - 21h00', true),
  ('Horizon Rent A Car', 'car_rental', 'Toyota Corolla (2022)', 'Berline économique et fiable, idéale pour les trajets urbains. Faible consommation.', NULL, 30000::numeric, NULL, 180000::numeric, NULL, NULL, '{Climatisation,Bluetooth,USB}', '{Assurance tous risques,Assistance 24h}', NULL::integer, NULL::integer, 5, 'Manuelle', 'Toyota', 'Corolla', 2022, false, 'Permis de plus de 2 ans. Caution de 150 000 XAF.', '07h00 - 21h00', false)
) AS v(business, category, title, description, price_hour, price_day, price_night, price_week, price_month, price_sejour, amenities, services, bedrooms, bathrooms, seats, transmission, brand, model, year, with_driver, conditions, hours, sponsored)
  ON v.business = b.name;

-- Showcase images
INSERT INTO public.listing_images (listing_id, owner_id, url, sort_order)
SELECT l.id, l.owner_id, v.url, v.sort_order
FROM public.listings l
JOIN (VALUES
  ('Grand Hôtel Horizon', 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80', 0),
  ('Grand Hôtel Horizon', 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1200&q=80', 1),
  ('Grand Hôtel Horizon', 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=1200&q=80', 2),
  ('Suite Junior Horizon — Vue Piscine', 'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?w=1200&q=80', 0),
  ('Suite Junior Horizon — Vue Piscine', 'https://images.unsplash.com/photo-1445019980597-93fa8acb246c?w=1200&q=80', 1),
  ('Appartement Lumineux Vue Canal', 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1200&q=80', 0),
  ('Appartement Lumineux Vue Canal', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1200&q=80', 1),
  ('Appartement Lumineux Vue Canal', 'https://images.unsplash.com/photo-1582719508461-905c673771fd?w=1200&q=80', 2),
  ('Studio Cosy Bacongo', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1200&q=80', 0),
  ('Studio Cosy Bacongo', 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1200&q=80', 1),
  ('Le Bistro Gourmand — Cuisine Locale', 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80', 0),
  ('Le Bistro Gourmand — Cuisine Locale', 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&q=80', 1),
  ('Le Bistro Gourmand — Cuisine Locale', 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=1200&q=80', 2),
  ('Saveurs du Fleuve — Grillades', 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&q=80', 0),
  ('Saveurs du Fleuve — Grillades', 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1200&q=80', 1),
  ('SUV Hyundai Tucson (2023)', 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=1200&q=80', 0),
  ('SUV Hyundai Tucson (2023)', 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1200&q=80', 1),
  ('Toyota Corolla (2022)', 'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=1200&q=80', 0),
  ('Toyota Corolla (2022)', 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=1200&q=80', 1)
) AS v(title, url, sort_order) ON v.title = l.title;

-- Showcase menu
INSERT INTO public.restaurant_dishes (listing_id, owner_id, category, name, description, price, image_url, sort_order)
SELECT l.id, l.owner_id, v.category, v.name, v.description, v.price, v.image_url, v.sort_order
FROM public.listings l
JOIN (VALUES
  ('Le Bistro Gourmand — Cuisine Locale', 'Entrées', 'Salade de gombos', 'Gombos frais, tomates, oignons rouges et vinaigrette citronnée.', 4500::numeric, 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&q=80', 0),
  ('Le Bistro Gourmand — Cuisine Locale', 'Plats', 'Poulet Moambé', 'Poulet fermier mijoté dans une sauce de noix de palme, riz parfumé.', 9500::numeric, 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=800&q=80', 1),
  ('Le Bistro Gourmand — Cuisine Locale', 'Plats', 'Poisson braisé du fleuve', 'Capitaine entier braisé, plantains frits et piment maison.', 12000::numeric, 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&q=80', 2),
  ('Le Bistro Gourmand — Cuisine Locale', 'Desserts', 'Beignets de banane', 'Bananes mûres frites, sirop de canne et glace coco.', 3500::numeric, 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800&q=80', 3),
  ('Saveurs du Fleuve — Grillades', 'Grillades', 'Brochettes de bœuf', 'Bœuf mariné aux épices, grillé au feu de bois, frites de patate douce.', 8000::numeric, 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=800&q=80', 0),
  ('Saveurs du Fleuve — Grillades', 'Grillades', 'Crevettes grillées', 'Crevettes géantes, beurre citronné et herbes fraîches.', 14000::numeric, 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&q=80', 1),
  ('Saveurs du Fleuve — Grillades', 'Boissons', 'Cocktail tropical', 'Ananas, mangue et citron vert, sans alcool.', 4000::numeric, 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800&q=80', 2)
) AS v(listing, category, name, description, price, image_url, sort_order) ON v.listing = l.title;

-- Showcase reviews
INSERT INTO public.reviews (listing_id, author_name, rating, comment)
SELECT l.id, v.author_name, v.rating, v.comment
FROM public.listings l
JOIN (VALUES
  ('Grand Hôtel Horizon', 'Aline M.', 5, 'Accueil impeccable et chambre très confortable. La piscine est un vrai plus après une journée de travail.'),
  ('Grand Hôtel Horizon', 'Serge K.', 4, 'Très bon séjour, petit-déjeuner varié. Le parking est un peu étroit.'),
  ('Appartement Lumineux Vue Canal', 'Fatou D.', 5, 'Appartement exactement comme sur les photos, très propre et bien situé.'),
  ('Le Bistro Gourmand — Cuisine Locale', 'Jean-Paul B.', 5, 'Le poulet moambé est le meilleur de Brazzaville. Service rapide.'),
  ('SUV Hyundai Tucson (2023)', 'Marc T.', 4, 'Véhicule récent et propre, prise en charge rapide à l''aéroport.')
) AS v(listing, author_name, rating, comment) ON v.listing = l.title;

-- Keep showcase businesses publicly visible
UPDATE public.subscriptions s
SET status = 'active'::public.subscription_status,
    expires_at = now() + interval '10 years'
WHERE s.business_id IN (SELECT id FROM public.businesses WHERE owner_id = (SELECT id FROM public.profiles WHERE email = 'immocongo@idriss.com'));
