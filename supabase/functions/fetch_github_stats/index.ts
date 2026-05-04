import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { getSupabase } from "../_shared/supabase.ts"

serve(async (req) => {
  const supabase = getSupabase();
  const githubToken = Deno.env.get('GITHUB_TOKEN') || Deno.env.get('GITHUB_TOKEN_KEY');

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  try {
    const { data: repos, error } = await supabase.from('repos').select('id, name');
    if (error) throw error;

    for (const repo of repos) {
      const res = await fetch(`https://api.github.com/repos/${repo.name}`, {
        headers: {
          "Accept": "application/vnd.github.v3+json",
          "Authorization": `Bearer ${githubToken}`,
          "User-Agent": "OSS-Pulse-Cron"
        }
      });
      if (res.ok) {
        const ghData = await res.json();
        await supabase.from('repos').update({
          stars: ghData.stargazers_count,
          forks: ghData.forks_count,
          open_issues: ghData.open_issues_count,
          updated_at: new Date().toISOString()
        }).eq('id', repo.id);
      }
    }

    return new Response(JSON.stringify({ success: true, processed: repos.length }), {
      headers: { 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 })
  }
})
