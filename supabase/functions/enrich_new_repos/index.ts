import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { getSupabase } from "../_shared/supabase.ts"
import { corsHeaders } from "../_shared/cors.ts"

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: corsHeaders });

  const groqKey = Deno.env.get('GROQ_API_KEY');
  const hfToken = Deno.env.get('HF_TOKEN');
  const supabase = getSupabase();

  try {
    // Find repos that don't have an enrichment yet
    const { data: repos, error } = await supabase
      .from('repos')
      .select('id, name, github_description')
      .not('id', 'in', `(select repo_id from enrichments)`)
      .limit(20);

    if (error) throw error;
    if (!repos || repos.length === 0) {
      return new Response(JSON.stringify({ success: true, enriched: 0, message: 'No new repos to enrich' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    let enriched = 0;
    const errors: string[] = [];

    for (const repo of repos as { id: string; name: string; github_description: string | null }[]) {
      try {
        // 1. Groq enrichment
        const prompt = `Analyze the open source repository "${repo.name}".
Description: ${repo.github_description || 'No description provided.'}

Return a JSON object with:
- "description": concise 1-2 sentence description of what this project does
- "use_case": primary use case or problem it solves (1 sentence)
- "maturity": one of "Production Ready", "Growing", or "Experimental"
- "limitations": one known limitation or tradeoff (1 sentence)

Return ONLY valid JSON.`;

        const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${groqKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'llama-3.1-8b-instant',
            temperature: 0.2,
            response_format: { type: 'json_object' },
            messages: [{ role: 'user', content: prompt }]
          })
        });

        if (!groqRes.ok) throw new Error(`Groq error: ${groqRes.statusText}`);
        const groqData = await groqRes.json();
        const enrichment = JSON.parse(groqData.choices[0].message.content);

        // 2. Generate embedding via HuggingFace
        const textToEmbed = enrichment.description || repo.github_description || repo.name;
        const hfRes = await fetch(
          'https://api-inference.huggingface.co/models/sentence-transformers/all-MiniLM-L6-v2',
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${hfToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ inputs: [textToEmbed] })
          }
        );

        if (!hfRes.ok) throw new Error(`HF error: ${hfRes.statusText}`);
        const hfData = await hfRes.json();
        const embedding = Array.isArray(hfData[0]) ? hfData[0] : hfData;

        // 3. Store enrichment
        const { error: upsertErr } = await supabase.from('enrichments').upsert({
          repo_id: repo.id,
          description: enrichment.description,
          use_case: enrichment.use_case,
          maturity: enrichment.maturity,
          limitations: enrichment.limitations,
          embedding,
          updated_at: new Date().toISOString()
        });

        if (upsertErr) throw upsertErr;
        enriched++;
      } catch (e) {
        errors.push(`${repo.name}: ${(e as Error).message}`);
      }
    }

    return new Response(JSON.stringify({ success: true, enriched, errors }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
})
