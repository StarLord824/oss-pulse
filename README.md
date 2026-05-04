# OSS Pulse

> **Find the right open source tool before everyone else does.**

OSS Pulse is a living, AI-curated discovery and ranking engine for open source software. It continuously monitors thousands of OSS repositories, scores them by real momentum (not just stars), surfaces trends and newcomers, and lets anyone find the best tool for their needs through natural language search.

Built for the [Garage Inference Hackathon](https://garage-inference.dev) — *weak models × strong engineering*.

---

## The Problem

Finding good open source software is broken in three ways.

**Stars are a vanity metric.** A project with 40k stars from 2019 and zero commits in 18 months ranks above a 2k-star project shipping weekly. Nobody surfaces that difference. Stars measure historical popularity, not current health.

**Curation is static.** The `awesome-*` lists on GitHub are the go-to resource for most developers. They're edited by hand, rarely updated, and carry no signal about what's gaining momentum *right now*. A deprecated project can sit at the top of an awesome list for years.

**Search doesn't understand intent.** When a developer searches "task queue Node.js", they get StackOverflow threads from 2016. There's no tool that takes a natural language description — with constraints, ecosystem preferences, and maturity requirements — and returns a ranked, reasoned recommendation across the full OSS landscape.

OSS Pulse solves all three.

---

## What It Does

### Momentum-Based Ranking
Every repository is scored on two axes: **momentum** (how fast it's growing relative to its size) and **health** (how actively it's maintained). The composite score surfaces projects gaining real traction before they go viral — not after.

Stars are a lagging indicator. A project with 500 stars and 40% week-over-week growth is more interesting than a 50k-star project that hasn't had a commit in six months. OSS Pulse shows you both scores, separately and combined.

### Trend Tracking
Weekly snapshots for every tracked repository give you the full picture:
- **Spikes** — sudden star surges (HN frontpage? Product Hunt launch?)
- **Sustained growth** — real adoption curves over weeks and months
- **Dips** — declining activity, contributor drop-off, stalling momentum
- **Newcomers** — repositories under 6 months old with high momentum scores, surfaced before everyone else finds them

### Natural Language Search
The flagship feature. Describe what you need:

> *"I need a fast job queue for Node.js that works without Redis and is still actively maintained"*

OSS Pulse embeds your query, retrieves the closest matches from its index, and uses a small language model to rerank and explain the top results. You get 3–5 recommendations with a one-sentence reasoning for each. Not a list of links — an answer.

### Category Explorer
12 parent categories, 89 child categories, covering the full OSS landscape from databases to developer CLI tools. Each category has its own ranking page, trend history, and weekly digest of what changed.

---

## Scope

### What OSS Pulse Covers

| Domain | Example categories |
|---|---|
| Databases & Storage | Relational, NoSQL, Vector, Time-Series, Search |
| DevOps & Infrastructure | CI/CD, Containers, IaC, Monitoring, Service Mesh |
| AI / ML & Data Science | Training Frameworks, LLM Inference, MLOps, Fine-Tuning |
| Backend Frameworks | Python, Node.js, Go, Rust, GraphQL, RPC |
| Frontend & UI | Frameworks, Component Libraries, Build Tools, Animation |
| Messaging & Queues | Message Brokers, Job Queues, Workflow Orchestration |
| Security & Auth | SSO, Auth Libraries, Secrets Management, Scanning |
| Developer CLI & Productivity | Shell Tools, Git Tools, Editors, Linters, API Testing |
| Data Engineering | ETL, Transformation, Lakehouse, BI, Data Quality |
| CMS & Content | Headless CMS, Wikis, Rich Text Editors, Static Sites |
| Networking | Load Balancers, DNS, Email Servers, Team Communication |
| Testing & QA | Unit, E2E, Load, Contract, Visual Testing |

**Initial dataset:** 300 curated repositories across all categories. Weekly discovery adds new repositories as they emerge.

### What OSS Pulse Does Not Cover
- Proprietary or source-available software (commercial licenses only)
- Projects with fewer than 50 GitHub stars at time of indexing
- Language-specific package registries (npm, PyPI rankings are a separate problem)
- Private or internal tooling

---

## How It Works

### Architecture in One Paragraph
OSS Pulse is a Next.js frontend on Vercel, backed by Supabase (PostgreSQL + pgvector + Edge Functions), scheduled by GitHub Actions. The GitHub API provides all repository metrics. Two LLM providers handle the language layer: Groq (Llama 3.2 3B) for live search reranking, and OpenRouter (Llama 4 Scout + web search) for weekly category digests. Embeddings live in pgvector alongside the repository data. There is no self-hosted server, no always-on process, and no paid infrastructure tier.

### The LLM's Job
The model is given the smallest possible task at every step.

For **repo enrichment**, the model receives a repository name, description, and README excerpt, and returns a structured JSON object with a plain-English description, use case, maturity assessment, and known limitations. It reads; it does not know.

For **search reranking**, the model receives a user query and 8 pre-filtered candidate repositories (retrieved by pgvector similarity search), and returns a ranked list with one-sentence explanations. It compares; it does not retrieve.

For **weekly digests**, the model receives a category name and the top movers from the past week, uses a web search tool to find recent context (HN posts, releases, blog coverage), and writes a 2-sentence summary. It synthesizes; it does not score.

Everything else — scoring, trend detection, spike identification, routing, scheduling — is code.

### Scoring Algorithm (No LLM Involved)
```
momentum_score = (stars_this_week / total_stars) × age_factor × 1000
health_score   = commit_frequency(35%) + issue_response_time(25%)
               + contributor_count(20%) + release_recency(20%)
composite      = (momentum × 0.45) + (health × 0.55)
```

Trend direction is a rolling average comparison. Spikes are z-score anomalies on the weekly star delta. Newcomers are repositories under 180 days old in the top 20% of momentum scores. All deterministic. All auditable.

---

## Model Declaration

| Model | Size | Tier | Provider | Role | Cost |
|---|---|---|---|---|---|
| `llama-3.1-8b-instant` | 3B | T2 | Groq (free) | Enrichment + NL search reranking | $0 |
| `llama-4-scout:free` | ~109B MoE | T4 | OpenRouter (free) | Weekly digest + web search | ~$0.05/week |
| `all-MiniLM-L6-v2` | 22M | T1 | HuggingFace (local/API) | Embeddings | $0 |

**No frontier models. No Tier 4 models in the live user path.** The T4 model (Llama 4 Scout) runs only in the offline weekly digest job — 12 calls per week, in the background. Every user-facing request is served by the 3B model.

**Total LLM cost for one month of operation: < $1.**

---

## Getting Started

### Prerequisites
- Node.js 18+
- Python 3.11+
- [Supabase account](https://supabase.com) (free)
- [Groq API key](https://console.groq.com) (free)
- [OpenRouter API key](https://openrouter.ai) (free)
- [GitHub personal access token](https://github.com/settings/tokens) (free, public read scope)
- [HuggingFace token](https://huggingface.co/settings/tokens) (free)

### Environment Variables
Create a `.env.local` file in the project root:
```bash
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_KEY=eyJ...
GROQ_API_KEY=gsk_...
OPENROUTER_API_KEY=sk-or-...
GITHUB_TOKEN=ghp_...
HF_TOKEN=hf_...
```

### Local Setup
```bash
# Clone the repo
git clone https://github.com/your-username/oss-pulse
cd oss-pulse

# Install Supabase CLI and start local stack
npm install -g supabase
supabase start

# Apply database schema
supabase db push

# Install Python dependencies and run the one-time seed
pip install -r requirements.txt
python scripts/seed.py
# This runs ~5 minutes: fetches GitHub data, generates embeddings,
# enriches all 300 repos with Groq, writes everything to Supabase.

# Install and start the frontend
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Production Deploy
```bash
supabase db push --linked        # push schema to your Supabase project
supabase functions deploy        # deploy all Edge Functions
git push origin main             # Vercel auto-deploys frontend
```

Add the same environment variables to your GitHub repository secrets (Settings → Secrets → Actions). The cron workflows in `.github/workflows/` will activate automatically.

---

## Repository Structure

```
oss-pulse/
├── frontend/                  # Next.js app
│   ├── app/
│   │   ├── page.tsx           # Home / category explorer
│   │   ├── category/[id]/     # Category ranking page
│   │   ├── repo/[id]/         # Repo detail page
│   │   ├── trends/            # Trend dashboard
│   │   └── search/            # NL search page
│   └── components/
│
├── supabase/
│   ├── migrations/            # SQL schema migrations
│   └── functions/             # Deno Edge Functions
│       ├── fetch_github_stats/
│       ├── compute_scores/
│       ├── enrich_new_repos/
│       ├── weekly_digest/
│       └── api/               # search, repos, categories endpoints
│
├── scripts/
│   ├── seed.py                # One-time repo seed script
│   └── backfill_embeddings.py # Regenerate embeddings if schema changes
│
├── data/
│   └── categories.json        # Full category taxonomy (12 parents, 89 children)
│
├── .github/
│   └── workflows/
│       ├── daily_pipeline.yml  # Fetches stats + computes scores daily
│       └── weekly_pipeline.yml # Enriches new repos + generates digests
│
├── model_plan.md              # Full model + architecture decisions
├── summary.md                 # Project summary for hackathon judges
└── README.md
```

---

## Limitations & Known Issues

**Trend history is seeded for the hackathon demo.** The first 8 weeks of trend data are generated from real current GitHub statistics using a realistic synthetic history. One week of live data is collected during the hackathon window. This is synthetic bootstrapping, not fabrication — all current scores reflect real GitHub data.

**GitHub is the only data source.** npm/PyPI download counts, HN/Reddit mention frequency, and documentation quality are not captured. These are real signals the current scoring algorithm ignores.

**LLM enrichment quality degrades on sparse repos.** For repositories with one-line GitHub descriptions and no README, the enrichment model produces generic output. A post-processing step flags low-confidence enrichments, but doesn't fix them.

**NL search has a retrieval ceiling.** Search quality is bounded by description quality in the index. Cryptic or sparse repo descriptions may not surface for queries they should match.

**Category taxonomy is opinionated.** The 89 child categories reflect one set of judgments about how OSS tooling is organized. Reasonable people will disagree about some placements.

---

## Roadmap

Things not built during the 72-hour hackathon window, roughly in priority order:

- Expand to 200+ categories with LLM-assisted taxonomy generation
- npm, PyPI, and crates.io download count signals
- HN and Reddit mention tracking as a social signal layer
- Weekly email digest for subscribed categories
- Side-by-side repository comparison page
- Community repo suggestions and stale data flagging
- Public API for querying rankings programmatically
- Dependency graph (which popular repos depend on which others)

---

## Built With

| Layer | Technology |
|---|---|
| Frontend | Next.js, Tailwind CSS, Recharts |
| Database | Supabase (PostgreSQL + pgvector) |
| Edge Functions | Supabase Edge Functions (Deno) |
| Scheduling | GitHub Actions |
| Primary LLM | Groq — Llama 3.2 3B (free tier) |
| Digest LLM | OpenRouter — Llama 4 Scout (free tier) |
| Embeddings | all-MiniLM-L6-v2 (HuggingFace) |
| Deployment | Vercel |

---

## License

MIT — do whatever you want with it.

---

*OSS Pulse · Built for Garage Inference Hackathon · May 2026*
*Weak models. Strong engineering. Real utility.*