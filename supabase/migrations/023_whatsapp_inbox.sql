-- Two-way WhatsApp inbox (threads + messages per salon org).

CREATE TABLE IF NOT EXISTS whatsapp_inbox_thread (
  org_id uuid NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
  wa_id text NOT NULL,
  contact_name text NOT NULL DEFAULT '',
  phone_display text NOT NULL DEFAULT '',
  customer_id uuid REFERENCES customer(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES branch(id) ON DELETE SET NULL,
  tier text,
  favourite_service text,
  status text NOT NULL DEFAULT 'open',
  unread_count int NOT NULL DEFAULT 0,
  last_message text,
  last_message_at timestamptz,
  last_inbound_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, wa_id)
);

CREATE INDEX IF NOT EXISTS whatsapp_inbox_thread_org_updated_idx
  ON whatsapp_inbox_thread (org_id, last_message_at DESC NULLS LAST);

CREATE TABLE IF NOT EXISTS whatsapp_inbox_message (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL,
  wa_id text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  msg_type text NOT NULL DEFAULT 'text',
  body text NOT NULL,
  delivery_status text,
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (org_id, wa_id) REFERENCES whatsapp_inbox_thread(org_id, wa_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS whatsapp_inbox_message_thread_idx
  ON whatsapp_inbox_message (org_id, wa_id, created_at);