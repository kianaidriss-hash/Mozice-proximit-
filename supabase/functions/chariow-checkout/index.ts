import { createClient } from 'npm:@supabase/supabase-js@2';
import { json, preflight } from '../_shared/cors.ts';

/**
 * Creates a Chariow checkout entry point for a subscription plan.
 *
 * The Chariow API key never leaves the server. The function only returns a
 * checkout URL that the browser opens; no subscription is activated here.
 * Activation happens exclusively in `chariow-verify` after Chariow confirms
 * the licence server-side.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !serviceKey || !anonKey) {
    return json({ error: 'SERVER_MISCONFIGURED', message: 'Configuration serveur incomplète.' }, 500);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return json({ error: 'UNAUTHORIZED', message: 'Authentification requise.' }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return json({ error: 'UNAUTHORIZED', message: 'Session invalide.' }, 401);
  }
  const user = userData.user;

  let payload: { planId?: string; businessId?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'INVALID_BODY', message: 'Corps de requête invalide.' }, 400);
  }

  const planId = payload.planId;
  const businessId = payload.businessId;
  if (!planId || !businessId) {
    return json({ error: 'MISSING_PARAMS', message: 'Plan et établissement requis.' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceKey);

  const { data: business, error: businessError } = await admin
    .from('businesses')
    .select('id, owner_id, name, account_type')
    .eq('id', businessId)
    .maybeSingle();

  if (businessError || !business) {
    return json({ error: 'BUSINESS_NOT_FOUND', message: 'Établissement introuvable.' }, 404);
  }
  if (business.owner_id !== user.id) {
    return json({ error: 'FORBIDDEN', message: "Vous n'êtes pas propriétaire de cet établissement." }, 403);
  }

  const { data: plan, error: planError } = await admin
    .from('subscription_plans')
    .select('id, name, account_type, billing_period, price, currency, is_active, chariow_product_id, chariow_checkout_url')
    .eq('id', planId)
    .maybeSingle();

  if (planError || !plan) {
    return json({ error: 'PLAN_NOT_FOUND', message: 'Formule introuvable.' }, 404);
  }
  if (!plan.is_active) {
    return json({ error: 'PLAN_INACTIVE', message: "Cette formule n'est plus disponible." }, 409);
  }
  if (plan.account_type !== business.account_type) {
    return json({ error: 'PLAN_MISMATCH', message: 'Cette formule ne correspond pas à votre activité.' }, 409);
  }

  const apiKey = Deno.env.get('CHARIOW_API_KEY');
  const apiBase = Deno.env.get('CHARIOW_API_BASE_URL') ?? 'https://api.chariow.dev/v1';

  const { data: settings } = await admin
    .from('platform_settings')
    .select('key, value')
    .in('key', ['chariow_checkout_url', 'support_email']);

  const settingMap = new Map<string, string>();
  for (const row of settings ?? []) {
    if (typeof row.value === 'string') settingMap.set(row.key, row.value);
  }

  const checkoutBase = plan.chariow_checkout_url || settingMap.get('chariow_checkout_url') || '';
  if (!apiKey || !checkoutBase) {
    return json(
      {
        error: 'CHARIOW_NOT_CONFIGURED',
        message:
          "Le paiement Chariow n'est pas encore configuré. Ajoutez la clé API Chariow côté serveur et l'URL de paiement du plan dans les paramètres de la plateforme.",
        supportEmail: settingMap.get('support_email') ?? null,
      },
      503,
    );
  }

  const reference = `MZ-${business.id.slice(0, 8)}-${Date.now().toString(36).toUpperCase()}`;

  let checkoutUrl: string;
  try {
    const url = new URL(checkoutBase);
    url.searchParams.set('plan', plan.id);
    url.searchParams.set('reference', reference);
    url.searchParams.set('email', user.email ?? '');
    url.searchParams.set('amount', String(plan.price));
    url.searchParams.set('currency', plan.currency);
    if (plan.chariow_product_id) url.searchParams.set('product', plan.chariow_product_id);
    checkoutUrl = url.toString();
  } catch {
    return json({ error: 'INVALID_CHECKOUT_URL', message: 'URL de paiement Chariow invalide.' }, 500);
  }

  const { error: licenseError } = await admin.from('user_licenses').insert({
    business_id: business.id,
    owner_id: user.id,
    license_key: reference,
    plan_id: plan.id,
    status: 'pending',
  });
  if (licenseError) {
    return json({ error: 'LICENSE_CREATE_FAILED', message: licenseError.message }, 500);
  }

  await admin.from('admin_logs').insert({
    admin_id: user.id,
    action: 'chariow.checkout_created',
    target_type: 'subscription_plan',
    target_id: plan.id,
    details: { reference, business_id: business.id, api_base: apiBase },
  });

  return json({
    checkoutUrl,
    reference,
    plan: { id: plan.id, name: plan.name, price: plan.price, currency: plan.currency },
  });
});
