# Lonsa WhatsApp Tech Provider & Meta Embedded Signup Guide

Lonsa operates as an **Independent Meta Tech Provider**: each salon connects its own **WhatsApp Business Account (WABA)** and phone number directly via Meta's official **Embedded Signup** OAuth popup (`FB.login` + `WA_EMBEDDED_SIGNUP`). Lonsa never collects Facebook passwords, keeps per-salon credentials encrypted in Supabase (`AES-256-GCM`), and bills stay directly on the salon's own Meta WABA.

---

## 1. Architecture Overview

1. **Frontend (`metaEmbeddedSignup.ts` + `WhatsAppMetaSetupModal.tsx`)**
   - Loads `https://connect.facebook.net/en_US/sdk.js` (`window.FB.init`) with public `META_APP_ID`.
   - Registers a `message` listener for `WA_EMBEDDED_SIGNUP` events (`FINISH`, `FINISH_ONLY_WABA`, `FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING`, `CANCEL`, `ERROR`) from `https://www.facebook.com`.
   - Calls `FB.login` with `config_id = META_EMBEDDED_SIGNUP_CONFIG_ID`, `response_type: 'code'`, `override_default_response_type: true`, and `extras: { setup: {}, sessionInfoVersion: '3' }`.
   - Sends `{ code, wabaId, phoneNumberId, businessId, event, pin }` to `POST /api/v1/whatsapp/embedded-signup/complete`.

2. **Backend (`whatsappService.completeEmbeddedSignup` + `whatsappCloudClient.js`)**
   - Exchanges `code` at `GET https://graph.facebook.com/{apiVersion}/oauth/access_token`.
   - Resolves `wabaId` (from `postMessage` or `/debug_token` fallback) and `phoneNumberId` + `display_phone_number` + `verified_name` + `quality_rating` (via `/{wabaId}/phone_numbers` or `/{phoneNumberId}`).
   - Encrypts the Business Integration access token with `encryptSecret` (`AES-256-GCM`) and saves per-tenant under `organization.settings.whatsapp`.
   - Optionally assigns `META_SYSTEM_USER_ID` (`POST /{wabaId}/assigned_users`) and registers new Cloud API phone numbers (`POST /{phoneNumberId}/register`) when a 6-digit PIN is provided.
   - Subscribes Lonsa's webhook to the salon WABA (`POST /{wabaId}/subscribed_apps`).
   - Multi-tenant inbound webhook (`GET/POST /api/v1/public/whatsapp/webhook`) routes incoming replies and delivery statuses by `metadata.phone_number_id` to the matching salon organization.

---

## 2. Meta Developer Dashboard Setup (Once for Lonsa)

1. **Meta Business Portfolio**: Verify Lonsa business (`https://lonsa.in`) and enable 2FA.
2. **Meta Developer App** (`Business` app type):
   - Add Website: `https://lonsa.in`
   - Add Privacy Policy URL: `https://lonsa.in/privacy-policy`
3. **WhatsApp Product**:
   - Complete **Become a Tech Provider** -> **Independent Tech Provider** onboarding.
   - Configure Webhook once in **WhatsApp -> Configuration**:
     - Callback URL: `https://lonsa.in/api/v1/public/whatsapp/webhook` (or your API host)
     - Verify Token: exact value of `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
     - Subscribe fields: `messages`
4. **App Review (Permissions & Features)**:
   - Request **Advanced Access** for:
     - `whatsapp_business_management`
     - `whatsapp_business_messaging`
   - Complete **Access Verification** under App Settings -> Basic.
5. **Facebook Login for Business -> Configurations**:
   - Create Configuration -> **WhatsApp Embedded Signup** -> **WhatsApp Cloud API**
   - Permissions: `whatsapp_business_management`, `whatsapp_business_messaging`
   - Allowed OAuth domains / Valid OAuth Redirect URIs: `https://lonsa.in`, `https://www.lonsa.in`
   - Copy the **Configuration ID** (`META_EMBEDDED_SIGNUP_CONFIG_ID`).

---

## 3. Server Environment Variables

Set these in your backend hosting environment (never commit secrets or expose `META_APP_SECRET` to frontend):

- `META_APP_ID` — Lonsa Meta App ID
- `META_APP_SECRET` — Lonsa Meta App Secret (used server-side for OAuth `code` exchange)
- `META_EMBEDDED_SIGNUP_CONFIG_ID` — Facebook Login for Business Configuration ID
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN` — Shared webhook verification secret configured in Meta
- `WHATSAPP_CREDENTIALS_SECRET` — 32-byte/passphrase key used by `secretBox.js` for AES-256-GCM encryption
- `META_SYSTEM_USER_ID` *(optional)* — Tech Provider Business System User ID to assign to onboarded WABAs
- `META_DEFAULT_2FA_PIN` *(optional)* — Fallback 6-digit PIN if registering fresh Cloud API numbers automatically
- `WHATSAPP_API_VERSION` *(optional, defaults to `v21.0`)*

---

## 4. App Review / Live Demo Script (9 Steps)

1. Open the Lonsa salon dashboard and log in as a salon owner/manager.
2. Go to **Marketing** (or **WhatsApp Inbox**).
3. Click **Connect WhatsApp**.
4. Click **Continue with Facebook** to launch the official **Meta Embedded Signup** popup.
5. Select/connect the test **WhatsApp Business Account** and verify the phone number.
6. Confirm Lonsa automatically displays the connected **Display Phone Number**, **WABA ID**, **Phone Number ID**, and **Webhook Subscribed** badge.
7. Click **Templates** -> view approved `appointment_reminder` template (or click **Create all 3 salon templates** to submit `appointment_confirmed`, `appointment_reminder`, `salon_marketing`).
8. Use **Appointment reminders** -> click **Send 1h reminders** or **Remind today's** (or send a quick test via the template test form).
9. Show the delivered reminder on the test customer's WhatsApp and any customer reply appearing inside **WhatsApp Inbox**.
