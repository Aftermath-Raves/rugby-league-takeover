-- Editable homepage stat band.
--
-- "17,000 Supporters / 4 Years Running / 7 Days of Events" were hardcoded in
-- AboutSection.jsx, with nowhere in admin to change them. A supporter count
-- goes stale the moment it ships.
--
-- about_stats holds an array of { value, label } for the three fixed slots
-- (icons stay in code). Empty array = use the code defaults; the client
-- parser (src/lib/about-stats.js) falls back per slot, so one bad entry
-- cannot blank the band.
alter table public.site_settings
  add column if not exists about_stats jsonb not null default '[]'::jsonb;

-- Re-expose the public read view with about_stats appended at the END of the
-- select list (CREATE OR REPLACE raises 42P16 if existing output columns are
-- reordered or renamed, and rebuilding from a stale definition would silently
-- drop newer columns). The 76 columns below were checked column-for-column, in
-- order, against the keys of a live /rest/v1/site_settings_view response
-- captured from the public site when this migration was written.
create or replace view public.site_settings_view as
 SELECT id,
    site_logo_url,
    hero_eyebrow,
    hero_eyebrow_visible,
    hero_title,
    hero_description,
    hero_button_label,
    ticker_items,
    background_video_urls,
    contact_email,
    social_facebook_url,
    social_instagram_url,
    social_tiktok_url,
    facebook_fans,
    legal_terms,
    legal_privacy,
    news_eyebrow,
    news_title,
    news_description,
    about_eyebrow,
    about_title,
    about_description,
    about_body,
    about_highlight,
    about_image_url,
    about_image_caption,
    travel_eyebrow,
    travel_title,
    travel_description,
    registration_eyebrow,
    registration_title,
    registration_description,
    merch_eyebrow,
    merch_title,
    merch_description,
    footer_text,
    footer_powered_by,
    countdown_enabled,
    countdown_title,
    countdown_subtitle,
    countdown_date,
    countdown_cta_label,
    countdown_cta_url,
    ads_enabled,
        CASE
            WHEN ( SELECT is_admin() AS is_admin) THEN shipping_sender_name
            ELSE NULL::text
        END AS shipping_sender_name,
        CASE
            WHEN ( SELECT is_admin() AS is_admin) THEN shipping_sender_business_name
            ELSE NULL::text
        END AS shipping_sender_business_name,
        CASE
            WHEN ( SELECT is_admin() AS is_admin) THEN shipping_sender_address_line1
            ELSE NULL::text
        END AS shipping_sender_address_line1,
        CASE
            WHEN ( SELECT is_admin() AS is_admin) THEN shipping_sender_address_line2
            ELSE NULL::text
        END AS shipping_sender_address_line2,
        CASE
            WHEN ( SELECT is_admin() AS is_admin) THEN shipping_sender_suburb
            ELSE NULL::text
        END AS shipping_sender_suburb,
        CASE
            WHEN ( SELECT is_admin() AS is_admin) THEN shipping_sender_state
            ELSE NULL::text
        END AS shipping_sender_state,
        CASE
            WHEN ( SELECT is_admin() AS is_admin) THEN shipping_sender_postcode
            ELSE NULL::text
        END AS shipping_sender_postcode,
    created_date,
    updated_date,
        CASE
            WHEN ( SELECT is_admin() AS is_admin) THEN created_by
            ELSE NULL::text
        END AS created_by,
        CASE
            WHEN ( SELECT is_admin() AS is_admin) THEN created_by_id
            ELSE NULL::text
        END AS created_by_id,
    gst_enabled,
    gst_rate_percent,
    gst_mode,
    gst_label,
    card_fee_enabled,
    card_fee_percent,
    card_fee_fixed_aud,
    card_fee_mode,
    card_fee_label,
    free_shipping_threshold_aud,
    shipping_mode,
    shipping_flat_single_aud,
    shipping_flat_multi_aud,
    pickup_enabled,
    pickup_audience,
    pickup_label,
    pickup_instructions,
    travel_agent_email,
    store_show_stock_numbers,
    legal_shipping,
    legal_refunds,
    about_stats
   FROM site_settings;

grant select on public.site_settings_view to anon, authenticated, service_role;
