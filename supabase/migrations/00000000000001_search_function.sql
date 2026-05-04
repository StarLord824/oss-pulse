-- Update search function to also return maturity and language
drop function if exists search_repos(vector, float, int);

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
  maturity text,
  language text,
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
    e.maturity,
    r.language,
    r.stars,
    1 - (e.embedding <=> query_embedding) as similarity
  from enrichments e
  join repos r on r.id = e.repo_id
  where 1 - (e.embedding <=> query_embedding) > match_threshold
  order by similarity desc
  limit match_count;
$$;
