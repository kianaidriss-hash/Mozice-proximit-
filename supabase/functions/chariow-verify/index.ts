import { createClient } from 'npm:@supabase/supabase-js@2';
import { json, preflight } from '../_shared/cors.ts';

interface ChariowLicenseResponse {
  valid?: boolean;
  status?: string;
  expires_at?: string;
  expiry?: string;
  product_id?: string;
  plan_id?: string;
  message?: string;
}

function addPeriod(from: Date, period: string): Date {
  const next = new Date(from);
  if (period === 'yearly') next.setFullYear(next.getFullYear() + 1);
  else next.setMonth(next.getMonth() + 1);
  return next;
}

/**
 * Validates a Chariow licence server-side and activates the subscription.
 *
 * The Chariow API key is read from the function environment and is never
 * returned to the caller. Public visibility is only restored after Chariow
 * confirms the licence — the client cannot trigger activation on its own.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const apiKey = Deno.env.get('CHARIOW_API_KEY');
  const apiBase = Deno.env.get('CHARIOW_API_BASE_URL') ?? 'https://api.chariow.dev/v1';

  if (!supabaseUrl || !serviceKey || !anonKey) {
    return json({ error: 'SERVER_MISCONFIGURED', message: 'Configuration serveur incomplète.' }, 500);
  }
  if (!apiKey) {
    return json(
      {
        error: 'CHARIOW_NOT_CONFIGURED',
        message:
          "La validation des licences Chariow n'est pas encore configurée. Ajoutez la clé API Chariow côté serveur.",
      },
      503,
    );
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

  let payload: { businessId?: string; licenseKey?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'INVALID_BODY', message: 'Corps de requête invalide.' }, 400);
  }

  const businessId = payload.businessId;
  const licenseKey = payload.licenseKey?.trim();
  if (!businessId || !licenseKey) {
    return json({ error: 'MISSING_PARAMS', message: 'Établissement et clé de licence requis.' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceKey);

  const { data: business } = await admin
    .from('businesses')
    .select('id, owner_id, name, account_type')
    .eq('id', businessId)
    .maybeSingle();

  if (!business) {
    return json({ error: 'BUSINESS_NOT_FOUND', message: 'Établissement introuvable.' }, 404);
  }
  if (business.owner_id !== user.id) {
    return json({ error: 'FORBIDDEN', message: "Vous n'êtes pas propriétaire de cet établissement." }, 403);
  }

  const { data: licenseRow } = await admin
    .from('user_licenses')
    .select('id, plan_id, status')
    .eq('license_key', licenseKey)
    .eq('business_id', business.id)
    .maybeSingle();

  let chariow: ChariowLicenseResponse;
  try {
    const response = await fetch(`${apiBase.replace(/\/$/, '')}/licenses/validate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ license_key: licenseKey }),
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error('Chariow validation failed', response.status, detail.slice(0, 300));
      return json(
        {
          error: 'CHARIOW_REJECTED',
          message: "Chariow n'a pas pu valider cette licence. Vérifiez la clé et réessayez.",
        },
        402,
      );
    }
    chariow = (await response.json()) as ChariowLicenseResponse;
  } catch (error) {
    console.error('Chariow request error', (error as Error).message);
    return json(
      { error: 'CHARIOW_UNREACHABLE', message: 'Service Chariow indisponible. Réessayez dans quelques instants.' },
      502,
    );
  }

  const isValid = chariow.valid === true || chariow.status === 'active';
  if (!isValid) {
    if (licenseRow) {
      await admin.from('user_licenses').update({ status: 'invalid' }).eq('id', licenseRow.id);
    }
    return json(
      { error: 'LICENSE_INVALID', message: chariow.message ?? 'Licence invalide ou expirée.' },
      402,
    );
  }

  const planId = licenseRow?.plan_id ?? chariow.plan_id ?? null;
  const { data: plan } = planId
    ? await admin
        .from('subscription_plans')
        .select('id, name, billing_period, price, currency')
        .eq('id', planId)
        .maybeSingle()
    : { data: null };

  const now = new Date();
  const expiresAt = chariow.expires_at || chariow.expiry
    ? new Date(chariow.expires_at ?? chariow.expiry ?? '')
    : addPeriod(now, plan?.billing_period ?? 'monthly');

  if (Number.isNaN(expiresAt.getTime())) {
    return json({ error: 'INVALID_EXPIRY', message: "Date d'expiration de licence invalide." }, 502);
  }

  if (licenseRow) {
    await admin
      .from('user_licenses')
      .update({ status: 'active', validated_at: now.toISOString(), expires_at: expiresAt.toISOString() })
      .eq('id', licenseRow.id);
  } else {
    await admin.from('user_licenses').insert({
      business_id: business.id,
      owner_id: user.id,
      license_key: licenseKey,
      plan_id: planId,
      status: 'active',
      validated_at: now.toISOString(),
      expires_at: expiresAt.toISOString(),
    });
  }

  const { data: existing } = await admin
    .from('subscriptions')
    .select('id')
    .eq('business_id', business.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  let subscriptionId: string | null = existing?.id ?? null;

  if (subscriptionId) {
    const { error } = await admin
      .from('subscriptions')
      .update({
        plan_id: planId,
        status: 'active',
        started_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq('id', subscriptionId);
    if (error) return json({ error: 'SUBSCRIPTION_UPDATE_FAILED', message: error.message }, 500);
  } else {
    const { data: created, error } = await admin
      .from('subscriptions')
      .insert({
        business_id: business.id,
        owner_id: user.id,
        plan_id: planId,
        status: 'active',
        started_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .select('id')
      .maybeSingle();
    if (error) return json({ error: 'SUBSCRIPTION_CREATE_FAILED', message: error.message }, 500);
    subscriptionId = created?.id ?? null;
  }

  await admin.from('payments').insert({
    business_id: business.id,
    owner_id: user.id,
    subscription_id: subscriptionId,
    plan_id: planId,
    amount: plan?.price ?? 0,
    currency: plan?.currency ?? 'XAF',
    status: 'succeeded',
    provider: 'chariow',
    reference: licenseKey,
    paid_at: now.toISOString(),
  });

  await admin.from('notifications').insert({
    user_id: user.id,
    title: 'Abonnement activé',
    body: `Votre abonnement ${plan?.name ?? ''} est actif jusqu'au ${expiresAt.toLocaleDateString('fr-FR')}. Vos annonces sont de nouveau visibles publiquement.`.trim(),
    type: 'subscription',
  });

  await admin.from('admin_logs').insert({
    admin_id: user.id,
    action: 'chariow.license_validated',
    target_type: 'business',
    target_id: business.id,
    details: { license_key: licenseKey, plan_id: planId, expires_at: expiresAt.toISOString() },
  });

  return json({
    status: 'active',
    planName: plan?.name ?? null,
    expiresAt: expiresAt.toISOString(),
    subscriptionId,
  });
});
