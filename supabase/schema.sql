-- AintFlix Supabase Database Schema (PostgreSQL + RLS)
-- Run this in your Supabase SQL Editor to enable cloud sync across devices.

create extension if not exists "pgcrypto";

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text unique not null,
  age int not null check (age >= 5 and age <= 120),
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;
create policy "Users can view own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users can insert own profile" on public.profiles for insert with check (auth.uid() = id);

-- 2. User Settings & Customizations
create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'crimson',
  personality text not null default 'cinematic',
  dolby_atmos_enabled boolean not null default true,
  kids_mode boolean not null default false,
  autoplay_previews boolean not null default true,
  reduce_motion boolean not null default false,
  preferred_audio text not null default 'English',
  preferred_subtitles text not null default 'English',
  updated_at timestamptz default now()
);

alter table public.user_settings enable row level security;
create policy "Users manage own settings" on public.user_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3. Watch History
create table if not exists public.watch_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_id text not null,
  progress int not null default 0 check (progress >= 0 and progress <= 100),
  episode_number int,
  last_watched_at timestamptz default now(),
  unique (user_id, media_id)
);

alter table public.watch_history enable row level security;
create policy "Users manage own watch history" on public.watch_history
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. Watchlist
create table if not exists public.watchlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_id text not null,
  added_at timestamptz default now(),
  unique (user_id, media_id)
);

alter table public.watchlist enable row level security;
create policy "Users manage own watchlist" on public.watchlist
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 5. Login Attempt Rate Limiting
create table if not exists public.login_attempts (
  email text primary key,
  attempts int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz default now()
);
