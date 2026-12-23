ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS chariow_product_id text,
  ADD COLUMN IF NOT EXISTS chariow_checkout_url text;

COMMENT ON COLUMN public.subscription_plans.chariow_product_id IS 'Identifiant du produit licence Chariow associe au plan.';
COMMENT ON COLUMN public.subscription_plans.chariow_checkout_url IS 'URL de paiement Chariow associee au plan.';
