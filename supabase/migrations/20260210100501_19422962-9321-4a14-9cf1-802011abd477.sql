-- Add unique constraints on user_id for kiosk_partners and delivery_riders so upsert works
ALTER TABLE public.kiosk_partners ADD CONSTRAINT kiosk_partners_user_id_key UNIQUE (user_id);
ALTER TABLE public.delivery_riders ADD CONSTRAINT delivery_riders_user_id_key UNIQUE (user_id);

-- Add unique constraint on wallets user_id for upsert
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallets_user_id_key') THEN
    ALTER TABLE public.wallets ADD CONSTRAINT wallets_user_id_key UNIQUE (user_id);
  END IF;
END $$;