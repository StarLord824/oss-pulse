import { createClient } from '@supabase/supabase-js';
import Groq from 'groq-sdk';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = (process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)!;
const groqApiKey = process.env.GROQ_API_KEY!;
const githubToken = (process.env.GITHUB_TOKEN || process.env.GITHUB_TOKEN_KEY)!;
const hfToken = process.env.HF_TOKEN!;

if (!supabaseUrl || !supabaseKey || !groqApiKey || !githubToken || !hfToken) {
  console.error("Missing required environment variables in .env.local:");
  if (!supabaseUrl)   console.error("  ❌ SUPABASE_URL");
  if (!supabaseKey)   console.error("  ❌ SUPABASE_SERVICE_KEY or SUPABASE_SERVICE_ROLE_KEY");
  if (!groqApiKey)    console.error("  ❌ GROQ_API_KEY");
  if (!githubToken)   console.error("  ❌ GITHUB_TOKEN or GITHUB_TOKEN_KEY");
  if (!hfToken)       console.error("  ❌ HF_TOKEN");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const groq = new Groq({ apiKey: groqApiKey });

// 50 repos across all 12 categories — curated for variety and activity
const REPOS: { slug: string; categories: string[] }[] = [
  // Databases & Storage
  { slug: "supabase/supabase",         categories: ["databases", "databases.relational"] },
  { slug: "redis/redis",               categories: ["databases", "databases.nosql_keyvalue"] },
  { slug: "meilisearch/meilisearch",   categories: ["databases", "databases.search"] },
  { slug: "qdrant/qdrant",             categories: ["databases", "databases.vector"] },
  { slug: "duckdb/duckdb",             categories: ["databases", "databases.columnar", "databases.embedded"] },
  { slug: "questdb/questdb",           categories: ["databases", "databases.timeseries"] },
  { slug: "typesense/typesense",       categories: ["databases", "databases.search"] },
  { slug: "pingcap/tidb",              categories: ["databases", "databases.relational"] },
  { slug: "chroma-core/chroma",        categories: ["databases", "databases.vector"] },

  // DevOps & Infrastructure
  { slug: "grafana/grafana",           categories: ["devops", "devops.monitoring"] },
  { slug: "prometheus/prometheus",     categories: ["devops", "devops.monitoring"] },
  { slug: "argoproj/argo-cd",          categories: ["devops", "devops.cicd"] },
  { slug: "backstage/backstage",       categories: ["devops", "devops.platform"] },
  { slug: "hashicorp/terraform",       categories: ["devops", "devops.iac"] },
  { slug: "getsentry/sentry",          categories: ["devops", "devops.monitoring"] },

  // AI / ML & Data Science
  { slug: "hwchase17/langchain",       categories: ["ai_ml", "ai_ml.llm_inference"] },
  { slug: "huggingface/transformers",  categories: ["ai_ml", "ai_ml.training_frameworks"] },
  { slug: "ollama/ollama",             categories: ["ai_ml", "ai_ml.llm_inference"] },
  { slug: "ggerganov/llama.cpp",       categories: ["ai_ml", "ai_ml.llm_inference"] },
  { slug: "vllm-project/vllm",         categories: ["ai_ml", "ai_ml.llm_inference"] },
  { slug: "openai/whisper",            categories: ["ai_ml", "ai_ml.training_frameworks"] },
  { slug: "BerriAI/litellm",           categories: ["ai_ml", "ai_ml.llm_inference"] },
  { slug: "microsoft/autogen",         categories: ["ai_ml", "ai_ml.llm_inference"] },

  // Backend Frameworks
  { slug: "tiangolo/fastapi",          categories: ["backend", "backend.python"] },
  { slug: "pallets/flask",             categories: ["backend", "backend.python"] },
  { slug: "gin-gonic/gin",             categories: ["backend", "backend.go"] },
  { slug: "nestjs/nest",               categories: ["backend", "backend.nodejs"] },
  { slug: "expressjs/express",         categories: ["backend", "backend.nodejs"] },
  { slug: "actix/actix-web",           categories: ["backend", "backend.rust"] },

  // Frontend & UI
  { slug: "vercel/next.js",            categories: ["frontend", "frontend.frameworks"] },
  { slug: "facebook/react",            categories: ["frontend", "frontend.frameworks"] },
  { slug: "vuejs/vue",                 categories: ["frontend", "frontend.frameworks"] },
  { slug: "sveltejs/svelte",           categories: ["frontend", "frontend.frameworks"] },
  { slug: "vitejs/vite",               categories: ["frontend", "frontend.build_tools"] },
  { slug: "tailwindlabs/tailwindcss",  categories: ["frontend", "frontend.component_libraries"] },
  { slug: "shadcn-ui/ui",              categories: ["frontend", "frontend.component_libraries"] },
  { slug: "storybookjs/storybook",     categories: ["frontend", "frontend.component_libraries"] },

  // Messaging & Queues
  { slug: "celery/celery",             categories: ["messaging", "messaging.job_queues"] },
  { slug: "temporalio/temporal",       categories: ["messaging", "messaging.workflow"] },

  // Security & Auth
  { slug: "authelia/authelia",         categories: ["security", "security.sso"] },
  { slug: "goauthentik/authentik",     categories: ["security", "security.sso"] },
  { slug: "Infisical/infisical",       categories: ["security", "security.secrets"] },

  // Developer CLI & Productivity
  { slug: "BurntSushi/ripgrep",        categories: ["developer_tools", "developer_tools.shell"] },
  { slug: "junegunn/fzf",              categories: ["developer_tools", "developer_tools.shell"] },
  { slug: "neovim/neovim",             categories: ["developer_tools", "developer_tools.editors"] },
  { slug: "astral-sh/uv",              categories: ["developer_tools", "developer_tools.shell"] },
  { slug: "astral-sh/ruff",            categories: ["developer_tools", "developer_tools.linters"] },

  // Data Engineering
  { slug: "apache/airflow",            categories: ["data_engineering", "data_engineering.orchestration"] },
  { slug: "dagster-io/dagster",        categories: ["data_engineering", "data_engineering.orchestration"] },
  { slug: "dbt-labs/dbt-core",         categories: ["data_engineering", "data_engineering.transformation"] },

  // Testing & QA
  { slug: "microsoft/playwright",      categories: ["testing", "testing.e2e"] },
  { slug: "cypress-io/cypress",        categories: ["testing", "testing.e2e"] },
];

async function seedCategories() {
  console.log("Seeding categories...");
  const categoriesPath = path.resolve(__dirname, '../categories.json');
  const rawData = fs.readFileSync(categoriesPath, 'utf8');
  const data = JSON.parse(rawData);

  for (const parent of data.categories) {
    await supabase.from('categories').upsert({
      id: parent.id, label: parent.label, description: parent.description, parent_id: null
    }, { onConflict: 'id' });

    for (const child of parent.children ?? []) {
      await supabase.from('categories').upsert({
        id: child.id, label: child.label, description: child.description, parent_id: parent.id
      }, { onConflict: 'id' });
    }
  }
  console.log("Categories seeded.");
}

async function fetchGithubStats(slug: string) {
  const res = await fetch(`https://api.github.com/repos/${slug}`, {
    headers: {
      "Accept": "application/vnd.github.v3+json",
      "Authorization": `Bearer ${githubToken}`,
      "User-Agent": "OSS-Pulse-Seed"
    }
  });
  if (!res.ok) throw new Error(`GitHub ${slug}: ${res.status} ${res.statusText}`);
  return res.json();
}

async function enrichRepo(name: string, description: string) {
  const prompt = `Analyze the open source repository "${name}".
Description: ${description || 'No description provided.'}

Return a JSON object with:
- "description": concise 1-2 sentence description of what this project does
- "use_case": primary use case or problem it solves (1 sentence)
- "maturity": one of "Production Ready", "Growing", or "Experimental"
- "limitations": one known limitation or tradeoff (1 sentence)

Return ONLY valid JSON.`;

  const completion = await groq.chat.completions.create({
    messages: [{ role: "user", content: prompt }],
    model: "llama-3.1-8b-instant",
    temperature: 0.2,
    response_format: { type: "json_object" }
  });

  return JSON.parse(completion.choices[0]?.message?.content || "{}");
}

// Consistent 384-dim bag-of-words embedding.
// Used in both seed (Node) and api_search Edge Function (Deno) so corpus
// and query vectors are always in the same space.
function localEmbed(text: string): number[] {
  const DIM = 384;
  const vec = new Array<number>(DIM).fill(0);
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
  for (const word of words) {
    if (word.length < 2) continue;
    // djb2 hash
    let h = 5381;
    for (let i = 0; i < word.length; i++) {
      h = Math.imul(h, 33) ^ word.charCodeAt(i);
    }
    vec[Math.abs(h) % DIM] += 1;
  }
  // L2 normalise
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map(v => v / norm);
}

async function getEmbedding(text: string): Promise<number[]> {
  return localEmbed(text);
}

async function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  await seedCategories();
  console.log("\nUsing HuggingFace Inference API for embeddings.\n");

  let success = 0;
  let failed = 0;

  for (const { slug, categories } of REPOS) {
    try {
      console.log(`[${success + failed + 1}/${REPOS.length}] Processing ${slug}...`);

      // 1. GitHub stats
      const gh = await fetchGithubStats(slug);

      // 2. Upsert repo
      const { data: repoData, error: repoErr } = await supabase.from('repos').upsert({
        name: gh.full_name,
        url: gh.html_url,
        github_description: gh.description,
        stars: gh.stargazers_count,
        forks: gh.forks_count,
        open_issues: gh.open_issues_count,
        language: gh.language,
        github_created_at: gh.created_at
      }, { onConflict: 'name' }).select('id').single();

      if (repoErr) throw repoErr;
      const repoId = repoData.id;

      // 3. Assign categories
      const catRows = categories.map(catId => ({ repo_id: repoId, category_id: catId }));
      await supabase.from('repo_categories').upsert(catRows, { onConflict: 'repo_id,category_id' });

      // 4. Enrich with Groq
      const enrichment = await enrichRepo(gh.full_name, gh.description);

      // 5. Embedding via HuggingFace Inference API
      const textToEmbed = enrichment.description || gh.description || gh.full_name;
      const embedding = await getEmbedding(textToEmbed);

      // 6. Store enrichment
      const { error: enrichErr } = await supabase.from('enrichments').upsert({
        repo_id: repoId,
        description: enrichment.description,
        use_case: enrichment.use_case,
        maturity: enrichment.maturity,
        limitations: enrichment.limitations,
        embedding
      }, { onConflict: 'repo_id' });

      if (enrichErr) throw enrichErr;

      // 7. Initial snapshot (current week)
      const weekOf = new Date();
      weekOf.setUTCHours(0, 0, 0, 0);
      weekOf.setDate(weekOf.getDate() - weekOf.getDay());

      const forkScore = gh.stargazers_count > 0 ? Math.min((gh.forks_count / gh.stargazers_count) * 100, 35) : 0;
      const starScore = gh.stargazers_count > 0 ? Math.min((Math.log10(gh.stargazers_count + 1) / Math.log10(100000)) * 40, 40) : 0;
      const issueScore = gh.open_issues_count > 0 ? Math.min((gh.open_issues_count / 500) * 25, 25) : 5;
      const health = Math.round(Math.min(forkScore + starScore + issueScore, 100) * 100) / 100;
      const composite = Math.round((0 * 0.45 + health * 0.55) * 100) / 100;

      await supabase.from('snapshots').upsert({
        repo_id: repoId,
        week_of: weekOf.toISOString().split('T')[0],
        stars: gh.stargazers_count,
        stars_delta: 0,
        momentum_score: 0,
        health_score: health,
        composite_score: composite,
      }, { onConflict: 'repo_id,week_of' });

      console.log(`  ✅ ${gh.full_name} — ${gh.stargazers_count.toLocaleString()} stars, health: ${health}`);
      success++;

      // Respect Groq rate limit: 30 req/min → ~2s between calls
      await delay(2200);
    } catch (e) {
      console.error(`  ❌ ${slug}:`, (e as Error).message);
      failed++;
    }
  }

  console.log(`\n✅ Seed complete: ${success} succeeded, ${failed} failed`);
}

main().catch(console.error);
