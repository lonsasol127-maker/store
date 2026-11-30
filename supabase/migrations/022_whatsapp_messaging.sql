-- WhatsApp Cloud API: outbound log + campaign metadata.

DO $$ BEGIN
  CREATE TYPE whatsapp_message_category AS ENUM ('UTILITY', 'MARKETING', 'AUTHENTICATION');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE whatsapp_delivery_status AS ENUM ('QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS whatsapp_message_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
  campaign_id uuid REFERENCES campaign(id) ON DELETE SET NULL,
  appointment_id uuid REFERENCES appointment(id) ON DELETE SET NULL,
  recipient_e164 text NOT NULL,
  recipient_name text,
  template_name text NOT NULL,
  category whatsapp_message_category NOT NULL DEFAULT 'UTILITY',
  status whatsapp_delivery_status NOT NULL DEFAULT 'QUEUED',
  provider_message_id text,
  error_message text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS whatsapp_message_log_org_idx ON whatsapp_message_log(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS whatsapp_message_log_provider_idx ON whatsapp_message_log(provider_message_id);

ALTER TABLE campaign
  ADD COLUMN IF NOT EXISTS template_name text,
  ADD COLUMN IF NOT EXISTS message_category whatsapp_message_category,
  ADD COLUMN IF NOT EXISTS meta jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON TABLE whatsapp_message_log IS
  'Audit trail for Meta WhatsApp Cloud API template sends (utility + marketing).';