import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { getSupabase } from "../_shared/supabase.ts"
import { corsHeaders } from "../_shared/cors.ts"

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: corsHeaders });
  }

  try {
    const { query } = await req.json();
    if (!query || typeof query !== 'string') throw new Error("Missing query");

    const groqApiKey = Deno.env.get('GROQ_API_KEY');

    // 1. Generate query embedding using same djb2 hash as seed script
    // Both corpus and query vectors must use the same algorithm to be in the same vector space.
    function localEmbed(text: string): number[] {
      const DIM = 384;
      const vec = new Array<number>(DIM).fill(0);
      const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
      for (const word of words) {
        if (word.length < 2) continue;
        let h = 5381;
        for (let i = 0; i < word.length; i++) {
          h = Math.imul(h, 33) ^ word.charCodeAt(i);
        }
        vec[Math.abs(h) % DIM] += 1;
      }
      const norm = Math.sqrt(vec.reduce((s: number, v: number) => s + v * v, 0)) || 1;
      return vec.map((v: number) => v / norm);
    }

    const queryEmbedding = localEmbed(query);

    // 2. Vector search in pgvector
    const supabase = getSupabase();
    const { data: candidates, error } = await supabase.rpc('search_repos', {
      query_embedding: queryEmbedding,
      match_threshold: 0.1,
      match_count: 10
    });

    if (error) throw error;
    if (!candidates || candidates.length === 0) {
      return new Response(JSON.stringify({ results: [] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    // 3. Groq reranking — the "wow gap" moment
    // The 3B model reads 10 pre-filtered candidates and reasons about relevance.
    // It never retrieves, scores, or manages state — just reads and ranks.
    const candidateList = candidates.map((c: Record<string, unknown>, i: number) =>
      `${i + 1}. **${c.name}** — ${c.enriched_description || c.github_description || 'No description'} (${Number(c.stars).toLocaleString()} stars)`
    ).join('\n');

    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [{
          role: 'system',
          content: 'You are a precise developer tool recommender. Return only valid JSON.'
        }, {
          role: 'user',
          content: `A developer is searching for: "${query}"

Candidate repositories (pre-filtered by semantic similarity):
${candidateList}

Return a JSON object with key "results" — an array of the best matches (max 5, min 1).
Each item must have:
- "name": exact repository name as listed above
- "reason": one sentence explaining why this repository matches the developer's need

Only include genuinely relevant repos. Order by relevance descending. Be specific in your reasons.`
        }]
      })
    });

    if (!groqRes.ok) {
      // Fallback: return raw vector results without reranking
      return new Response(JSON.stringify({ results: candidates.slice(0, 5), reranked: false }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    const groqData = await groqRes.json();
    const rawContent = groqData.choices?.[0]?.message?.content ?? '{"results":[]}';
    const parsed = JSON.parse(rawContent);
    const rankedNames: { name: string; reason: string }[] = parsed.results ?? [];

    // Merge Groq's ranking with full candidate data
    const candidateMap = new Map(candidates.map((c: Record<string, unknown>) => [c.name, c]));
    const results = rankedNames
      .map(r => {
        const candidate = candidateMap.get(r.name);
        if (!candidate) return null;
        return { ...candidate, reason: r.reason };
      })
      .filter(Boolean);

    return new Response(JSON.stringify({ results, reranked: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
})
