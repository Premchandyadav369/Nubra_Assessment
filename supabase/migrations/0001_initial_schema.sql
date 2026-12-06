-- NUBRA TRADE DESK — Initial PostgreSQL Schema & Row-Level Security
-- Simulated paper-trading platform with strict user-level data isolation

create extension if not exists "pgcrypto";

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  is_demo boolean not null default false,
  available_funds numeric(18, 2) not null default 100000.00 check (available_funds >= 0),
  opening_funds numeric(18, 2) not null default 100000.00,
  blocked_margin numeric(18, 2) not null default 0.00 check (blocked_margin >= 0),
  realized_pnl numeric(18, 2) not null default 0.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. user_preferences
create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  experience_mode text not null default 'BEGINNER' check (experience_mode in ('BEGINNER', 'PRO')),
  color_scheme text not null default 'system' check (color_scheme in ('system', 'dark', 'light')),
  demo_scenario text not null default 'NORMAL',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. instruments (read-only market catalog)
create table if not exists public.instruments (
  id uuid primary key default gen_random_uuid(),
  symbol text not null unique,
  name text not null,
  exchange text not null check (exchange in ('NSE', 'BSE')),
  isin text not null,
  sector text not null,
  category text not null,
  lot_size integer not null default 1 check (lot_size > 0),
  tick_size numeric(10, 4) not null default 0.0500,
  upper_circuit numeric(18, 2) not null,
  lower_circuit numeric(18, 2) not null,
  is_index boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. market_snapshots
create table if not exists public.market_snapshots (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments(id) on delete cascade,
  price numeric(18, 2) not null,
  prev_close numeric(18, 2) not null,
  open_price numeric(18, 2) not null,
  high_price numeric(18, 2) not null,
  low_price numeric(18, 2) not null,
  vwap numeric(18, 2) not null,
  volume bigint not null default 0,
  is_simulated boolean not null default true,
  captured_at timestamptz not null default now()
);

-- 5. historical_prices
create table if not exists public.historical_prices (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments(id) on delete cascade,
  trade_date date not null,
  open_price numeric(18, 2) not null,
  high_price numeric(18, 2) not null,
  low_price numeric(18, 2) not null,
  close_price numeric(18, 2) not null,
  volume bigint not null default 0,
  created_at timestamptz not null default now(),
  unique (instrument_id, trade_date)
);

-- 6. watchlists
create table if not exists public.watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. watchlist_items
create table if not exists public.watchlist_items (
  id uuid primary key default gen_random_uuid(),
  watchlist_id uuid not null references public.watchlists(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  symbol text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (watchlist_id, symbol)
);

-- 8. orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  idempotency_key text not null,
  symbol text not null,
  exchange text not null default 'NSE',
  side text not null check (side in ('BUY', 'SELL')),
  product text not null check (product in ('DELIVERY', 'INTRADAY')),
  order_type text not null check (order_type in ('MARKET', 'LIMIT', 'SL_LIMIT', 'SL_MARKET')),
  quantity integer not null check (quantity > 0),
  filled_quantity integer not null default 0 check (filled_quantity >= 0 and filled_quantity <= quantity),
  remaining_quantity integer not null check (remaining_quantity >= 0),
  limit_price numeric(18, 2),
  trigger_price numeric(18, 2),
  average_price numeric(18, 2),
  status text not null check (status in ('DRAFT', 'VALIDATED', 'SUBMITTED', 'OPEN', 'PARTIALLY_FILLED', 'EXECUTED', 'REJECTED', 'CANCELLED', 'EXPIRED')),
  estimated_charges jsonb not null,
  actual_charges jsonb,
  rejection_code text,
  rejection_reason text,
  is_demo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

-- 9. order_events
create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  from_status text,
  to_status text not null,
  reason text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 10. order_executions
create table if not exists public.order_executions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  execution_price numeric(18, 2) not null check (execution_price > 0),
  charges jsonb not null,
  executed_at timestamptz not null default now()
);

-- 11. positions
create table if not exists public.positions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  symbol text not null,
  product text not null check (product in ('DELIVERY', 'INTRADAY')),
  side text not null check (side in ('LONG', 'SHORT')),
  quantity integer not null check (quantity >= 0),
  average_price numeric(18, 2) not null check (average_price >= 0),
  realized_pnl numeric(18, 2) not null default 0.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, symbol, product)
);

-- 12. holdings
create table if not exists public.holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  symbol text not null,
  quantity integer not null check (quantity >= 0),
  average_price numeric(18, 2) not null check (average_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, symbol)
);

-- 13. portfolio_snapshots
create table if not exists public.portfolio_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  total_value numeric(18, 2) not null,
  available_funds numeric(18, 2) not null,
  invested_value numeric(18, 2) not null,
  unrealized_pnl numeric(18, 2) not null,
  realized_pnl numeric(18, 2) not null,
  captured_at timestamptz not null default now()
);

-- 14. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  message text not null,
  order_id uuid references public.orders(id) on delete set null,
  symbol text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 15. user_activity
create table if not exists public.user_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null,
  summary text not null,
  detail text,
  created_at timestamptz not null default now()
);

-- 16. analytics_events
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null,
  symbol text,
  order_id uuid references public.orders(id) on delete set null,
  duration_ms integer,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 17. ai_conversations
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'Nubra Intelligence Session',
  mode text not null default 'BEGINNER',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 18. ai_messages
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  source text not null default 'deterministic',
  latency_ms integer not null default 0,
  created_at timestamptz not null default now()
);

-- 19. audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  outcome text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_orders_user_created on public.orders(user_id, created_at desc);
create index if not exists idx_order_events_order on public.order_events(order_id, created_at asc);
create index if not exists idx_order_exec_order on public.order_executions(order_id, executed_at asc);
create index if not exists idx_notifications_user_read on public.notifications(user_id, is_read, created_at desc);
create index if not exists idx_analytics_user_type on public.analytics_events(user_id, event_type, created_at desc);
create index if not exists idx_hist_prices_inst_date on public.historical_prices(instrument_id, trade_date desc);

-- Enable Row Level Security on all user tables
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.watchlists enable row level security;
alter table public.watchlist_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_events enable row level security;
alter table public.order_executions enable row level security;
alter table public.positions enable row level security;
alter table public.holdings enable row level security;
alter table public.portfolio_snapshots enable row level security;
alter table public.notifications enable row level security;
alter table public.user_activity enable row level security;
alter table public.analytics_events enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.audit_logs enable row level security;
alter table public.instruments enable row level security;
alter table public.market_snapshots enable row level security;
alter table public.historical_prices enable row level security;

-- Public read policies for simulated market catalog
create policy "Market catalog readable" on public.instruments for select using (true);
create policy "Market snapshots readable" on public.market_snapshots for select using (true);
create policy "Historical prices readable" on public.historical_prices for select using (true);

-- Strict per-user isolation policies
create policy "Own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "Own preferences" on public.user_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own watchlists" on public.watchlists for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own watchlist items" on public.watchlist_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own orders" on public.orders for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own order events" on public.order_events for select using (auth.uid() = user_id);
create policy "Own order executions" on public.order_executions for select using (auth.uid() = user_id);
create policy "Own positions" on public.positions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own holdings" on public.holdings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own portfolio snapshots" on public.portfolio_snapshots for select using (auth.uid() = user_id);
create policy "Own notifications" on public.notifications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own activity" on public.user_activity for select using (auth.uid() = user_id);
create policy "Own analytics" on public.analytics_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own conversations" on public.ai_conversations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own messages" on public.ai_messages for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own audit logs read" on public.audit_logs for select using (auth.uid() = user_id);
