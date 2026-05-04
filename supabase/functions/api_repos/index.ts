import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { getSupabase } from "../_shared/supabase.ts"
import { corsHeaders } from "../_shared/cors.ts"

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url);
    const categoryId = url.searchParams.get('category_id');
    const sortBy = url.searchParams.get('sort') ?? 'composite'; // composite | momentum | stars
    const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '50'), 100);

    const supabase = getSupabase();

    let repoIds: string[] | null = null;

    // Filter by category if requested
    if (categoryId) {
      const { data: catRepos } = await supabase
        .from('repo_categories')
        .select('repo_id')
        .eq('category_id', categoryId);
      repoIds = (catRepos ?? []).map((r: { repo_id: string }) => r.repo_id);
      if (repoIds.length === 0) {
        return new Response(JSON.stringify({ repos: [] }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        });
      }
    }

    let query = supabase
      .from('repos')
      .select(`
        id, name, url, github_description, stars, forks, language, open_issues,
        enrichments(description, use_case, maturity, limitations),
        snapshots(composite_score, momentum_score, health_score, stars_delta, week_of)
      `)
      .limit(limit);

    if (repoIds) {
      query = query.in('id', repoIds);
    }

    const { data: repos, error } = await query;
    if (error) throw error;

    // Sort: pull latest snapshot per repo, then sort
    const enriched = (repos ?? []).map((repo: Record<string, unknown>) => {
      const snaps = (repo.snapshots as Record<string, unknown>[] | null) ?? [];
      const latest = snaps.sort((a, b) =>
        new Date(b.week_of as string).getTime() - new Date(a.week_of as string).getTime()
      )[0] ?? null;
      return { ...repo, latest_snapshot: latest, snapshots: undefined };
    });

    enriched.sort((a, b) => {
      const aVal = sortBy === 'momentum'
        ? (a.latest_snapshot?.momentum_score ?? 0)
        : sortBy === 'stars'
        ? (a.stars as number ?? 0)
        : (a.latest_snapshot?.composite_score ?? 0);
      const bVal = sortBy === 'momentum'
        ? (b.latest_snapshot?.momentum_score ?? 0)
        : sortBy === 'stars'
        ? (b.stars as number ?? 0)
        : (b.latest_snapshot?.composite_score ?? 0);
      return (bVal as number) - (aVal as number);
    });

    return new Response(JSON.stringify({ repos: enriched }), {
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
