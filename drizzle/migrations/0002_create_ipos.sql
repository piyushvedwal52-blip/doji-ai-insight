-- IPO Intelligence storage. One row per IPO, keyed by provider symbol + exchange.
CREATE TABLE public.ipos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'ipoalerts',
  provider_id TEXT,
  symbol TEXT NOT NULL,
  slug TEXT,
  exchange TEXT NOT NULL,
  company_name TEXT NOT NULL,
  ipo_type TEXT NOT NULL,
  status TEXT NOT NULL,
  sector TEXT,
  description TEXT,
  logo_url TEXT,
  open_date DATE,
  close_date DATE,
  listing_date DATE,
  price_band TEXT,
  issue_size TEXT,
  amount_raised TEXT,
  fresh_issue TEXT,
  offer_for_sale TEXT,
  total_shares TEXT,
  lot_size INTEGER,
  face_value TEXT,
  revenue TEXT,
  revenue_growth TEXT,
  net_profit TEXT,
  profit_growth TEXT,
  debt TEXT,
  financials_source TEXT,
  use_of_funds JSONB NOT NULL DEFAULT '[]'::jsonb,
  key_risks JSONB NOT NULL DEFAULT '[]'::jsonb,
  official_url TEXT,
  prospectus_url TEXT,
  exchange_info_url TEXT,
  expiry_date DATE,
  deleted_at TIMESTAMPTZ,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ipos_type_check CHECK (ipo_type IN ('Mainboard', 'SME', 'DEBT')),
  CONSTRAINT ipos_status_check CHECK (status IN ('Upcoming', 'Open', 'Closed')),
  CONSTRAINT ipos_symbol_exchange_unique UNIQUE (symbol, exchange)
);

CREATE INDEX ipos_status_idx ON public.ipos (status, open_date);
CREATE INDEX ipos_active_idx ON public.ipos (deleted_at);

GRANT SELECT ON public.ipos TO anon;
GRANT SELECT ON public.ipos TO authenticated;
GRANT ALL ON public.ipos TO service_role;

ALTER TABLE public.ipos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read active IPOs"
  ON public.ipos FOR SELECT
  TO anon, authenticated
  USING (deleted_at IS NULL);

-- Tracks the once-per-day sync so page loads never trigger the provider twice.
CREATE TABLE public.ipo_sync_state (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE,
  last_attempt_date DATE,
  last_success_at TIMESTAMPTZ,
  last_error_at TIMESTAMPTZ,
  CONSTRAINT ipo_sync_state_single_row CHECK (id)
);

GRANT ALL ON public.ipo_sync_state TO service_role;
ALTER TABLE public.ipo_sync_state ENABLE ROW LEVEL SECURITY;

INSERT INTO public.ipo_sync_state (id) VALUES (TRUE);
