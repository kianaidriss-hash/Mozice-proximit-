import type { Database } from './database.types';

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];
export type Enums<T extends keyof Database['public']['Enums']> = Database['public']['Enums'][T];

export type Profile = Tables<'profiles'>;
export type Business = Tables<'businesses'>;
export type Listing = Tables<'listings'>;
export type ListingImage = Tables<'listing_images'>;
export type Dish = Tables<'restaurant_dishes'>;
export type Review = Tables<'reviews'>;
export type Conversation = Tables<'conversations'>;
export type Message = Tables<'messages'>;
export type Favorite = Tables<'favorites'>;
export type SubscriptionPlan = Tables<'subscription_plans'>;
export type Subscription = Tables<'subscriptions'>;
export type Payment = Tables<'payments'>;
export type UserLicense = Tables<'user_licenses'>;
export type Notification = Tables<'notifications'>;
export type City = Tables<'cities'>;
export type District = Tables<'districts'>;
export type PlatformSetting = Tables<'platform_settings'>;
export type AdminLog = Tables<'admin_logs'>;

export type AccountType = Enums<'account_type'>;
export type ListingStatus = Enums<'listing_status'>;
export type SubscriptionStatus = Enums<'subscription_status'>;
export type BillingPeriod = Enums<'billing_period'>;
export type ListingEventType = Enums<'listing_event_type'>;

/** Listing row enriched with its business and gallery, as returned by the public search API. */
export interface ListingCardData {
  id: string;
  business_id: string;
  title: string;
  category: AccountType;
  city: string | null;
  district: string | null;
  price_hour: number | null;
  price_day: number | null;
  price_night: number | null;
  price_week: number | null;
  price_month: number | null;
  price_sejour: number | null;
  currency: string;
  rating_avg: number;
  reviews_count: number;
  views_count: number;
  is_verified: boolean;
  is_sponsored: boolean;
  bedrooms: number | null;
  bathrooms: number | null;
  seats: number | null;
  transmission: string | null;
  vehicle_brand: string | null;
  vehicle_model: string | null;
  vehicle_year: number | null;
  created_at: string;
  business_name: string | null;
  image_url: string | null;
}

export interface ListingDetail extends Listing {
  business: Business | null;
  images: ListingImage[];
  dishes: Dish[];
  reviews: Review[];
}

export interface SearchFilters {
  category?: AccountType;
  city?: string;
  district?: string;
  query?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'popularity' | 'recent';
  limit?: number;
  offset?: number;
}

export interface AdminStats {
  totalUsers: number;
  hotels: number;
  apartments: number;
  restaurants: number;
  carRentals: number;
  totalListings: number;
  pendingListings: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
  trialUsers: number;
  monthlyRevenue: number;
  yearlyRevenue: number;
  succeededPayments: number;
  failedPayments: number;
}

export interface BusinessStats {
  profileViews: number;
  listingViews: number;
  phoneClicks: number;
  whatsappClicks: number;
  messages: number;
  reviews: number;
  ratingAvg: number;
  visibilityScore: number;
  daily: { date: string; views: number; clicks: number }[];
}
