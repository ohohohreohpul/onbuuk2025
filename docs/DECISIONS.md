
## 2026-09-30 — Agent layer launch decisions (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| key_model | **platform_keys** | 0.58 | platform_keys 72%, platform_keys_plus_advanced_merchant_keys 27%, merchant_keys 1% |
| merchant_ui | **one_switch_two_choices** | 1.00 | one_switch_two_choices 100%, keep_detailed 0%, guided_wizard 0% |
| default_consent | **auto** | 0.81 | auto 91%, manual 9% |
| merchant_notification | **email_only** | 0.45 | email_only 59%, email_plus_dashboard_badge 38%, sms_or_whatsapp 3%, none_yet 0% |
| first_distribution_channel | **mcp_server** | 1.00 | mcp_server 100%, chatgpt_app_directory 0%, llms_txt_only 0%, google_reserve_partner 0% |
| e2e_test_key | **internal_test_key** | 1.00 | internal_test_key 100%, merchant_generated_key 0% |
| frontend_release | **after_simplification** | 0.89 | after_simplification 92%, now 6%, later 2% |

## 2026-09-30 — Key model after platform-key block, and frontend release (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| key_model_now | **platform_keys_with_guardrails** | 0.49 | platform_keys_with_guardrails 66%, keep_business_keys 34%, keyless_booking_with_customer_verification 0% |
| frontend_release | **now** (low confidence → fallback; Jev said after_key_model) | 0.32 | after_key_model 66%, now 34% |

## 2026-09-30 — Agent authentication model (with research) (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| agent_auth_model | **customer_oauth_mixed_mode** | 0.69 | customer_oauth_mixed_mode 80%, platform_keys_with_guardrails 20%, keep_business_keys 0% |
| keep_business_keys_as_advanced | **keep** | 0.99 | keep 99%, remove 1% |

## 2026-09-30 — Agent books on the customer's behalf — no customer sign-in (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| booking_access_model | **open_like_web_form_with_verified_tier** | 0.76 | open_like_web_form_with_verified_tier 82%, verified_agents_only 16%, keep_per_business_keys 2%, customer_email_confirmation_required 0% |
| cancel_protection | **booking_id_plus_email** | 0.89 | booking_id_plus_email 93%, secret_manage_token 6%, email_link_only 1% |

## 2026-09-30 — AI booking form — what to build first (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| first_part | **get_found** | 0.46 | get_found 60%, keyless_access 21%, one_step_booking 15%, free_times_page 4% |
| ship_as | **together_as_one_release** | 0.66 | together_as_one_release 83%, one_by_one 17% |

## 2026-09-30 — Ship AI booking form now or after Web Bot Auth verification (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| release_timing | **release_now_verify_next** | 0.99 | release_now_verify_next 100%, wait_for_verification 0% |

## 2026-09-30 — Next step after AI booking form launch (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| next_step | **announcement** | 1.00 | announcement 100%, web_bot_auth 0% |

## 2026-09-30 — Booking source analytics before announcement (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| timing | **build_before_announcement** | 1.00 | build_before_announcement 100%, announce_first 0% |
| dashboard_placement | **main_dashboard_card** | 0.85 | main_dashboard_card 90%, both 10%, ai_booking_page_only 0% |

## 2026-09-30 — Priorities after website-booking outage fix (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| first | **send_outage_message** | 0.97 | send_outage_message 98%, send_announcement 1%, fix_customer_profiles 1%, fix_gift_card_status 0% |
| combine_messages | **one_message** | 0.43 | one_message 72%, two_messages 28% |

## 2026-09-30 — Marketing positioning for Zenno AI booking (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| category | **ai_bookable_salon** (low confidence → fallback; Jev said ai_bookable_salon) | 0.19 | ai_bookable_salon 46%, ai_booking_software 44%, booking_layer_for_ai_search 10% |
| lead_promise | **your_customers_no_commission** | 0.81 | your_customers_no_commission 87%, get_booked_not_just_found 13%, early_in_hamburg 0% |
| lead_differentiator_vs_marketplaces | **own_page_no_middleman** | 0.76 | own_page_no_middleman 84%, no_commission 13%, works_with_every_ai 3% |
| primary_segment | **existing_zenno_salons** | 0.87 | existing_zenno_salons 91%, treatwell_salons_hamburg 9%, salons_without_online_booking 0% |

## 2026-10-06 — SATUUU99 Christmas voucher packages (07.10.–23.12.2026) (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| package_700_model | **eleven_value_vouchers_70** | 0.86 | eleven_value_vouchers_70 93%, new_multi_service_pass 7% |
| payment_flow | **order_online_pay_in_store** (low confidence → fallback; Jev said order_online_pay_in_store) | 0.25 | order_online_pay_in_store 63%, wait_for_stripe 37% |
| new_treatments_visibility | **bookable_with_flyer_prices** (low confidence → fallback; Jev said hidden_until_owner_reviews) | 0.14 | hidden_until_owner_reviews 57%, bookable_with_flyer_prices 43% |

## 2026-10-12 — Next round after the 2026-10-12 fixes: order and policies (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| first_item | **security_tidy** | 0.52 | security_tidy 58%, gift_promo_satuuu99 25%, reschedule_email 7%, gift_card_restore 7%, easyweek_import 3%, couple_calendar 0%, invoices 0%, thai_language 0% |
| gift_card_cancel_policy | **never_restore** | 0.92 | never_restore 95%, restore_before_window 5%, always_restore 0% |
| couple_display | **both_columns_linked** | 1.00 | both_columns_linked 100%, first_column_badge 0% |
| easyweek_approach | **generic_csv_mapping** | 1.00 | generic_csv_mapping 100%, wait_for_file 0%, manual_service 0% |
| invoice_scope | **invoice_pdf_first** | 0.98 | invoice_pdf_first 99%, later 1%, zugferd_now 0% |

## 2026-10-14 — Admin panel in German, English and Thai (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| storage | **per_user_db** | 0.91 | per_user_db 94%, per_browser 3%, per_shop 3% |
| rollout | **daily_first** | 1.00 | daily_first 100%, all_at_once 0% |
| approach | **reuse_inhouse** | 0.98 | reuse_inhouse 99%, i18next 1% |

## 2026-10-16 — One Zenno suite: merge the AI receptionist into Zenno Booking + calendar-first admin (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| architecture | **port_into_booking** | 1.00 | port_into_booking 100%, engine_service 0%, sso_link_two_apps 0% |
| first_build | **calendar_workspace_first** | 1.00 | calendar_workspace_first 100%, merge_first 0%, both_in_parallel 0% |
| whatsapp | **official_cloud_api_first** | 0.35 | official_cloud_api_first 57%, keep_qr_gateway 41%, both_at_launch 2% |
| credits | **prepaid_credits** | 0.97 | prepaid_credits 98%, plan_tier 2%, free_for_now 0% |

## 2026-10-16 — AI receptionist v1: WhatsApp (incl. outreach), email replies, website chat (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| whatsapp_route | **both_adapters** | 0.46 | both_adapters 64%, qr_only 32%, cloud_api_only 4% |
| email_inbound | **imap_poll** | 0.98 | imap_poll 99%, forward_webhook 1% |
| autonomy | **auto_with_gate** | 0.97 | auto_with_gate 98%, drafts_only 1%, fully_auto 1% |
| build_order | **web_email_whatsapp** | 0.98 | web_email_whatsapp 99%, whatsapp_first 1%, all_parallel 0% |
| outreach_consent | **explicit_consent_record** | 0.90 | explicit_consent_record 95%, trust_import 5% |

## 2026-10-20 — One account, multiple stores (jev-1.13.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| scope_v1 | **switcher_only** | 1.00 | switcher_only 100%, switcher_plus_shared_vouchers 0%, full_chain 0% |
| selection_mechanism | **header** | 1.00 | header 100%, db_active_store 0%, jwt_claim 0% |
| billing | **per_store_plan** | 0.55 | per_store_plan 70%, custom_only 29%, group_plan 1% |
| group_overview | **later** | 0.78 | later 89%, simple_cards 11% |

## 2026-11-05 — Zenno Sites: website builder + local ranking + agency white label (jev-1.14.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| builder | **puck** | 0.92 | puck 95%, own_template_sections 5%, grapesjs 0% |
| staging | **separate_supabase_project** | 1.00 | separate_supabase_project 100%, supabase_branching 0%, feature_flag_only 0% |
| first_slice | **site_core** | 0.96 | site_core 97%, agency_first 3%, ranking_dashboard_first 0% |
| agency_tiers | **10_30_100** | 0.70 | 10_30_100 80%, 5_25_unlimited 16%, per_seat_only 4% |
| plan_packaging | **included_in_zenno_plan** | 0.91 | included_in_zenno_plan 94%, new_higher_plan 4%, paid_addon 2% |

## 2026-11-11 — 7-day free trial so ad sign-ups become paying shops (jev-1.14.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| trial_model | **card_upfront_stripe_trial** | 0.97 | card_upfront_stripe_trial 98%, no_card_then_lock 2%, no_card_then_free 0% |
| free_plan_for_new_signups | **no_free_for_new** | 0.64 | no_free_for_new 82%, keep_free_option 18% |
| trial_plan | **zenno_49** | 0.76 | zenno_49 88%, owner_picks 12% |
| existing_free_shops | **grandfather** | 0.68 | grandfather 84%, move_to_trial_prompt 16% |

## 2026-11-13 — Agency plan (white-label reseller) + local SEO suite on Zenno Social (jev-1.14.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| reseller_billing | **wholesale_tier_plus_connect** | 0.92 | wholesale_tier_plus_connect 95%, hybrid 4%, application_fee 1% |
| payment_rails_v1 | **stripe_connect_only** | 0.86 | stripe_connect_only 91%, stripe_and_paypal 5%, manual_first 4% |
| ai_credit_resale | **agency_pool** | 0.80 | agency_pool 87%, metered_to_agency 8%, no_resale 5% |
| local_seo_v1_scope | **gbp_core** | 0.97 | gbp_core 98%, gbp_plus_rank 1%, sync_only 1% |
| white_label_v1 | **co_branded** | 0.48 | co_branded 65%, own_domain_full 25%, zenno_subdomain_branding 10% |
| build_order | **seo_then_multistore_then_agency** | 1.00 | seo_then_multistore_then_agency 100%, multistore_then_agency_then_seo 0%, agency_first 0% |

## 2026-11-19 — Customer blacklist + tidy-up duplicates (Planity-style) (jev-1.14.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| block_effect | **refuse_online** | 0.86 | refuse_online 91%, warn_only 5%, require_approval 4% |
| block_match | **email_or_phone** (low confidence → fallback; Jev said email_only) | 0.28 | email_only 64%, email_or_phone 36% |
| merge_model | **aliases_no_rewrite** | 1.00 | aliases_no_rewrite 100%, rewrite_bookings 0%, link_only 0% |
| duplicate_rules | **three_signals_ranked** | 0.94 | three_signals_ranked 97%, strong_only 3% |
| ui_place | **customers_tab_with_popup** | 0.98 | customers_tab_with_popup 99%, separate_settings_tool 1%, auto_merge 0% |

## 2026-11-19 — Reseller program: make Zenno sellable by entrepreneurs (DMChamp-style) (jev-1.14.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| build_order_now | **agency_first** | 0.98 | agency_first 99%, seo_first 1%, parallel 0% |
| agency_pricing | **dmchamp_style** | 0.88 | dmchamp_style 92%, tiers_10_30_100 4%, per_shop_only 4% |
| client_billing_v1 | **managed_first_then_connect** | 0.92 | managed_first_then_connect 95%, connect_from_start 4%, both_in_v1 1% |
| affiliate_program | **yes_after_agency** | 0.83 | yes_after_agency 89%, no 9%, yes_now 2% |
| sales_demo_tool | **shop_from_website** | 0.96 | shop_from_website 97%, blank_sub_account 3%, template_snapshots 0% |
| white_label_depth_v1 | **full_surface** | 0.73 | full_surface 82%, domain_first 14%, brand_only 4% |

## 2026-12-07 — RERD agency free trial (jev-1.14.0)

| Decision | Outcome | Confidence | Distribution |
|---|---|---|---|
| trial_length | **days_30** (low confidence → fallback; Jev said until_billing) | 0.23 | until_billing 42%, days_14 37%, days_30 19%, days_60 2% |
| satuuu_during_trial | **demo_only** | 0.72 | demo_only 81%, attach_keep_own_plan 18%, move_fully 1% |
| trial_end | **keep_working** | 0.61 | keep_working 74%, lock_portal 19%, pause_shops 7% |
