import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { getSupabase } from "../_shared/supabase.ts"
import { corsHeaders } from "../_shared/cors.ts"

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    if (!id) throw new Error("Missing id param");

    const supabase = getSupabase();

    const SELECT = `
      id, name, url, github_description, stars, forks, language, open_issues, github_created_at, created_at,
      enrichments(description, use_case, maturity, limitations),
      snapshots(composite_score, momentum_score, health_score, stars_delta, stars, week_of),
      repo_categories(category_id)
    `;

    // Try UUID lookup first, then fall back to name match (supports encoded names like "owner%2Frepo")
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

    let repo = null;
    let repoError = null;

    if (isUuid) {
      const { data, error } = await supabase.from('repos').select(SELECT).eq('id', id).single();
      repo = data;
      repoError = error;
    } else {
      // Try decoded name (handles "owner%2Frepo" → "owner/repo")
      const decodedName = decodeURIComponent(id);
      const { data, error } = await supabase.from('repos').select(SELECT).eq('name', decodedName).single();
      repo = data;
      repoError = error;

      // If not found, try replacing last hyphen with slash for "owner-repo" slugs
      if (!repo) {
        const lastHyphen = id.lastIndexOf('-');
        if (lastHyphen > 0) {
          const nameGuess = id.slice(0, lastHyphen) + '/' + id.slice(lastHyphen + 1);
          const { data: d2 } = await supabase.from('repos').select(SELECT).eq('name', nameGuess).single();
          if (d2) { repo = d2; repoError = null; }
        }
      }
    }

    if (repoError && !repo) throw repoError;
    if (!repo) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: corsHeaders });

    const snaps = ((repo.snapshots as Record<string, unknown>[]) ?? [])
      .sort((a, b) => new Date(a.week_of as string).getTime() - new Date(b.week_of as string).getTime());

    return new Response(JSON.stringify({ repo: { ...repo, snapshots: snaps } }), {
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
