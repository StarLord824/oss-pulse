-- Enable pgvector
create extension if not exists vector;

-- Categories
create table categories (
  id text primary key,
  parent_id text references categories(id),
  label text not null,
  description text
);

-- Repos
create table repos (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  url text not null,
  github_description text,
  stars integer default 0,
  forks integer default 0,
  open_issues integer default 0,
  language text,
  github_created_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Repo Categories
create table repo_categories (
  repo_id uuid references repos(id) on delete cascade,
  category_id text references categories(id) on delete cascade,
  primary key (repo_id, category_id)
);

-- Snapshots (weekly tracking)
create table snapshots (
  id uuid primary key default gen_random_uuid(),
  repo_id uuid references repos(id) on delete cascade,
  week_of date not null,
  stars integer default 0,
  stars_delta integer default 0,
  momentum_score float default 0,
  health_score float default 0,
  composite_score float default 0,
  created_at timestamp with time zone default now(),
  unique(repo_id, week_of)
);

-- Enrichments (LLM generated)
create table enrichments (
  repo_id uuid primary key references repos(id) on delete cascade,
  description text,
  use_case text,
  maturity text,
  limitations text,
  embedding vector(384),
  updated_at timestamp with time zone default now()
);

-- HNSW index for fast approximate nearest-neighbor search
create index on enrichments
using hnsw (embedding vector_cosine_ops)
with (m = 16, ef_construction = 64);

-- Stored function for vector search
create or replace function search_repos(
  query_embedding vector(384),
  match_threshold float default 0.5,
  match_count int default 8
)
returns table (
  repo_id uuid,
  name text,
  url text,
  github_description text,
  enriched_description text,
  use_case text,
  stars integer,
  similarity float
)
language sql stable as $$
  select 
    r.id as repo_id,
    r.name,
    r.url,
    r.github_description,
    e.description as enriched_description,
    e.use_case,
    r.stars,
    1 - (e.embedding <=> query_embedding) as similarity
  from enrichments e
  join repos r on r.id = e.repo_id
  where 1 - (e.embedding <=> query_embedding) > match_threshold
  order by similarity desc
  limit match_count;
$$;
