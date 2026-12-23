import { supabase } from '@/db/supabase';
import { getVisitorId } from '@/lib/visitor';
import type {
  AccountType,
  AdminStats,
  Business,
  BusinessStats,
  Conversation,
  Dish,
  Listing,
  ListingCardData,
  ListingDetail,
  ListingEventType,
  ListingImage,
  ListingStatus,
  Message,
  Notification,
  Payment,
  PlatformSetting,
  Profile,
  Review,
  SearchFilters,
  Subscription,
  SubscriptionPlan,
  TablesInsert,
  TablesUpdate,
  UserLicense,
} from '@/types/types';
import type { Json } from '@/types/database.types';

const CARD_COLUMNS = `
  id, business_id, title, category, city, district,
  price_hour, price_day, price_night, price_week, price_month, price_sejour, currency,
  rating_avg, reviews_count, views_count, is_verified, is_sponsored,
  bedrooms, bathrooms, seats, transmission, vehicle_brand, vehicle_model, vehicle_year, created_at,
  businesses!listings_business_id_fkey(name),
  listing_images!listing_images_listing_id_fkey(url, sort_order)
`;

type RawCard = Record<string, unknown> & {
  businesses?: { name: string } | null;
  listing_images?: { url: string; sort_order: number }[] | null;
};

function toCard(row: RawCard): ListingCardData {
  const images = Array.isArray(row.listing_images) ? [...row.listing_images] : [];
  images.sort((a, b) => a.sort_order - b.sort_order);
  return {
    id: row.id as string,
    business_id: row.business_id as string,
    title: row.title as string,
    category: row.category as AccountType,
    city: (row.city as string) ?? null,
    district: (row.district as string) ?? null,
    price_hour: row.price_hour as number | null,
    price_day: row.price_day as number | null,
    price_night: row.price_night as number | null,
    price_week: row.price_week as number | null,
    price_month: row.price_month as number | null,
    price_sejour: row.price_sejour as number | null,
    currency: (row.currency as string) ?? 'XAF',
    rating_avg: Number(row.rating_avg ?? 0),
    reviews_count: Number(row.reviews_count ?? 0),
    views_count: Number(row.views_count ?? 0),
    is_verified: Boolean(row.is_verified),
    is_sponsored: Boolean(row.is_sponsored),
    bedrooms: row.bedrooms as number | null,
    bathrooms: row.bathrooms as number | null,
    seats: row.seats as number | null,
    transmission: (row.transmission as string) ?? null,
    vehicle_brand: (row.vehicle_brand as string) ?? null,
    vehicle_model: (row.vehicle_model as string) ?? null,
    vehicle_year: row.vehicle_year as number | null,
    created_at: row.created_at as string,
    business_name: row.businesses?.name ?? null,
    image_url: images[0]?.url ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Platform                                                            */
/* ------------------------------------------------------------------ */

export async function fetchPlatformSettings(): Promise<Record<string, Json>> {
  const { data, error } = await supabase.from('platform_settings').select('key, value').order('key').limit(100);
  if (error) throw error;
  const map: Record<string, Json> = {};
  (data ?? []).forEach((row: Pick<PlatformSetting, 'key' | 'value'>) => {
    map[row.key] = row.value;
  });
  return map;
}

export async function updatePlatformSetting(key: string, value: Json): Promise<void> {
  const { error } = await supabase
    .from('platform_settings')
    .upsert({ key, value: value as NonNullable<Json>, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
}

export async function fetchCities() {
  const { data, error } = await supabase.from('cities').select('id, name, country').eq('is_active', true).order('name').limit(200);
  if (error) throw error;
  return data ?? [];
}

export async function fetchDistricts(cityName?: string) {
  let query = supabase.from('districts').select('id, name, city_id, cities!districts_city_id_fkey(name)').order('name').limit(300);
  if (cityName) query = query.eq('cities.name', cityName);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

/* ------------------------------------------------------------------ */
/* Public listings                                                     */
/* ------------------------------------------------------------------ */

export async function searchListings(filters: SearchFilters = {}): Promise<ListingCardData[]> {
  const limit = filters.limit ?? 12;
  const offset = filters.offset ?? 0;
  let query = supabase.from('listings').select(CARD_COLUMNS).eq('status', 'published');

  if (filters.category) query = query.eq('category', filters.category);
  if (filters.city) query = query.eq('city', filters.city);
  if (filters.district) query = query.eq('district', filters.district);
  if (filters.query) query = query.ilike('title', `%${filters.query}%`);
  if (filters.minRating) query = query.gte('rating_avg', filters.minRating);
  if (filters.minPrice !== undefined) query = query.gte('price_day', filters.minPrice);
  if (filters.maxPrice !== undefined) query = query.lte('price_day', filters.maxPrice);

  switch (filters.sort) {
    case 'price_asc':
      query = query.order('price_day', { ascending: true, nullsFirst: false });
      break;
    case 'price_desc':
      query = query.order('price_day', { ascending: false, nullsFirst: false });
      break;
    case 'popularity':
      query = query.order('views_count', { ascending: false });
      break;
    case 'recent':
      query = query.order('created_at', { ascending: false });
      break;
    default:
      query = query.order('is_sponsored', { ascending: false }).order('rating_avg', { ascending: false });
  }

  const { data, error } = await query.range(offset, offset + limit - 1);
  if (error) throw error;
  return (data ?? []).map((row) => toCard(row as unknown as RawCard));
}

export async function fetchHomeSections() {
  const [sponsored, recent, topRated, verified] = await Promise.all([
    supabase.from('listings').select(CARD_COLUMNS).eq('status', 'published').eq('is_sponsored', true).order('rating_avg', { ascending: false }).limit(4),
    supabase.from('listings').select(CARD_COLUMNS).eq('status', 'published').order('created_at', { ascending: false }).limit(8),
    supabase.from('listings').select(CARD_COLUMNS).eq('status', 'published').order('rating_avg', { ascending: false }).limit(8),
    supabase.from('listings').select(CARD_COLUMNS).eq('status', 'published').eq('is_verified', true).order('views_count', { ascending: false }).limit(8),
  ]);
  const errors = [sponsored.error, recent.error, topRated.error, verified.error].filter(Boolean);
  if (errors.length) throw errors[0];
  return {
    sponsored: (sponsored.data ?? []).map((r) => toCard(r as unknown as RawCard)),
    recent: (recent.data ?? []).map((r) => toCard(r as unknown as RawCard)),
    topRated: (topRated.data ?? []).map((r) => toCard(r as unknown as RawCard)),
    verified: (verified.data ?? []).map((r) => toCard(r as unknown as RawCard)),
  };
}

export async function fetchCategoryCounts(): Promise<Record<AccountType, number>> {
  const counts: Record<AccountType, number> = { hotel: 0, apartment: 0, restaurant: 0, car_rental: 0 };
  const results = await Promise.all(
    (Object.keys(counts) as AccountType[]).map((category) =>
      supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'published').eq('category', category),
    ),
  );
  (Object.keys(counts) as AccountType[]).forEach((category, index) => {
    counts[category] = results[index].count ?? 0;
  });
  return counts;
}

export async function fetchListingDetail(id: string): Promise<ListingDetail | null> {
  const { data, error } = await supabase
    .from('listings')
    .select('*, businesses!listings_business_id_fkey(*), listing_images!listing_images_listing_id_fkey(*), restaurant_dishes!restaurant_dishes_listing_id_fkey(*), reviews!reviews_listing_id_fkey(*)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as Listing & {
    businesses: Business | null;
    listing_images: ListingImage[] | null;
    restaurant_dishes: Dish[] | null;
    reviews: Review[] | null;
  };
  return {
    ...row,
    business: row.businesses ?? null,
    images: [...(row.listing_images ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    dishes: [...(row.restaurant_dishes ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    reviews: [...(row.reviews ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

export async function trackListingEvent(listingId: string, eventType: ListingEventType): Promise<void> {
  const { error } = await supabase.rpc('track_listing_event', { p_listing_id: listingId, p_event_type: eventType });
  if (error) console.error('track_listing_event failed', error.message);
}

export async function createReview(input: {
  listingId: string;
  authorId: string;
  authorName: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const { error } = await supabase.from('reviews').insert({
    listing_id: input.listingId,
    author_id: input.authorId,
    author_name: input.authorName,
    rating: input.rating,
    comment: input.comment,
  });
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Favorites                                                           */
/* ------------------------------------------------------------------ */

export async function fetchFavorites(userId: string): Promise<ListingCardData[]> {
  const { data, error } = await supabase
    .from('favorites')
    .select(`listing_id, listings!favorites_listing_id_fkey(${CARD_COLUMNS})`)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) throw error;
  return (data ?? [])
    .map((row) => (row as unknown as { listings: RawCard | null }).listings)
    .filter((row): row is RawCard => Boolean(row))
    .map(toCard);
}

export async function fetchFavoriteIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('favorites').select('listing_id').eq('user_id', userId).limit(300);
  if (error) throw error;
  return (data ?? []).map((row) => row.listing_id);
}

export async function toggleFavorite(userId: string, listingId: string, isFavorite: boolean): Promise<void> {
  if (isFavorite) {
    const { error } = await supabase.from('favorites').delete().eq('user_id', userId).eq('listing_id', listingId);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('favorites').insert({ user_id: userId, listing_id: listingId });
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Profile & business                                                  */
/* ------------------------------------------------------------------ */

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(userId: string, patch: Partial<Profile>): Promise<void> {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (error) throw error;
}

export async function fetchMyBusiness(userId: string): Promise<Business | null> {
  const { data, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createBusiness(input: {
  ownerId: string;
  name: string;
  accountType: AccountType;
  city?: string;
  phone?: string;
}): Promise<Business> {
  const { data, error } = await supabase
    .from('businesses')
    .insert({
      owner_id: input.ownerId,
      name: input.name,
      account_type: input.accountType,
      city: input.city ?? null,
      phone: input.phone ?? null,
    })
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('La création de la fiche professionnelle a échoué.');
  return data;
}

export async function updateBusiness(id: string, patch: Partial<Business>): Promise<void> {
  const { error } = await supabase.from('businesses').update(patch).eq('id', id);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Professional listings                                               */
/* ------------------------------------------------------------------ */

export async function fetchMyListings(userId: string): Promise<Listing[]> {
  const { data, error } = await supabase
    .from('listings')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function fetchListingById(id: string): Promise<Listing | null> {
  const { data, error } = await supabase.from('listings').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function createListing(payload: Record<string, unknown>): Promise<string> {
  const { data, error } = await supabase
    .from('listings')
    .insert(payload as TablesInsert<'listings'>)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("L'annonce n'a pas pu être créée.");
  return data.id;
}

export async function updateListing(id: string, patch: Record<string, unknown>): Promise<void> {
  const { error } = await supabase
    .from('listings')
    .update(patch as TablesUpdate<'listings'>)
    .eq('id', id);
  if (error) throw error;
}

export async function deleteListing(id: string): Promise<void> {
  const { error } = await supabase.from('listings').delete().eq('id', id);
  if (error) throw error;
}

export async function setListingStatus(id: string, status: ListingStatus, reason?: string): Promise<void> {
  const { error } = await supabase
    .from('listings')
    .update({ status, rejection_reason: reason ?? null })
    .eq('id', id);
  if (error) throw error;
}

export async function fetchListingImages(listingId: string): Promise<ListingImage[]> {
  const { data, error } = await supabase
    .from('listing_images')
    .select('*')
    .eq('listing_id', listingId)
    .order('sort_order')
    .limit(40);
  if (error) throw error;
  return data ?? [];
}

export async function fetchMyImages(userId: string): Promise<(ListingImage & { listing_title: string | null })[]> {
  const { data, error } = await supabase
    .from('listing_images')
    .select('*, listings!listing_images_listing_id_fkey(title)')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false })
    .limit(120);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { listings, ...image } = row as unknown as ListingImage & { listings: { title: string } | null };
    return { ...image, listing_title: listings?.title ?? null };
  });
}

export async function addListingImage(listingId: string, url: string, sortOrder: number): Promise<void> {
  const { error } = await supabase.from('listing_images').insert({ listing_id: listingId, url, sort_order: sortOrder });
  if (error) throw error;
}

export async function deleteListingImage(id: string): Promise<void> {
  const { error } = await supabase.from('listing_images').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchDishes(listingId: string): Promise<Dish[]> {
  const { data, error } = await supabase
    .from('restaurant_dishes')
    .select('*')
    .eq('listing_id', listingId)
    .order('sort_order')
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function createDish(payload: {
  listingId: string;
  category: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
}): Promise<void> {
  const { error } = await supabase.from('restaurant_dishes').insert({
    listing_id: payload.listingId,
    category: payload.category,
    name: payload.name,
    description: payload.description ?? null,
    price: payload.price,
    image_url: payload.imageUrl ?? null,
  });
  if (error) throw error;
}

export async function updateDish(id: string, patch: Partial<Dish>): Promise<void> {
  const { error } = await supabase.from('restaurant_dishes').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteDish(id: string): Promise<void> {
  const { error } = await supabase.from('restaurant_dishes').delete().eq('id', id);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Messaging                                                           */
/* ------------------------------------------------------------------ */

export async function fetchConversations(userId: string): Promise<Conversation[]> {
  const { data, error } = await supabase
    .from('conversations')
    .select('*')
    .or(`owner_id.eq.${userId},client_id.eq.${userId}`)
    .order('last_message_at', { ascending: false })
    .limit(60);
  if (error) throw error;
  return data ?? [];
}

export async function fetchMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) throw error;
  return data ?? [];
}

export async function sendMessage(input: {
  conversationId: string;
  senderId: string;
  senderRole: 'client' | 'owner';
  body: string;
  imageUrl?: string;
}): Promise<void> {
  const { error } = await supabase.from('messages').insert({
    conversation_id: input.conversationId,
    sender_id: input.senderId,
    sender_role: input.senderRole,
    body: input.body,
    image_url: input.imageUrl ?? null,
  });
  if (error) throw error;
}

export async function startConversation(input: {
  listingId: string;
  businessId: string;
  ownerId: string;
  clientId: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  firstMessage: string;
}): Promise<string> {
  const { data: existing, error: findError } = await supabase
    .from('conversations')
    .select('id')
    .eq('listing_id', input.listingId)
    .eq('client_id', input.clientId)
    .maybeSingle();
  if (findError) throw findError;

  let conversationId = existing?.id;
  if (!conversationId) {
    const { data, error } = await supabase
      .from('conversations')
      .insert({
        listing_id: input.listingId,
        business_id: input.businessId,
        owner_id: input.ownerId,
        client_id: input.clientId,
        client_name: input.clientName,
        client_email: input.clientEmail ?? null,
        client_phone: input.clientPhone ?? null,
      })
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('La conversation n’a pas pu être créée.');
    conversationId = data.id;
  }

  await sendMessage({
    conversationId,
    senderId: input.clientId,
    senderRole: 'client',
    body: input.firstMessage,
  });
  return conversationId;
}

export async function markConversationRead(conversationId: string): Promise<void> {
  const { error } = await supabase.from('messages').update({ is_read: true }).eq('conversation_id', conversationId).eq('is_read', false);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Reviews & stats                                                     */
/* ------------------------------------------------------------------ */

export async function fetchBusinessReviews(businessId: string): Promise<(Review & { listing_title: string | null })[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*, listings!reviews_listing_id_fkey(title, business_id)')
    .eq('listings.business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(80);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { listings, ...review } = row as unknown as Review & { listings: { title: string } | null };
    return { ...review, listing_title: listings?.title ?? null };
  });
}

export async function fetchBusinessStats(businessId: string): Promise<BusinessStats> {
  const since = new Date(Date.now() - 29 * 86400000).toISOString();
  const [events, listings, conversations, reviews] = await Promise.all([
    supabase.from('listing_events').select('event_type, created_at').eq('business_id', businessId).gte('created_at', since).limit(5000),
    supabase.from('listings').select('id, views_count, phone_clicks, whatsapp_clicks, rating_avg, reviews_count').eq('business_id', businessId).limit(100),
    supabase.from('conversations').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
    supabase.from('reviews').select('rating, listings!reviews_listing_id_fkey!inner(business_id)').eq('listings.business_id', businessId).limit(500),
  ]);
  if (events.error) throw events.error;
  if (listings.error) throw listings.error;

  const rows = events.data ?? [];
  const listingRows = listings.data ?? [];
  const reviewRows = (reviews.data ?? []) as unknown as { rating: number }[];

  const dailyMap = new Map<string, { views: number; clicks: number }>();
  for (let i = 29; i >= 0; i -= 1) {
    const key = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    dailyMap.set(key, { views: 0, clicks: 0 });
  }
  rows.forEach((row) => {
    const key = row.created_at.slice(0, 10);
    const bucket = dailyMap.get(key);
    if (!bucket) return;
    if (row.event_type === 'listing_view' || row.event_type === 'profile_view') bucket.views += 1;
    if (row.event_type === 'phone_click' || row.event_type === 'whatsapp_click') bucket.clicks += 1;
  });

  const listingViews = listingRows.reduce((sum, row) => sum + Number(row.views_count ?? 0), 0);
  const phoneClicks = listingRows.reduce((sum, row) => sum + Number(row.phone_clicks ?? 0), 0);
  const whatsappClicks = listingRows.reduce((sum, row) => sum + Number(row.whatsapp_clicks ?? 0), 0);
  const ratingAvg = reviewRows.length
    ? reviewRows.reduce((sum, row) => sum + row.rating, 0) / reviewRows.length
    : listingRows.reduce((sum, row) => sum + Number(row.rating_avg ?? 0), 0) / Math.max(listingRows.length, 1);

  const totalEvents = rows.length;
  const visibilityScore = Math.min(100, Math.round((totalEvents / 300) * 100));

  return {
    profileViews: rows.filter((row) => row.event_type === 'profile_view').length,
    listingViews,
    phoneClicks,
    whatsappClicks,
    messages: conversations.count ?? 0,
    reviews: reviewRows.length,
    ratingAvg: Number(ratingAvg.toFixed(2)),
    visibilityScore,
    daily: Array.from(dailyMap.entries()).map(([date, value]) => ({ date, ...value })),
  };
}

/* ------------------------------------------------------------------ */
/* Subscriptions & payments                                            */
/* ------------------------------------------------------------------ */

export async function fetchPlans(): Promise<SubscriptionPlan[]> {
  const { data, error } = await supabase
    .from('subscription_plans')
    .select('*')
    .eq('is_active', true)
    .order('account_type')
    .order('price')
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function fetchAllPlans(): Promise<SubscriptionPlan[]> {
  const { data, error } = await supabase.from('subscription_plans').select('*').order('account_type').order('price').limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function fetchSubscription(businessId: string): Promise<Subscription | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('business_id', businessId)
    .order('expires_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchPayments(ownerId: string): Promise<Payment[]> {
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) throw error;
  return data ?? [];
}

export async function fetchLicenses(businessId: string): Promise<UserLicense[]> {
  const { data, error } = await supabase
    .from('user_licenses')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return data ?? [];
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export async function fetchNotifications(userId: string): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) throw error;
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

export async function fetchAdminStats(): Promise<AdminStats> {
  const [profiles, listings, pending, subs, payments] = await Promise.all([
    supabase.from('profiles').select('id, account_type, role').limit(5000),
    supabase.from('listings').select('id, category').limit(5000),
    supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('subscriptions').select('status, expires_at').limit(5000),
    supabase.from('payments').select('amount, status, paid_at').limit(5000),
  ]);
  if (profiles.error) throw profiles.error;
  if (listings.error) throw listings.error;
  if (subs.error) throw subs.error;
  if (payments.error) throw payments.error;

  const profileRows = profiles.data ?? [];
  const listingRows = listings.data ?? [];
  const subRows = subs.data ?? [];
  const paymentRows = payments.data ?? [];
  const now = Date.now();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const yearStart = new Date(new Date().getFullYear(), 0, 1).getTime();

  return {
    totalUsers: profileRows.filter((row) => row.role !== 'admin').length,
    hotels: profileRows.filter((row) => row.account_type === 'hotel').length,
    apartments: profileRows.filter((row) => row.account_type === 'apartment').length,
    restaurants: profileRows.filter((row) => row.account_type === 'restaurant').length,
    carRentals: profileRows.filter((row) => row.account_type === 'car_rental').length,
    totalListings: listingRows.length,
    pendingListings: pending.count ?? 0,
    activeSubscriptions: subRows.filter((row) => row.status === 'active' && new Date(row.expires_at).getTime() > now).length,
    expiredSubscriptions: subRows.filter((row) => new Date(row.expires_at).getTime() <= now).length,
    trialUsers: subRows.filter((row) => row.status === 'trial' && new Date(row.expires_at).getTime() > now).length,
    monthlyRevenue: paymentRows
      .filter((row) => row.status === 'succeeded' && row.paid_at && new Date(row.paid_at).getTime() >= monthStart)
      .reduce((sum, row) => sum + Number(row.amount), 0),
    yearlyRevenue: paymentRows
      .filter((row) => row.status === 'succeeded' && row.paid_at && new Date(row.paid_at).getTime() >= yearStart)
      .reduce((sum, row) => sum + Number(row.amount), 0),
    succeededPayments: paymentRows.filter((row) => row.status === 'succeeded').length,
    failedPayments: paymentRows.filter((row) => row.status === 'failed').length,
  };
}

export async function fetchAllProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(300);
  if (error) throw error;
  return data ?? [];
}

export async function fetchAllListings(): Promise<(Listing & { business_name: string | null })[]> {
  const { data, error } = await supabase
    .from('listings')
    .select('*, businesses!listings_business_id_fkey(name)')
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { businesses, ...listing } = row as unknown as Listing & { businesses: { name: string } | null };
    return { ...listing, business_name: businesses?.name ?? null };
  });
}

export async function fetchAllSubscriptions(): Promise<(Subscription & { business_name: string | null; plan_name: string | null })[]> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*, businesses!subscriptions_business_id_fkey(name), subscription_plans!subscriptions_plan_id_fkey(name)')
    .order('expires_at', { ascending: false })
    .limit(300);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { businesses, subscription_plans, ...sub } = row as unknown as Subscription & {
      businesses: { name: string } | null;
      subscription_plans: { name: string } | null;
    };
    return { ...sub, business_name: businesses?.name ?? null, plan_name: subscription_plans?.name ?? null };
  });
}

export async function fetchAllPayments(): Promise<(Payment & { business_name: string | null })[]> {
  const { data, error } = await supabase
    .from('payments')
    .select('*, businesses!payments_business_id_fkey(name)')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { businesses, ...payment } = row as unknown as Payment & { businesses: { name: string } | null };
    return { ...payment, business_name: businesses?.name ?? null };
  });
}

export async function setUserSuspended(userId: string, suspended: boolean): Promise<void> {
  const { error } = await supabase.from('profiles').update({ is_suspended: suspended }).eq('id', userId);
  if (error) throw error;
}

export async function logAdminAction(input: {
  adminId: string;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: Json;
}): Promise<void> {
  const { error } = await supabase.from('admin_logs').insert({
    admin_id: input.adminId,
    action: input.action,
    target_type: input.targetType ?? null,
    target_id: input.targetId ?? null,
    details: input.details ?? null,
  });
  if (error) console.error('logAdminAction failed', error.message);
}

export async function fetchAdminLogs() {
  const { data, error } = await supabase.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function grantFreePeriod(businessId: string, ownerId: string, days: number): Promise<void> {
  const { data: current, error: readError } = await supabase
    .from('subscriptions')
    .select('id, expires_at')
    .eq('business_id', businessId)
    .order('expires_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (readError) throw readError;

  const base = current && new Date(current.expires_at).getTime() > Date.now() ? new Date(current.expires_at) : new Date();
  const expiresAt = new Date(base.getTime() + days * 86400000).toISOString();

  if (current) {
    const { error } = await supabase
      .from('subscriptions')
      .update({ status: 'active', expires_at: expiresAt })
      .eq('id', current.id);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('subscriptions').insert({
    business_id: businessId,
    owner_id: ownerId,
    status: 'active',
    expires_at: expiresAt,
  });
  if (error) throw error;
}

export async function suspendSubscription(id: string): Promise<void> {
  const { error } = await supabase.from('subscriptions').update({ status: 'suspended' }).eq('id', id);
  if (error) throw error;
}

export async function updatePlan(id: string, patch: Partial<SubscriptionPlan>): Promise<void> {
  const { error } = await supabase.from('subscription_plans').update(patch).eq('id', id);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Storage upload                                                      */
/* ------------------------------------------------------------------ */

const toHex = (value: string) =>
  Array.from(new TextEncoder().encode(value), (byte) => byte.toString(16).padStart(2, '0')).join('');

export async function uploadImage(file: File, userId: string): Promise<string> {
  if (file.size > 1024 * 1024) {
    throw new Error('L’image dépasse 1 Mo. Compressez-la avant l’envoi.');
  }
  const dot = file.name.lastIndexOf('.');
  const stem = dot > 0 ? file.name.slice(0, dot) : file.name;
  const ext = dot > 0 ? file.name.slice(dot) : '';
  const safeName = `${toHex(stem)}${ext}`;
  const path = `${userId}/${Date.now()}-${safeName}`;
  const { data, error } = await supabase.storage.from('images').upload(path, file, { contentType: file.type });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from('images').getPublicUrl(data.path);
  return urlData.publicUrl;
}


/* ------------------------------------------------------------------ */
/* Professional dashboard                                              */
/* ------------------------------------------------------------------ */

export interface ListingEventRow {
  id: string;
  event_type: ListingEventType;
  listing_id: string | null;
  created_at: string;
}

export interface ProStatsRange {
  profileViews: number;
  listingViews: number;
  phoneClicks: number;
  whatsappClicks: number;
  messages: number;
  reviews: number;
  ratingAvg: number;
  daily: { date: string; views: number; clicks: number }[];
  perListing: { listing_id: string; title: string; views: number }[];
  totals: { listingViews: number; phoneClicks: number; whatsappClicks: number };
}

export async function fetchRecentListingEvents(
  businessId: string,
  limit = 8,
): Promise<(ListingEventRow & { listing_title: string | null })[]> {
  const { data, error } = await supabase
    .from('listing_events')
    .select('id, event_type, listing_id, created_at, listings!listing_events_listing_id_fkey(title)')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { listings, ...event } = row as unknown as ListingEventRow & { listings: { title: string } | null };
    return { ...event, listing_title: listings?.title ?? null };
  });
}

export async function fetchBusinessStatsRange(businessId: string, days = 30): Promise<ProStatsRange> {
  const span = Math.min(Math.max(Math.round(days), 1), 365);
  const since = new Date(Date.now() - (span - 1) * 86400000).toISOString();
  const [events, listings, conversations, reviews] = await Promise.all([
    supabase
      .from('listing_events')
      .select('event_type, listing_id, created_at')
      .eq('business_id', businessId)
      .gte('created_at', since)
      .limit(10000),
    supabase
      .from('listings')
      .select('id, title, views_count, phone_clicks, whatsapp_clicks, rating_avg')
      .eq('business_id', businessId)
      .limit(200),
    supabase.from('conversations').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
    supabase
      .from('reviews')
      .select('rating, listings!reviews_listing_id_fkey!inner(business_id)')
      .eq('listings.business_id', businessId)
      .limit(1000),
  ]);
  if (events.error) throw events.error;
  if (listings.error) throw listings.error;

  const rows = events.data ?? [];
  const listingRows = listings.data ?? [];
  const reviewRows = (reviews.data ?? []) as unknown as { rating: number }[];

  const dailyMap = new Map<string, { views: number; clicks: number }>();
  for (let i = span - 1; i >= 0; i -= 1) {
    const key = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    dailyMap.set(key, { views: 0, clicks: 0 });
  }

  const perListingMap = new Map<string, number>();
  rows.forEach((row) => {
    const bucket = dailyMap.get(row.created_at.slice(0, 10));
    if (bucket) {
      if (row.event_type === 'listing_view' || row.event_type === 'profile_view') bucket.views += 1;
      if (row.event_type === 'phone_click' || row.event_type === 'whatsapp_click') bucket.clicks += 1;
    }
    if (row.event_type === 'listing_view' && row.listing_id) {
      perListingMap.set(row.listing_id, (perListingMap.get(row.listing_id) ?? 0) + 1);
    }
  });

  const titleById = new Map(listingRows.map((row) => [row.id, row.title]));
  const perListing = perListingMap.size
    ? Array.from(perListingMap.entries())
        .map(([listingId, views]) => ({
          listing_id: listingId,
          title: titleById.get(listingId) ?? 'Annonce supprimée',
          views,
        }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 6)
    : [...listingRows]
        .map((row) => ({ listing_id: row.id, title: row.title, views: Number(row.views_count ?? 0) }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 6);

  const ratingAvg = reviewRows.length
    ? reviewRows.reduce((sum, row) => sum + row.rating, 0) / reviewRows.length
    : listingRows.reduce((sum, row) => sum + Number(row.rating_avg ?? 0), 0) / Math.max(listingRows.length, 1);

  return {
    profileViews: rows.filter((row) => row.event_type === 'profile_view').length,
    listingViews: rows.filter((row) => row.event_type === 'listing_view').length,
    phoneClicks: rows.filter((row) => row.event_type === 'phone_click').length,
    whatsappClicks: rows.filter((row) => row.event_type === 'whatsapp_click').length,
    messages: conversations.count ?? 0,
    reviews: reviewRows.length,
    ratingAvg: Number(ratingAvg.toFixed(2)),
    daily: Array.from(dailyMap.entries()).map(([date, value]) => ({ date, ...value })),
    perListing,
    totals: {
      listingViews: listingRows.reduce((sum, row) => sum + Number(row.views_count ?? 0), 0),
      phoneClicks: listingRows.reduce((sum, row) => sum + Number(row.phone_clicks ?? 0), 0),
      whatsappClicks: listingRows.reduce((sum, row) => sum + Number(row.whatsapp_clicks ?? 0), 0),
    },
  };
}

export async function fetchSubscriptionWithPlan(
  businessId: string,
): Promise<(Subscription & { plan_name: string | null }) | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*, subscription_plans!subscriptions_plan_id_fkey(name)')
    .eq('business_id', businessId)
    .order('expires_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { subscription_plans, ...subscription } = data as unknown as Subscription & {
    subscription_plans: { name: string } | null;
  };
  return { ...subscription, plan_name: subscription_plans?.name ?? null };
}

export async function fetchPlansForAccountType(accountType: AccountType): Promise<SubscriptionPlan[]> {
  const { data, error } = await supabase
    .from('subscription_plans')
    .select('*')
    .eq('account_type', accountType)
    .eq('is_active', true)
    .order('price')
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function fetchPaymentsWithPlan(
  ownerId: string,
): Promise<(Payment & { plan_name: string | null; billing_period: string | null })[]> {
  const { data, error } = await supabase
    .from('payments')
    .select('*, subscription_plans!payments_plan_id_fkey(name, billing_period)')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { subscription_plans, ...payment } = row as unknown as Payment & {
      subscription_plans: { name: string; billing_period: string } | null;
    };
    return {
      ...payment,
      plan_name: subscription_plans?.name ?? null,
      billing_period: subscription_plans?.billing_period ?? null,
    };
  });
}

export async function fetchMessagesForConversations(conversationIds: string[], limit = 400): Promise<Message[]> {
  if (!conversationIds.length) return [];
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .in('conversation_id', conversationIds)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function replaceListingImages(listingId: string, urls: string[]): Promise<void> {
  const { error: deleteError } = await supabase.from('listing_images').delete().eq('listing_id', listingId);
  if (deleteError) throw deleteError;
  if (!urls.length) return;
  const { error } = await supabase
    .from('listing_images')
    .insert(urls.map((url, index) => ({ listing_id: listingId, url, sort_order: index })));
  if (error) throw error;
}

export async function deleteListingCascade(listingId: string): Promise<void> {
  const { error: imageError } = await supabase.from('listing_images').delete().eq('listing_id', listingId);
  if (imageError) throw imageError;
  const { error: dishError } = await supabase.from('restaurant_dishes').delete().eq('listing_id', listingId);
  if (dishError) throw dishError;
  const { error } = await supabase.from('listings').delete().eq('id', listingId);
  if (error) throw error;
}

export async function setPrimaryListingImage(listingId: string, imageId: string): Promise<void> {
  const images = await fetchListingImages(listingId);
  const ordered = [...images].sort((a, b) => {
    if (a.id === imageId) return -1;
    if (b.id === imageId) return 1;
    return a.sort_order - b.sort_order;
  });
  const results = await Promise.all(
    ordered.map((image, index) => supabase.from('listing_images').update({ sort_order: index }).eq('id', image.id)),
  );
  const failed = results.find((result) => result.error);
  if (failed?.error) throw failed.error;
}

export async function removeStorageImage(url: string): Promise<void> {
  const marker = '/storage/v1/object/public/images/';
  const index = url.indexOf(marker);
  if (index === -1) return;
  const path = decodeURIComponent(url.slice(index + marker.length).split('?')[0]);
  if (!path) return;
  const { error } = await supabase.storage.from('images').remove([path]);
  if (error) console.error('removeStorageImage failed', error.message);
}

/* ------------------------------------------------------------------ */
/* Flux de vidéos verticales                                           */
/* ------------------------------------------------------------------ */

export interface VideoFeedItem {
  id: string;
  user_id: string;
  business_id: string | null;
  listing_id: string | null;
  video_url: string;
  thumbnail_url: string | null;
  caption: string | null;
  likes_count: number;
  comments_count: number;
  views_count: number;
  created_at: string;
  author_name: string;
  author_username: string | null;
  author_avatar: string | null;
  liked_by_me: boolean;
}

export interface VideoCommentItem {
  id: string;
  video_id: string;
  user_id: string | null;
  visitor_name: string | null;
  content: string;
  created_at: string;
  author_name: string;
  author_avatar: string | null;
}

const VIDEO_ERROR_MESSAGES: Record<string, string> = {
  RATE_LIMITED: 'Trop d’interactions en peu de temps. Patientez quelques minutes avant de réessayer.',
  RATE_LIMITED_DAY: 'Limite quotidienne atteinte. Vous pourrez commenter à nouveau demain.',
  DUPLICATE_COMMENT: 'Vous avez déjà publié ce commentaire récemment.',
  TOO_MANY_LINKS: 'Votre message contient trop de liens.',
  SPAM_DETECTED: 'Votre message a été identifié comme du spam.',
  CONTENT_TOO_SHORT: 'Votre commentaire est trop court.',
  CONTENT_TOO_LONG: 'Votre commentaire dépasse 500 caractères.',
  VIDEO_NOT_FOUND: 'Cette vidéo n’est plus disponible.',
  VISITOR_REQUIRED: 'Impossible d’identifier votre navigateur. Autorisez le stockage local puis réessayez.',
};

function videoErrorMessage(message: string): string {
  const code = Object.keys(VIDEO_ERROR_MESSAGES).find((key) => message.includes(key));
  return code ? VIDEO_ERROR_MESSAGES[code] : message;
}

interface PublicProfileLite {
  id: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
}

function displayName(profile: PublicProfileLite | undefined): string {
  if (!profile) return 'Membre Mozice';
  const full = [profile.first_name, profile.last_name].filter(Boolean).join(' ').trim();
  return full || profile.username || 'Membre Mozice';
}

async function fetchPublicProfiles(ids: string[]): Promise<Map<string, PublicProfileLite>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase
    .from('public_profiles')
    .select('id, username, first_name, last_name, avatar_url')
    .in('id', ids);
  if (error) throw error;
  const map = new Map<string, PublicProfileLite>();
  (data ?? []).forEach((row) => {
    if (row.id) map.set(row.id, row as PublicProfileLite);
  });
  return map;
}

export async function fetchVideos(limit = 20): Promise<VideoFeedItem[]> {
  const { data, error } = await supabase
    .from('videos')
    .select(
      'id, user_id, business_id, listing_id, video_url, thumbnail_url, caption, likes_count, comments_count, views_count, created_at',
    )
    .eq('is_published', true)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;

  const rows = data ?? [];
  if (rows.length === 0) return [];

  const profiles = await fetchPublicProfiles([...new Set(rows.map((row) => row.user_id))]);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const videoIds = rows.map((row) => row.id);
  let likedIds = new Set<string>();
  if (user) {
    const { data: likes } = await supabase
      .from('video_likes')
      .select('video_id')
      .eq('user_id', user.id)
      .in('video_id', videoIds);
    likedIds = new Set((likes ?? []).map((like) => like.video_id));
  } else {
    const { data: likes } = await supabase
      .from('video_likes')
      .select('video_id')
      .eq('visitor_id', getVisitorId())
      .in('video_id', videoIds);
    likedIds = new Set((likes ?? []).map((like) => like.video_id));
  }

  return rows.map((row) => {
    const profile = profiles.get(row.user_id);
    return {
      ...row,
      author_name: displayName(profile),
      author_username: profile?.username ?? null,
      author_avatar: profile?.avatar_url ?? null,
      liked_by_me: likedIds.has(row.id),
    };
  });
}

export async function toggleVideoLike(videoId: string): Promise<{ liked: boolean; count: number }> {
  const { data, error } = await supabase.rpc('toggle_video_like', {
    p_video_id: videoId,
    p_visitor_id: getVisitorId(),
  });
  if (error) throw new Error(videoErrorMessage(error.message));
  const payload = (data ?? {}) as { liked?: boolean; count?: number };
  return { liked: Boolean(payload.liked), count: Number(payload.count ?? 0) };
}

export async function fetchVideoComments(videoId: string): Promise<VideoCommentItem[]> {
  const { data, error } = await supabase
    .from('video_comments')
    .select('id, video_id, user_id, visitor_name, content, created_at')
    .eq('video_id', videoId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;

  const rows = data ?? [];
  if (rows.length === 0) return [];
  const authorIds = [...new Set(rows.map((row) => row.user_id).filter((id): id is string => Boolean(id)))];
  const profiles = await fetchPublicProfiles(authorIds);

  return rows.map((row) => {
    const profile = row.user_id ? profiles.get(row.user_id) : undefined;
    return {
      ...row,
      author_name: profile ? displayName(profile) : row.visitor_name || 'Visiteur',
      author_avatar: profile?.avatar_url ?? null,
    };
  });
}

export async function addVideoComment(videoId: string, content: string, visitorName?: string): Promise<void> {
  const trimmed = content.trim();
  if (trimmed.length === 0) throw new Error('Le commentaire est vide.');
  const { error } = await supabase.rpc('add_video_comment', {
    p_video_id: videoId,
    p_content: trimmed,
    p_visitor_id: getVisitorId(),
    p_visitor_name: visitorName?.trim() || undefined,
  });
  if (error) throw new Error(videoErrorMessage(error.message));
}

export async function trackVideoView(videoId: string): Promise<void> {
  const { error } = await supabase.rpc('track_video_view', { p_video_id: videoId });
  if (error) throw error;
}

export async function createVideo(input: {
  videoUrl: string;
  thumbnailUrl?: string | null;
  caption?: string | null;
  businessId?: string | null;
  listingId?: string | null;
}): Promise<void> {
  const { error } = await supabase.from('videos').insert({
    video_url: input.videoUrl,
    thumbnail_url: input.thumbnailUrl ?? null,
    caption: input.caption ?? null,
    business_id: input.businessId ?? null,
    listing_id: input.listingId ?? null,
  });
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Médias d'annonce (vidéo facultative)                                */
/* ------------------------------------------------------------------ */

export async function uploadVideo(file: File, userId: string): Promise<string> {
  const maxBytes = 50 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('La vidéo dépasse 50 Mo. Compressez-la avant l’envoi.');
  }
  if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
    throw new Error('Format vidéo non pris en charge. Utilisez MP4, WebM ou MOV.');
  }
  const dot = file.name.lastIndexOf('.');
  const stem = dot > 0 ? file.name.slice(0, dot) : file.name;
  const ext = dot > 0 ? file.name.slice(dot) : '.mp4';
  const safeName = `${toHex(stem)}${ext}`;
  const path = `${userId}/${Date.now()}-${safeName}`;
  const { data, error } = await supabase.storage.from('videos').upload(path, file, { contentType: file.type });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from('videos').getPublicUrl(data.path);
  return urlData.publicUrl;
}

export async function updateListingVideo(
  listingId: string,
  videoUrl: string | null,
  thumbnailUrl: string | null = null,
): Promise<void> {
  const { error } = await supabase
    .from('listings')
    .update({ video_url: videoUrl, video_thumbnail_url: thumbnailUrl })
    .eq('id', listingId);
  if (error) throw error;
}

export async function removeStorageVideo(url: string): Promise<void> {
  const marker = '/storage/v1/object/public/videos/';
  const index = url.indexOf(marker);
  if (index === -1) return;
  const path = decodeURIComponent(url.slice(index + marker.length));
  const { error } = await supabase.storage.from('videos').remove([path]);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Paramètres de l'essai gratuit                                       */
/* ------------------------------------------------------------------ */

export interface TrialSettings {
  enabled: boolean;
  days: number;
}

export async function fetchTrialSettings(): Promise<TrialSettings> {
  const settings = await fetchPlatformSettings();
  const enabledRaw = settings.trial_enabled;
  const daysRaw = settings.trial_days;
  const days = Number(daysRaw ?? 7);
  return {
    enabled: enabledRaw === undefined || enabledRaw === null ? true : String(enabledRaw) === 'true',
    days: Number.isFinite(days) && days > 0 ? Math.round(days) : 7,
  };
}

export async function updateTrialSettings(enabled: boolean, days: number): Promise<void> {
  const safeDays = Math.min(Math.max(Math.round(days), 1), 365);
  await updatePlatformSetting('trial_enabled', enabled ? 'true' : 'false');
  await updatePlatformSetting('trial_days', String(safeDays));
}
