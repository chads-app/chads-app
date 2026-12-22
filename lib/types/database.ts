export type FlowMode =
  | "direct_redirect"
  | "incentive_whatsapp"
  | "incentive_form";

export type IdentitySource =
  | "whatsapp_bridge"
  | "web_form"
  | "checkout_pixel";

export type EcommercePlatform = "tiendanube" | "shopify";

export type PlanTier = "free" | "solo" | "teams" | "omni";

export type CrmLeadStage = "new" | "contacted" | "followup" | "won" | "lost";

export type CrmLeadSource =
  | "nfc_card"
  | "digital_card"
  | "manual"
  | "team_nfc"
  | "team_expo"
  | "paper_scan";

export type CrmActivityType =
  | "note"
  | "call"
  | "whatsapp"
  | "email"
  | "meeting"
  | "task"
  | "nfc_tap";

export type ProfileButtonShape = "pill" | "rounded" | "square";

export type TeamCardStatus = "active" | "unassigned" | "suspended";

export type StorePaymentStatus = "pending" | "paid" | "failed" | "refunded";

export type StoreFulfillmentStatus =
  | "pending_payment"
  | "to_encode"
  | "encoded"
  | "shipped"
  | "delivered"
  | "cancelled";

export type InternalAdminRole = "super_admin" | "operator";

export type ProfileThemeStyle = "light" | "dark" | "brand";

export type ProfileBannerStyle = "solid" | "gradient" | "image";

export type NfcDeviceType = "card" | "keychain" | "sticker" | "totem" | "service";

export type NfcCardFinish = "matte_black" | "chads_orange" | "frost_white";

export type SocialLinkItem = {
  label: string;
  url: string;
};

export type BlogFaqItem = {
  question: string;
  answer: string;
};

export type BlogPostRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  category: string;
  quick_answer: string;
  content_md: string;
  faqs: BlogFaqItem[];
  keywords: string[];
  author_name: string;
  reading_time_min: number;
  cta_plan: PlanTier;
  published: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
};

export type DeviceOs =
  | "ios"
  | "android"
  | "macos"
  | "windows"
  | "linux"
  | "other";

export type OrganizationRow = {
  id: string;
  name: string;
  slug: string;
  webhook_secret: string;
  attribution_window_days: number;
  commission_rate: number;
  brand_color: string;
  brand_logo_url: string | null;
  brand_mark: string;
  ecart_pay_customer_id: string | null;
  cfdi_rfc: string | null;
  whatsapp_default_number: string | null;
  plan_tier: PlanTier;
  ai_pro_addon_active?: boolean;
  ai_extra_credits?: number;
  created_at: string;
};

export type DigitalProfileRow = {
  id: string;
  org_id: string;
  user_id: string | null;
  handle: string;
  display_name: string;
  job_title: string | null;
  company_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website_url: string | null;
  website_label?: string | null;
  accent_color: string;
  theme_style: ProfileThemeStyle;
  banner_style?: ProfileBannerStyle;
  banner_secondary_color?: string | null;
  banner_image_url?: string | null;
  button_shape?: ProfileButtonShape;
  views_count: number;
  vcard_downloads_count: number;
  social_links: SocialLinkItem[];
  nfc_tag_id: string | null;
  lead_capture_enabled: boolean;
  booking_enabled?: boolean;
  booking_config?: Record<string, unknown> | null;
  ai_concierge_enabled?: boolean;
  ai_context?: string | null;
  is_public: boolean;
  created_at: string;
  updated_at: string;
};

export type AiFeatureKey =
  | "profile_autofill"
  | "crm_capture"
  | "crm_followup"
  | "command_bar"
  | "profile_concierge";

export type AiBillingTier = "included_config" | "paid_addon";

export type AiUsageEventRow = {
  id: string;
  org_id: string;
  user_id: string | null;
  feature: AiFeatureKey;
  billing_tier?: AiBillingTier;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  estimated_cost_usd: number;
  created_at: string;
};

export type ProfileBookingRow = {
  id: string;
  org_id: string;
  profile_id: string;
  guest_name: string;
  guest_email: string;
  guest_phone: string | null;
  guest_company: string | null;
  notes: string | null;
  start_at: string;
  end_at: string;
  duration_min: number;
  timezone: string;
  meeting_title: string;
  location_type: string;
  meeting_url: string | null;
  calendar_provider: string;
  status: "confirmed" | "completed" | "cancelled";
  created_at: string;
};

export type CrmLeadRow = {
  id: string;
  org_id: string;
  profile_id: string | null;
  team_card_id: string | null;
  seller_id: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  prospect_role: string | null;
  interest: string | null;
  active_event_name: string;
  notes: string | null;
  stage: CrmLeadStage;
  source: CrmLeadSource;
  next_followup_at: string | null;
  tags: string[];
  deal_value: number | null;
  created_at: string;
  updated_at: string;
};

export type CrmActivityRow = {
  id: string;
  org_id: string;
  lead_id: string | null;
  activity_type: CrmActivityType;
  title: string;
  body: string | null;
  due_at: string | null;
  completed: boolean;
  completed_at: string | null;
  created_by_email: string | null;
  created_at: string;
  updated_at: string;
};

export type TeamSellerRow = {
  id: string;
  org_id: string;
  user_id: string | null;
  full_name: string;
  initials: string;
  role_title: string;
  city: string;
  phone_pretty: string;
  phone_e164: string;
  whatsapp_number: string;
  email: string | null;
  catalog_url: string | null;
  maps_url: string | null;
  note_title: string;
  note_text: string;
  pin_hash: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type TeamCardRow = {
  id: string;
  org_id: string;
  tag_code: string;
  seller_id: string | null;
  status: TeamCardStatus;
  expo_mode_default: boolean;
  active_event_name: string | null;
  active_event_checkin_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TeamCheckinRow = {
  id: string;
  org_id: string;
  card_id: string;
  seller_id: string | null;
  event_name: string;
  lat: number | null;
  lng: number | null;
  accuracy_m: number | null;
  created_at: string;
};

export type SecurityAuditLogRow = {
  id: string;
  org_id: string | null;
  card_id: string | null;
  event_code: string;
  detail: string;
  created_at: string;
};

export type StoreOrderRow = {
  id: string;
  order_number: string;
  org_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_company: string | null;
  customer_rfc: string | null;
  plan_tier: PlanTier;
  items: unknown;
  subtotal_mxn: number;
  shipping_mxn: number;
  total_mxn: number;
  currency: string;
  payment_provider: string;
  payment_status: StorePaymentStatus;
  ecart_pay_order_id: string | null;
  ecart_pay_checkout_url: string | null;
  fulfillment_status: StoreFulfillmentStatus;
  shipping_address: unknown;
  envia_carrier: string | null;
  envia_service: string | null;
  envia_tracking_number: string | null;
  envia_label_url: string | null;
  provisioned_tag_codes: string[];
  notes: string | null;
  sales_id?: string | null;
  sales_rep_name?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  created_at: string;
  updated_at: string;
};

export type DemoSalesLinkRow = {
  id: string;
  sales_id: string;
  sales_rep_name: string | null;
  client_company: string | null;
  client_contact: string | null;
  client_phone: string | null;
  plan_tier: PlanTier;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string | null;
  checkout_url: string;
  delivery_channel: string;
  status: "sent" | "converted";
  converted_order_id: string | null;
  converted_at: string | null;
  created_at: string;
};

export type SalesRepRow = {
  sales_id: number;
  email: string;
  full_name: string;
  user_id: string | null;
  active: boolean;
  created_at: string;
};

export type InternalAdminRow = {
  id: string;
  email: string;
  user_id: string | null;
  full_name: string | null;
  role: InternalAdminRole;
  active: boolean;
  invited_by_email: string | null;
  created_at: string;
  updated_at: string;
};

export type InternalAdminInviteRow = {
  id: string;
  email: string;
  role: InternalAdminRole;
  token_hash: string;
  invited_by_email: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

export type PublicTeamCardProfile = {
  card_id: string;
  org_id: string;
  tag_code: string;
  organization_name: string;
  brand_mark: string;
  brand_color: string;
  seller_id: string;
  seller_name: string;
  initials: string;
  role_title: string;
  city: string;
  phone_pretty: string;
  phone_e164: string;
  whatsapp_number: string;
  email: string | null;
  catalog_url: string | null;
  maps_url: string | null;
  note_title: string;
  note_text: string;
  expo_mode_default: boolean;
  active_event_name: string | null;
  has_pin: boolean;
};

export type OrganizationMemberRow = {
  org_id: string;
  user_id: string;
  role: "owner" | "admin" | "member";
  created_at: string;
};

export type StoreRow = {
  id: string;
  org_id: string;
  name: string;
  city: string | null;
  address: string | null;
  created_at: string;
};

export type NfcTagRow = {
  id: string;
  tag_code: string;
  org_id: string;
  store_id: string;
  staff_name: string | null;
  flow_mode: FlowMode;
  destination_url: string;
  whatsapp_number: string | null;
  incentive_title: string | null;
  incentive_code: string | null;
  signing_secret: string | null;
  last_counter: number;
  device_type: NfcDeviceType;
  card_finish: NfcCardFinish;
  is_active: boolean;
  created_at: string;
};

export type NfcFactoryInventoryStatus = "unclaimed" | "claimed" | "revoked";

export type NfcFactoryInventoryRow = {
  id: string;
  tag_code: string;
  activation_pin: string;
  batch_label: string;
  device_type: NfcDeviceType;
  card_finish: NfcCardFinish;
  plan_tier: "solo" | "teams" | "omni";
  status: NfcFactoryInventoryStatus;
  order_id: string | null;
  claimed_org_id: string | null;
  claimed_by_user_id: string | null;
  claimed_tag_id: string | null;
  claimed_at: string | null;
  created_by_email: string | null;
  created_at: string;
};

export type TapEventRow = {
  id: string;
  tag_id: string;
  org_id: string;
  store_id: string;
  chads_pid: string;
  claim_code: string | null;
  is_verified_tap: boolean;
  chip_counter: number | null;
  device_os: string;
  user_agent_hash: string;
  created_at: string;
};

export type IdentityGraphRow = {
  id: string;
  org_id: string;
  chads_pid: string;
  email: string | null;
  phone: string | null;
  source: IdentitySource;
  updated_at: string;
};

export type AttributedConversionRow = {
  id: string;
  org_id: string;
  store_id: string;
  tag_id: string;
  tap_event_id: string;
  external_order_id: string;
  platform: EcommercePlatform;
  order_total: number;
  currency: string;
  staff_commission: number;
  customer_identifier: string;
  time_to_convert_hours: number;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      organizations: {
        Row: OrganizationRow;
        Insert: Partial<OrganizationRow> & Pick<OrganizationRow, "name" | "slug">;
        Update: Partial<OrganizationRow>;
        Relationships: [];
      };
      organization_members: {
        Row: OrganizationMemberRow;
        Insert: Partial<OrganizationMemberRow> &
          Pick<OrganizationMemberRow, "org_id" | "user_id">;
        Update: Partial<OrganizationMemberRow>;
        Relationships: [];
      };
      stores: {
        Row: StoreRow;
        Insert: Partial<StoreRow> & Pick<StoreRow, "org_id" | "name">;
        Update: Partial<StoreRow>;
        Relationships: [];
      };
      nfc_tags: {
        Row: NfcTagRow;
        Insert: Partial<NfcTagRow> &
          Pick<NfcTagRow, "tag_code" | "org_id" | "store_id" | "destination_url">;
        Update: Partial<NfcTagRow>;
        Relationships: [];
      };
      tap_events: {
        Row: TapEventRow;
        Insert: Partial<TapEventRow> &
          Pick<
            TapEventRow,
            "tag_id" | "org_id" | "store_id" | "chads_pid" | "user_agent_hash"
          >;
        Update: Partial<TapEventRow>;
        Relationships: [];
      };
      identity_graph: {
        Row: IdentityGraphRow;
        Insert: Partial<IdentityGraphRow> &
          Pick<IdentityGraphRow, "org_id" | "chads_pid" | "source">;
        Update: Partial<IdentityGraphRow>;
        Relationships: [];
      };
      attributed_conversions: {
        Row: AttributedConversionRow;
        Insert: Partial<AttributedConversionRow> &
          Pick<
            AttributedConversionRow,
            | "org_id"
            | "store_id"
            | "tag_id"
            | "tap_event_id"
            | "external_order_id"
            | "platform"
            | "order_total"
            | "customer_identifier"
            | "time_to_convert_hours"
          >;
        Update: Partial<AttributedConversionRow>;
        Relationships: [];
      };
      digital_profiles: {
        Row: DigitalProfileRow;
        Insert: Partial<DigitalProfileRow> &
          Pick<DigitalProfileRow, "org_id" | "handle" | "display_name">;
        Update: Partial<DigitalProfileRow>;
        Relationships: [];
      };
      crm_leads: {
        Row: CrmLeadRow;
        Insert: Partial<CrmLeadRow> & Pick<CrmLeadRow, "org_id" | "full_name">;
        Update: Partial<CrmLeadRow>;
        Relationships: [];
      };
      crm_activities: {
        Row: CrmActivityRow;
        Insert: Partial<CrmActivityRow> &
          Pick<CrmActivityRow, "org_id" | "activity_type" | "title">;
        Update: Partial<CrmActivityRow>;
        Relationships: [];
      };
      team_sellers: {
        Row: TeamSellerRow;
        Insert: Partial<TeamSellerRow> &
          Pick<
            TeamSellerRow,
            | "org_id"
            | "full_name"
            | "initials"
            | "role_title"
            | "phone_pretty"
            | "phone_e164"
            | "whatsapp_number"
          >;
        Update: Partial<TeamSellerRow>;
        Relationships: [];
      };
      team_cards: {
        Row: TeamCardRow;
        Insert: Partial<TeamCardRow> & Pick<TeamCardRow, "org_id" | "tag_code">;
        Update: Partial<TeamCardRow>;
        Relationships: [];
      };
      team_checkins: {
        Row: TeamCheckinRow;
        Insert: Partial<TeamCheckinRow> &
          Pick<TeamCheckinRow, "org_id" | "card_id" | "event_name">;
        Update: Partial<TeamCheckinRow>;
        Relationships: [];
      };
      security_audit_logs: {
        Row: SecurityAuditLogRow;
        Insert: Partial<SecurityAuditLogRow> &
          Pick<SecurityAuditLogRow, "event_code" | "detail">;
        Update: Partial<SecurityAuditLogRow>;
        Relationships: [];
      };
      store_orders: {
        Row: StoreOrderRow;
        Insert: Partial<StoreOrderRow> &
          Pick<
            StoreOrderRow,
            "order_number" | "customer_name" | "customer_email" | "customer_phone"
          >;
        Update: Partial<StoreOrderRow>;
        Relationships: [];
      };
      internal_admins: {
        Row: InternalAdminRow;
        Insert: Partial<InternalAdminRow> & Pick<InternalAdminRow, "email">;
        Update: Partial<InternalAdminRow>;
        Relationships: [];
      };
      internal_admin_invites: {
        Row: InternalAdminInviteRow;
        Insert: Partial<InternalAdminInviteRow> &
          Pick<
            InternalAdminInviteRow,
            "email" | "token_hash" | "invited_by_email" | "expires_at"
          >;
        Update: Partial<InternalAdminInviteRow>;
        Relationships: [];
      };
      blog_posts: {
        Row: BlogPostRow;
        Insert: Partial<BlogPostRow> &
          Pick<BlogPostRow, "slug" | "title" | "quick_answer" | "content_md">;
        Update: Partial<BlogPostRow>;
        Relationships: [];
      };
      demo_sales_links: {
        Row: DemoSalesLinkRow;
        Insert: Partial<DemoSalesLinkRow> &
          Pick<DemoSalesLinkRow, "sales_id" | "checkout_url">;
        Update: Partial<DemoSalesLinkRow>;
        Relationships: [];
      };
      sales_reps: {
        Row: SalesRepRow;
        Insert: Partial<SalesRepRow> & Pick<SalesRepRow, "email" | "full_name">;
        Update: Partial<SalesRepRow>;
        Relationships: [];
      };
      profile_bookings: {
        Row: ProfileBookingRow;
        Insert: Partial<ProfileBookingRow> &
          Pick<
            ProfileBookingRow,
            | "org_id"
            | "profile_id"
            | "guest_name"
            | "guest_email"
            | "start_at"
            | "end_at"
            | "meeting_title"
          >;
        Update: Partial<ProfileBookingRow>;
        Relationships: [];
      };
      ai_usage_events: {
        Row: AiUsageEventRow;
        Insert: Partial<AiUsageEventRow> &
          Pick<AiUsageEventRow, "org_id" | "feature" | "model">;
        Update: Partial<AiUsageEventRow>;
        Relationships: [];
      };
      nfc_factory_inventory: {
        Row: NfcFactoryInventoryRow;
        Insert: Partial<NfcFactoryInventoryRow> &
          Pick<NfcFactoryInventoryRow, "tag_code" | "activation_pin">;
        Update: Partial<NfcFactoryInventoryRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      increment_profile_counter: {
        Args: { p_handle: string; p_metric: string };
        Returns: undefined;
      };
      get_public_team_card_profile: {
        Args: { p_tag_code: string };
        Returns: PublicTeamCardProfile[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
