-- Link salon guest (Smart Link) to Supabase Auth user created on phone OTP verify.

ALTER TABLE customer
  ADD COLUMN IF NOT EXISTS auth_user_id uuid REFERENCES profile(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS customer_auth_user_id_idx ON customer(auth_user_id);

COMMENT ON COLUMN customer.auth_user_id IS 'Supabase Auth user id for guest phone login (one auth user per phone; customer row is per salon org).';