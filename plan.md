# OSS Pulse — Model & Architecture Plan
### Free Models · Supabase · GitHub Actions · Zero Paid Tiers

---

## TL;DR

| Need | Solution | Provider | Cost |
|---|---|---|---|
| Repo enrichment (weekly, sync loop) | `llama-3.2-3b-preview` | Groq free | Free |
| NL search reranking (per request) | `llama-3.2-3b-preview` | Groq free | Free |
| Weekly digest + web search | `llama-4-scout:free` + web_search | OpenRouter free | ~$0.002/search |
| Embeddings + vector search | pgvector (in Supabase) | Supabase free | Free |
| Database | PostgreSQL | Supabase free | Free |
| Background scheduling | GitHub Actions cron | GitHub free | Free |
| Frontend | Next.js | Vercel free | Free |
| **Total cost** | | | **$0** |

No batch API. No webhooks. No polling daemons. No self-hosted server.

---

## Part 1 — Why No Batch API or Webhooks Needed

The original plan assumed batch API was necessary for enriching 300 repos. It isn't. Here's the actual call volume per job:

| Job | Frequency | LLM calls | Duration | Fits in Edge Function? |
|---|---|---|---|---|
| Fetch GitHub stats | Daily | 0 (pure HTTP) | ~60s | ✅ Yes |
| Compute scores | Daily | 0 (pure SQL/math) | ~2s | ✅ Yes |
| Enrich new repos | Weekly | ~10–20 new repos/week | ~15s | ✅ Yes |
| Category digests | Weekly | 12 calls | ~25s | ✅ Yes |
| Detect spikes | Daily | 0 (z-score math) | ~1s | ✅ Yes |
| NL search rerank | Per user request | 1 call | ~800ms | ✅ Yes |

After the one-time seed (run locally as a script before the demo), the ongoing LLM volume is tiny. Every job completes well within Supabase Edge Function's 150-second timeout.

**Batch API was solving a problem we don't have.**
**Webhooks were polling a process that doesn't need to exist.**

The one-time initial seed of 300 repos is a local script you run once:
```bash
python seed.py
# runs ~5 minutes locally
# enriches all 300 repos
# writes everything to Supabase
```

After that, everything is trickle updates.

---

## Part 2 — Final Infrastructure Stack

```
┌─────────────────────────────────────────────────────────────────┐
│                        SUPABASE (free tier)                     │
│                                                                 │
│  PostgreSQL                                                     │
│  ├── repos          (id, name, url, stars, forks, language...)  │
│  ├── snapshots      (repo_id, week_of, score, momentum, health) │
│  ├── enrichments    (repo_id, description, use_case, maturity)  │
│  ├── categories     (id, parent_id, label, description)         │
│  └── embeddings     (repo_id, embedding vector(384))            │
│            ↑ pgvector extension — vector search lives here      │
│              replaces FAISS entirely, no index files to manage  │
│                                                                 │
│  Edge Functions (Deno, 150s timeout, triggered via HTTP POST)   │
│  ├── fetch_github_stats   → GitHub API → upsert repos table     │
│  ├── compute_scores       → SQL math → upsert snapshots         │
│  ├── enrich_new_repos     → Groq sync loop → upsert enrichments │
│  ├── weekly_digest        → OpenRouter (web_search) → store     │
│  ├── GET  /api/categories → DB query → JSON response            │
│  ├── GET  /api/repos      → DB query + scores → JSON response   │
│  ├── GET  /api/repo/:id   → single repo detail → JSON response  │
│  └── POST /api/search     → pgvector → Groq rerank → JSON       │
└─────────────────────────────────────────────────────────────────┘
          ↑ called by frontend           ↑ triggered by cron

┌──────────────────────────┐    ┌──────────────────────────────┐
│   Vercel (free tier)     │    │  GitHub Actions (free tier)  │
│                          │    │                              │
│   Next.js frontend       │    │  daily 2am UTC               │
│   ├── / home             │    │  → POST fetch_github_stats   │
│   ├── /category/:id      │    │  → POST compute_scores       │
│   ├── /repo/:id          │    │                              │
│   ├── /trends            │    │  weekly mon 3am UTC          │
│   └── /search            │    │  → POST enrich_new_repos     │
│                          │    │  → POST weekly_digest        │
└──────────────────────────┘    └──────────────────────────────┘
```

---

## Part 3 — Scheduling Without pg_cron

Supabase's pg_cron requires the Pro plan ($25/mo). You don't need it.

**GitHub Actions as a free cron scheduler:**

```yaml
# .github/workflows/daily_pipeline.yml
name: Daily Pipeline
on:
  schedule:
    - cron: '0 2 * * *'   # 2am UTC daily
  workflow_dispatch:        # manual trigger for testing

jobs:
  run:
    runs-on: ubuntu-latest
    steps:
      - name: Fetch GitHub stats
        run: |
          curl -X POST \
            "${{ secrets.SUPABASE_URL }}/functions/v1/fetch_github_stats" \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_ANON_KEY }}"

      - name: Compute scores
        run: |
          curl -X POST \
            "${{ secrets.SUPABASE_URL }}/functions/v1/compute_scores" \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_ANON_KEY }}"
```

```yaml
# .github/workflows/weekly_pipeline.yml
name: Weekly Pipeline
on:
  schedule:
    - cron: '0 3 * * 1'   # 3am UTC every Monday
  workflow_dispatch:

jobs:
  run:
    runs-on: ubuntu-latest
    steps:
      - name: Enrich new repos
        run: |
          curl -X POST \
            "${{ secrets.SUPABASE_URL }}/functions/v1/enrich_new_repos" \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_ANON_KEY }}"

      - name: Generate weekly digest
        run: |
          curl -X POST \
            "${{ secrets.SUPABASE_URL }}/functions/v1/weekly_digest" \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_ANON_KEY }}"
```

GitHub Actions free tier: 2,000 minutes/month. These jobs take seconds each. You'll use maybe 5 minutes/month total.

**Backup scheduling options (also free):**
- **Vercel Cron** — free tier supports 2 cron jobs, triggers Next.js API routes on schedule
- **Upstash QStash** — free tier 500 messages/day, scheduled HTTP POST to any URL

---

## Part 4 — pgvector Replaces FAISS

No embedding index files. No FAISS setup. Vector search runs inside PostgreSQL.

**One-time setup (Supabase dashboard → SQL editor):**
```sql
-- Enable pgvector
create extension if not exists vector;

-- Add embedding column
alter table enrichments add column embedding vector(384);

-- Create HNSW index for fast approximate nearest-neighbor search
create index on enrichments
using hnsw (embedding vector_cosine_ops)
with (m = 16, ef_construction = 64);

-- Stored function for vector search (called from Edge Function)
create or replace function search_repos(
  query_embedding vector(384),
  match_threshold float default 0.5,
  match_count int default 8
)
returns table (repo_id uuid, similarity float)
language sql stable as $$
  select repo_id,
         1 - (embedding <=> query_embedding) as similarity
  from enrichments
  where 1 - (embedding <=> query_embedding) > match_threshold
  order by similarity desc
  limit match_count;
$$;
```

**In the seed script (generates embeddings locally, stores in Supabase):**
```python
from sentence_transformers import SentenceTransformer

embedder = SentenceTransformer('all-MiniLM-L6-v2')  # 22MB, free, local

for repo in repos:
    embedding = embedder.encode(repo['description']).tolist()
    supabase.table('enrichments').update({
        'embedding': embedding
    }).eq('repo_id', repo['id']).execute()
```

**In the search Edge Function (query embedding via HuggingFace free API):**
```typescript
// Generate query embedding
const embeddingRes = await fetch(
  'https://api-inference.huggingface.co/models/sentence-transformers/all-MiniLM-L6-v2',
  {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${Deno.env.get('HF_TOKEN')}` },
    body: JSON.stringify({ inputs: userQuery })
  }
)
const queryEmbedding = await embeddingRes.json()

// Vector search in Supabase
const { data: candidates } = await supabase.rpc('search_repos', {
  query_embedding: queryEmbedding,
  match_count: 8
})

// Pass top 8 to Groq for reranking
```

---

## Part 5 — Free Models: Final Assignment

### Primary — Groq (direct, free tier)
**6,000 req/day · 30 req/min · No credit card required**

Use Groq directly, not via OpenRouter. Groq direct gives 30x more daily requests than Groq via OpenRouter's free tier (6,000 vs 200).

| Model ID | Params | Tier | Use in OSS Pulse |
|---|---|---|---|
| `llama-3.2-3b-preview` | 3B | T2 | ✅ Primary — enrichment + NL search reranking |
| `llama-3.2-1b-preview` | 1B | T2 | Optional — ultra-fast intent classification |
| `llama-3.1-8b-instant` | 8B | T3 | Fallback if 3B quality is insufficient |
| `gemma2-9b-it` | 9B | T3 | Fallback for structured output tasks |
| `llama-3.3-70b-versatile` | 70B | T4 | Spike context only (1–2 calls/week max) |

---

### Secondary — OpenRouter (free tier)
**200 req/day · 20 req/min · No credit card required**
**Used only for the 12 weekly digest calls that need web search**

| Model ID | Params | Tier | Use in OSS Pulse |
|---|---|---|---|
| `meta-llama/llama-4-scout:free` | ~109B MoE | T4 | Weekly digest (12 calls/week) |
| `meta-llama/llama-4-maverick:free` | ~400B MoE | T4 | Fallback if Scout is unavailable |

Web search is attached via the `openrouter:web_search` server tool:
```typescript
const response = await openrouterClient.chat.completions.create({
  model: "meta-llama/llama-4-scout:free",
  messages: [{ role: "user", content: digestPrompt }],
  tools: [{
    type: "function",
    function: { name: "openrouter:web_search" }
  }]
})
```

12 digest calls × 1–2 searches each = ~24 searches/week ≈ **$0.05/week max.**

---

### Fallback — Cerebras (free beta)
If Groq rate limits are hit during a demo or heavy testing session.

| Model | Params | Tier |
|---|---|---|
| Llama 3.1 8B | 8B | T3 |
| Llama 3.3 70B | 70B | T4 |

---

## Part 6 — Final Job-to-Model Map

```
┌────────────────────────────────────────────────────────────────────┐
│  JOB                      │ MODEL             │ PROVIDER   │ TIER  │
├────────────────────────────────────────────────────────────────────┤
│  One-time seed enrichment  │ llama-3.2-3b     │ Groq       │ T2    │
│  (local script, run once)  │ sync loop        │ free tier  │       │
├────────────────────────────────────────────────────────────────────┤
│  Weekly: enrich new repos  │ llama-3.2-3b     │ Groq       │ T2    │
│  (~10–20 repos/week)       │ sync loop        │ free tier  │       │
├────────────────────────────────────────────────────────────────────┤
│  Weekly: category digest   │ llama-4-scout    │ OpenRouter │ T4*   │
│  (12 calls + web search)   │ + web_search     │ free tier  │       │
├────────────────────────────────────────────────────────────────────┤
│  Per request: NL search    │ llama-3.2-3b     │ Groq       │ T2    │
│  (reranking top 8 results) │ sync             │ free tier  │       │
├────────────────────────────────────────────────────────────────────┤
│  Spike context lookup      │ llama-3.3-70b    │ Groq       │ T4*   │
│  (event-driven, rare)      │ sync             │ free tier  │       │
├────────────────────────────────────────────────────────────────────┤
│  Embeddings (seed script)  │ all-MiniLM-L6-v2 │ HuggingFace│ T1    │
│  (run locally, one-time)   │ in-process       │ local      │       │
├────────────────────────────────────────────────────────────────────┤
│  Embeddings (search query) │ all-MiniLM-L6-v2 │ HuggingFace│ T1    │
│  (per user search request) │ Inference API    │ free tier  │       │
├────────────────────────────────────────────────────────────────────┤
│  Overflow / fallback       │ Llama 3.1 8B     │ Cerebras   │ T3    │
│  (if Groq rate limited)    │                  │ free beta  │       │
└────────────────────────────────────────────────────────────────────┘

* T4 models: weekly digest (offline) and spike context (rare, background).
  All live user-facing requests use T2 models only.
  This distinction is called out explicitly in the hackathon writeup.
```

---

## Part 7 — Environment Variables (Complete List)

```bash
# Supabase
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...           # safe for frontend + GitHub Actions
SUPABASE_SERVICE_KEY=eyJ...        # Edge Functions only, never exposed

# LLM providers
GROQ_API_KEY=gsk_...               # primary inference, all sync calls
OPENROUTER_API_KEY=sk-or-...       # weekly digest + web search only

# GitHub (fetches repo stats — only needs public read scope)
GITHUB_TOKEN=ghp_...

# HuggingFace (query embeddings in search Edge Function)
HF_TOKEN=hf_...                    # free, just needs read access
```

**Total: 7 secrets.** No database passwords. No SSH keys. No billing credentials.

The same secrets go into GitHub Actions (repo Settings → Secrets → Actions) to allow the cron workflows to call your Edge Functions.

---

## Part 8 — Local Development Setup

```bash
# 1. Install Supabase CLI
npm install -g supabase

# 2. Start local Supabase stack (PostgreSQL + Edge Functions runtime)
supabase start

# 3. Apply schema
supabase db push

# 4. Run one-time seed script (do this once before demo)
pip install -r requirements.txt
python scripts/seed.py
# → fetches GitHub data for all 300 repos
# → generates embeddings with all-MiniLM locally (no API call needed)
# → calls Groq to enrich each repo (sync loop, ~5 minutes)
# → writes everything to local Supabase instance

# 5. Start Next.js frontend
cd frontend && npm install && npm run dev

# 6. Test Edge Functions locally
supabase functions serve
curl -X POST http://localhost:54321/functions/v1/fetch_github_stats \
  -H "Authorization: Bearer $(supabase status | grep anon | awk '{print $2}')"
```

**Production deploy (3 commands):**
```bash
supabase db push --linked        # push schema to prod Supabase project
supabase functions deploy        # deploy all Edge Functions
git push origin main             # Vercel auto-deploys frontend, Actions activate
```

---

## Part 9 — Costs at Scale (Post-Hackathon)

Even if this grows beyond the demo:

| Layer | Free tier limit | Cost after free tier |
|---|---|---|
| Supabase | 500MB DB, 500K Edge invocations/mo | $25/mo Pro |
| Groq | 6,000 req/day | ~$0.06/1M tokens |
| OpenRouter | 200 req/day free | ~$0.002/search |
| Vercel | 100GB bandwidth | $20/mo Pro |
| GitHub Actions | 2,000 min/month | Negligible |

At 10,000 monthly users with 3 searches each = 30,000 search requests/month = 30,000 Groq calls at ~500 tokens each = **$0.90/month in LLM costs.** The whole stack at that scale costs under **$30/month**.

---

## Part 10 — Judging Writeup: Why This Architecture Wins

For the technical writeup, the architecture itself tells the story.

**"Weak model × strong engineering"** is demonstrated at every layer:

- The LLM never does math — SQL and Python handle scoring
- The LLM never fetches data — GitHub API and pgvector handle retrieval
- The LLM never manages state — PostgreSQL handles everything persistent
- The 3B model's job is always the same narrow task: read a small context, fill structured slots or rank a short list
- pgvector handles semantic retrieval — the model only reads 8 pre-filtered candidates, not all 300 repos
- GitHub Actions handles all scheduling — no always-on process needed

**Total LLM calls for a full week of operation:**
- 12 digest calls (OpenRouter, background)
- ~15 enrichment calls (Groq, background)
- ~2 spike context calls (Groq, event-driven)
- N user search reranking calls (Groq, per-request, ~1 per search)

**Cost for 1 month of operation: $0.** This is what "engineering compensates for model weakness" looks like in practice — not clever prompting, but system design that makes the model's job trivially easy.

---

*Last updated: May 2026 · OSS Pulse · Garage Inference Hackathon*
*Stack: Supabase · Vercel · GitHub Actions · Groq · OpenRouter*
*Total monthly cost at launch: $0*