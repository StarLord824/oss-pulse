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

  const supabase = getSupabase();

  try {
    const weekOf = new Date();
    weekOf.setUTCHours(0, 0, 0, 0);
    weekOf.setDate(weekOf.getDate() - weekOf.getDay()); // Start of week (Sunday)

    const { data: repos, error } = await supabase
      .from('repos')
      .select('id, stars, forks, open_issues, github_created_at');
    if (error) throw error;

    let processed = 0;

    for (const repo of repos as {
      id: string; stars: number; forks: number; open_issues: number; github_created_at: string;
    }[]) {
      const prevWeek = new Date(weekOf);
      prevWeek.setDate(prevWeek.getDate() - 7);

      const { data: prevSnap } = await supabase
        .from('snapshots')
        .select('stars')
        .eq('repo_id', repo.id)
        .eq('week_of', prevWeek.toISOString().split('T')[0])
        .maybeSingle();

      const starsDelta = prevSnap ? Math.max(0, repo.stars - (prevSnap.stars as number)) : 0;

      // Momentum: relative growth this week × age factor × 1000
      const starsRatio = repo.stars > 0 ? starsDelta / repo.stars : 0;
      const createdAt = repo.github_created_at ? new Date(repo.github_created_at) : new Date();
      const ageWeeks = Math.max(1, (Date.now() - createdAt.getTime()) / (7 * 24 * 3600 * 1000));
      // Newer projects get a slight boost (max 1.5x for < 12 weeks old)
      const ageFactor = Math.max(1, 1.5 - ageWeeks / 24);
      const momentum = Math.min(starsRatio * ageFactor * 1000, 100);

      // Health score from observable signals (no extra API calls needed)
      // fork-to-star ratio: engaged communities fork more (0-35pts)
      const forkScore = repo.stars > 0
        ? Math.min((repo.forks / repo.stars) * 100, 35)
        : 0;
      // star magnitude: adoption breadth, log scale (0-40pts)
      const starScore = repo.stars > 0
        ? Math.min((Math.log10(repo.stars + 1) / Math.log10(100000)) * 40, 40)
        : 0;
      // open issues: moderate count signals active development (0-25pts)
      const issueScore = repo.open_issues > 0
        ? Math.min((repo.open_issues / 500) * 25, 25)
        : 5;
      const health = Math.min(forkScore + starScore + issueScore, 100);

      const composite = momentum * 0.45 + health * 0.55;

      await supabase.from('snapshots').upsert({
        repo_id: repo.id,
        week_of: weekOf.toISOString().split('T')[0],
        stars: repo.stars,
        stars_delta: starsDelta,
        momentum_score: Math.round(momentum * 100) / 100,
        health_score: Math.round(health * 100) / 100,
        composite_score: Math.round(composite * 100) / 100,
      }, { onConflict: 'repo_id,week_of' });

      processed++;
    }

    return new Response(JSON.stringify({ success: true, processed }), {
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
