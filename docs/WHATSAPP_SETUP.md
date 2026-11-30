# WhatsApp integration (Meta Cloud API)

LonSa CRM sends **utility** messages (appointment reminders, booking updates) and **marketing** campaigns (promos, lapsed guests) through the [WhatsApp Business Platform](https://developers.facebook.com/docs/whatsapp/cloud-api).

## Step-by-step: First-time Meta setup (India / salon)

Allow **1–3 days** for business verification and **template approval** (sometimes same day).

### Step 1 — Meta Business Manager

1. Open [https://business.facebook.com](https://business.facebook.com).
2. Sign in with a **personal Facebook account** you control (use a business email if possible).
3. **Create account** → enter business name (e.g. your salon brand), your name, business email.
4. Complete the wizard (you can skip ad account for now).
5. Optional but recommended: **Settings → Business info** → start **Business verification** (GST / utility bill helps in India).

You now have a **Business Manager ID** (visible in Business settings → Business info).

### Step 2 — WhatsApp Business Account (WABA)

**Option A — via Developers (typical for Cloud API)**

1. Go to [https://developers.facebook.com](https://developers.facebook.com) → **My Apps**.
2. You will create an app in Step 3; when you add **WhatsApp**, Meta creates or links a **WhatsApp Business Account**.

**Option B — via Business Suite**

1. [https://business.facebook.com](https://business.facebook.com) → **All tools → WhatsApp Accounts** (or **WhatsApp Manager**).
2. **Add** → create WhatsApp Business Account if none exists.

Note the **WhatsApp Business Account ID** (long numeric ID). You will also see it in the app under **WhatsApp → API Setup** as **WhatsApp Business Account ID**.

### Step 3 — Meta developer app + WhatsApp product

1. [https://developers.facebook.com/apps](https://developers.facebook.com/apps) → **Create App**.
2. Use case: **Other** → type: **Business** → name e.g. `LonSa Salon CRM` → connect to your **Business Manager** from Step 1.
3. In the app dashboard → **Add products** → find **WhatsApp** → **Set up**.
4. Open **WhatsApp → API Setup** (left menu). You should see:
   - **Temporary access token** (for quick tests only — do **not** use in production `.env`).
   - **Phone number ID** → copy to `WHATSAPP_PHONE_NUMBER_ID`.
   - **WhatsApp Business Account ID** → copy to `WHATSAPP_BUSINESS_ACCOUNT_ID`.
5. Under **From**, Meta may give a **test number** first. Use it until your real number is verified.

### Step 4 — Add a real phone number (production)

1. **WhatsApp → API Setup** → **Add phone number** (or **WhatsApp Manager → Phone numbers**).
2. Choose **India (+91)**. Use a number that can receive **SMS or voice OTP** (not already on WhatsApp personal app on that same SIM if migrating).
3. Verify via OTP. Display name (business name) is submitted for Meta review.
4. After approval, the same screen shows your number’s **Phone number ID** (use this in `.env`).

**Tip:** Many salons use a **dedicated mobile** for WhatsApp Business API, not the owner’s personal WhatsApp.

### Step 5 — Permanent System User token (required for LonSa backend)

The **temporary token** in API Setup expires in ~24 hours. Use a **System User** token instead.

1. [https://business.facebook.com/settings](https://business.facebook.com/settings) → **Users → System users**.
2. **Add** → name e.g. `lonsa-whatsapp-api` → role **Admin** (or Employee with assets assigned in next step).
3. Click the system user → **Add assets**:
   - **Apps** → select your Meta app from Step 3 → **Full control**.
   - **WhatsApp accounts** → select your WABA → **Full control**.
4. **Generate new token**:
   - Select your **Meta app**.
   - Scopes (permissions) — enable at least:
     - `whatsapp_business_messaging`
     - `whatsapp_business_management`
   - **Generate token** → copy immediately (shown once).
5. Paste into `.env` as `WHATSAPP_CLOUD_TOKEN=...`
6. Set `WHATSAPP_DRY_RUN=false` when ready to send live.

**Security:** Never commit this token to git or paste it in chat. Rotate if leaked.

### Step 6 — Assign the app to your business (if token errors)

If sends fail with permission errors:

1. **Business settings → Accounts → Apps** → ensure your developer app is owned by the business.
2. System user must have **both** the App and WABA assigned (Step 5.3).

### Step 7 — Quick test before LonSa

In **WhatsApp → API Setup**, use Meta’s **Send test message** to your own phone (must be a **test recipient** added in the app while in development mode, or use production mode with verified business).

Then use **Marketing → WhatsApp → Send test** in LonSa with the same number.

---

## What you need before going live (checklist)

- [ ] Meta Business Manager
- [ ] WABA + verified display name
- [ ] Phone number on Cloud API + **Phone number ID**
- [ ] Meta app with **WhatsApp** product
- [ ] **System User** permanent token with `whatsapp_business_messaging` + `whatsapp_business_management`
- [ ] Approved **message templates** (next section)
- [ ] Webhook URL (production API host)
- [ ] Supabase migration `022_whatsapp_messaging.sql`

### 3. Message templates (required)

WhatsApp only allows outbound messages via **pre-approved templates** (except the 24-hour customer-care window).

Create templates in **Meta Business Suite → WhatsApp Manager → Message templates**:

| CRM use | Suggested template name (env override) | Category   | Example body variables |
|--------|------------------------------------------|------------|-------------------------|
| Booking confirmed (auto on book) | `appointment_confirmed` | **Utility** | `{{1}}` name, `{{2}}` service, `{{3}}` date/time, `{{4}}` salon, `{{5}}` Smart Link (`https://www.lonsa.in/s/your-salon`) |
| Appointment reminders (~1h or day-before) | `appointment_reminder` | **Utility** | Same five variables as confirmed |
| General / booking info | `salon_utility` | **Utility** | `{{1}}` name, `{{2}}` salon, `{{3}}` message |
| Offers / win-back | `salon_marketing` (+ optional `salon_marketing_winback`, `salon_marketing_festive`) | **Marketing** | **IMAGE header** 800×418 + body: `{{1}}` name, `{{2}}` offer (mention Smart Link login & book) |

Template names and variable counts must **match** what you configure in `.env` and what the CRM sends.

**Marketing** templates require customer **opt-in** (e.g. they booked with you, ticked “receive offers”, or messaged you first). Keep records for compliance.

### 4. Webhook (delivery status)

In the Meta app → WhatsApp → Configuration:

- **Callback URL:** `https://YOUR-API-HOST/api/v1/public/whatsapp/webhook`
- **Verify token:** same string as `WHATSAPP_WEBHOOK_VERIFY_TOKEN` in `.env`
- Subscribe to **messages** field (status updates)

Local dev: use [ngrok](https://ngrok.com) or Cloudflare Tunnel so Meta can reach your machine.

### 5. Environment variables

Add to root `.env` (never commit real values):

```env
WHATSAPP_CLOUD_TOKEN=your-permanent-system-user-token
WHATSAPP_PHONE_NUMBER_ID=123456789012345
WHATSAPP_BUSINESS_ACCOUNT_ID=123456789012345
WHATSAPP_WEBHOOK_VERIFY_TOKEN=random-string-you-choose
WHATSAPP_API_VERSION=v21.0
WHATSAPP_DEFAULT_LANGUAGE=en

# Template names (must match Meta exactly)
WHATSAPP_TEMPLATE_APPOINTMENT_CONFIRMED=appointment_confirmed
WHATSAPP_TEMPLATE_APPOINTMENT_REMINDER=appointment_reminder
WHATSAPP_TEMPLATE_UTILITY=salon_utility
WHATSAPP_TEMPLATE_MARKETING=salon_marketing

# Set false when token + phone ID are real. true = log only, no Meta calls.
WHATSAPP_DRY_RUN=true
```

### 6. Database

Run `supabase/migrations/022_whatsapp_messaging.sql` in Supabase SQL Editor.

## How to use in the CRM

1. **Marketing** page → **WhatsApp** section shows connection status (dry run vs live).
2. **Send test** — one number to verify templates.
3. **Appointment reminders** — sends utility template to customers with phones for **tomorrow** (IST) appointments (`CONFIRMED` / `PENDING`).
4. **Broadcast**
   - **All customers** or **Lapsed (60+ days)** from your CRM database.
   - **Excel upload** — columns: `phone`, `name`, optional `offer`.
5. Campaign rows and per-message **logs** are stored in Supabase (`campaign`, `whatsapp_message_log`).

## Excel format (marketing upload)

| phone      | name   | offer              |
|-----------|--------|--------------------|
| 9876543210 | Priya | 20% off facial     |
| 9123456789 | Raj   | Free consultation  |

Phones can be 10-digit Indian numbers; the API normalizes to `91…`.

## Costs & limits

- Meta bills per conversation (utility vs marketing pricing varies by country).
- Start in **sandbox / test numbers** before production.
- Respect **DND**, opt-out (“STOP”), and India's **TRAI** rules for promotional SMS/WhatsApp.

## Dry run mode

If `WHATSAPP_CLOUD_TOKEN` or `WHATSAPP_PHONE_NUMBER_ID` is missing, or `WHATSAPP_DRY_RUN=true`, the CRM **records** sends in the database but does **not** call Meta. Use this while testing before go-live.

## WhatsApp Business Inbox (Grow → WhatsApp Inbox)

The inbox is **live-only**: threads and messages come from Supabase (migration **023**) and Meta webhooks. Salons connect via **Meta API Setup** — there is no demo/sample chat mode in the product.

### Database (migration 023)

Run `supabase/migrations/023_whatsapp_inbox.sql` so threads and messages persist per `organization_id` and WhatsApp `wa_id`.

### Webhook fields for inbound chat

In Meta **App → WhatsApp → Configuration → Webhook**, subscribe at minimum to:

- `messages` — inbound text and delivery/read receipts update inbox rows
- (optional) `message_template_status_update` — template approval for Marketing

Callback URL: `https://<your-api-host>/api/v1/public/whatsapp/webhook` (same verify token as campaigns).

### Multi-tenant routing

Each salon saves **Phone Number ID**, **WABA ID**, and **Webhook verify token** under **Grow → WhatsApp Inbox → Meta API Setup** (stored on `organization.settings.whatsapp`). Inbound webhooks route to that org by `phone_number_id`. With a single tenant, the server falls back to the only org.

**Cloud API access token** is never typed in the browser — set `WHATSAPP_CLOUD_TOKEN` on the LonSa API host (`.env`) for the account that sends on behalf of that salon, or use dry run while testing.

### API (authenticated, `marketing:read` / `marketing:write`)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/whatsapp/inbox` | Thread list + messages snapshot |
| GET | `/whatsapp/inbox/summary` | Unread total for sidebar badge |
| POST | `/whatsapp/inbox/reply` | Reply in an open thread |
| POST | `/whatsapp/inbox/new` | Start or continue a thread by phone |
| PATCH | `/whatsapp/inbox/thread` | Resolve/reopen, unread count |

The React inbox does **not** embed Meta widgets; it only talks to these endpoints and your Meta Cloud API account.