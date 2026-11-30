-- Track WhatsApp booking confirmation + reminders per appointment (utility templates).

ALTER TABLE appointment
  ADD COLUMN IF NOT EXISTS wa_confirmation_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS wa_reminder_1h_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS wa_reminder_day_sent_at timestamptz;

COMMENT ON COLUMN appointment.wa_confirmation_sent_at IS 'Booking confirmed utility message sent';
COMMENT ON COLUMN appointment.wa_reminder_1h_sent_at IS 'Reminder sent ~1 hour before starts_at';
COMMENT ON COLUMN appointment.wa_reminder_day_sent_at IS 'Reminder sent on prior calendar day (IST)';