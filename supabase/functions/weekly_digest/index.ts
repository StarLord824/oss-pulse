import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { getSupabase } from "../_shared/supabase.ts"

serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  // Stub for weekly digest logic using OpenRouter and Web Search.
  return new Response(JSON.stringify({ success: true, message: "Stub for weekly_digest" }), {
    headers: { 'Content-Type': 'application/json' }
  })
})
