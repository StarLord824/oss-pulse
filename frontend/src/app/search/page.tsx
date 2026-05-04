"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Bot, Sparkles, ArrowRight, Star, Zap, AlertCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

interface SearchResult {
  repo_id: string;
  name: string;
  url: string;
  github_description: string;
  enriched_description: string;
  use_case: string;
  maturity: string;
  language: string;
  stars: number;
  similarity: number;
  reason?: string;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const MATURITY_COLORS: Record<string, string> = {
  "Production Ready": "bg-emerald-500/10 text-emerald-500 border-emerald-500/30",
  "Growing":          "bg-yellow-500/10 text-yellow-500 border-yellow-500/30",
  "Experimental":     "bg-orange-500/10 text-orange-500 border-orange-500/30",
};

const SUGGESTIONS = [
  "Fast job queue for Node.js without Redis",
  "Lightweight vector database for embeddings",
  "Python web framework with async support",
  "Self-hosted monitoring and alerting",
  "GitOps tool for Kubernetes deployments",
];

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [reranked, setReranked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (q?: string) => {
    const searchQuery = q ?? query;
    if (!searchQuery.trim()) return;
    if (q) setQuery(q);
    setLoading(true);
    setSearched(true);
    setError(null);
    setResults([]);

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/api_search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ query: searchQuery }),
      });

      if (!res.ok) throw new Error(`Search error: ${res.statusText}`);
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setResults(data.results ?? []);
      setReranked(data.reranked ?? false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <div className="container mx-auto px-4 py-16 max-w-3xl">
        {/* Header */}
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 mb-4">
            <Bot className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight mb-3">
            AI-Powered Search
          </h1>
          <p className="text-muted-foreground text-lg">
            Describe what you need. Llama 3.2 3B finds and ranks the best match from 50+ repos.
          </p>
        </motion.div>

        {/* Search input */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="I need a fast job queue for Node.js that works without Redis..."
              className="pl-12 pr-24 h-14 text-base rounded-2xl border-border/80 shadow-lg"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
            <button
              onClick={() => handleSearch()}
              disabled={loading}
              className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? (
                <Sparkles className="w-4 h-4 animate-pulse" />
              ) : (
                <><Zap className="w-3.5 h-3.5" /> Search</>
              )}
            </button>
          </div>
        </motion.div>

        {/* Suggestions */}
        <AnimatePresence>
          {!searched && (
            <motion.div
              className="mt-4 flex flex-wrap gap-2 justify-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ delay: 0.2 }}
            >
              <span className="text-xs text-muted-foreground self-center mr-1">Try:</span>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => handleSearch(s)}
                  className="text-xs px-3 py-1.5 rounded-full border border-border bg-card hover:bg-accent hover:border-primary/30 transition-all"
                >
                  {s}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error */}
        {error && (
          <div className="mt-6 p-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm flex gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        {/* Loading */}
        <AnimatePresence>
          {loading && (
            <motion.div
              className="mt-8 space-y-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {[1, 2, 3].map((i) => (
                <div key={i} className="rounded-2xl border border-border bg-card p-5 animate-pulse space-y-3">
                  <div className="flex gap-2">
                    <div className="h-4 w-32 rounded bg-muted" />
                    <div className="h-4 w-20 rounded bg-muted" />
                  </div>
                  <div className="h-3 w-full rounded bg-muted" />
                  <div className="h-3 w-3/4 rounded bg-muted" />
                </div>
              ))}
              <p className="text-center text-xs text-muted-foreground mt-4">
                <Sparkles className="inline w-3 h-3 mr-1 animate-spin" />
                pgvector retrieving candidates · Llama 3.2 3B reranking...
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Results */}
        <AnimatePresence>
          {!loading && results.length > 0 && (
            <motion.div
              className="mt-8 space-y-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">{results.length} results</span>
                  {reranked ? " · ranked by Llama 3.2 3B" : " · by semantic similarity"}
                </p>
                {reranked && (
                  <Badge variant="outline" className="text-xs font-mono text-primary border-primary/30">
                    <Zap className="w-3 h-3 mr-1" />
                    Groq · 3B reranked
                  </Badge>
                )}
              </div>

              {results.map((repo, i) => (
                <motion.div
                  key={repo.repo_id ?? repo.name}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                >
                  <Card className="group cursor-pointer border-border/60 hover:shadow-md transition-shadow">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center flex-wrap gap-2 mb-2">
                            <span className="text-sm font-bold text-muted-foreground/40 w-5">#{i + 1}</span>
                            <span className="text-sm font-semibold font-mono group-hover:text-primary transition-colors">
                              {repo.name}
                            </span>
                            {repo.maturity && (
                              <Badge className={`text-xs border ${MATURITY_COLORS[repo.maturity] ?? ""}`}>
                                {repo.maturity}
                              </Badge>
                            )}
                            {repo.language && (
                              <Badge variant="secondary" className="text-xs">{repo.language}</Badge>
                            )}
                          </div>

                          <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                            {repo.enriched_description || repo.github_description}
                          </p>

                          {repo.reason && (
                            <div className="flex items-start gap-2 p-3 rounded-xl bg-primary/5 border border-primary/10">
                              <Bot className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
                              <p className="text-xs text-primary/80 leading-relaxed">{repo.reason}</p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 mt-4 pt-3 border-t border-border/50 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Star className="w-3 h-3" />
                          {repo.stars?.toLocaleString()}
                        </span>
                        <a
                          href={repo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline flex items-center gap-1 ml-auto"
                        >
                          View on GitHub <ArrowRight className="w-3 h-3" />
                        </a>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {!loading && searched && results.length === 0 && !error && (
          <div className="mt-8 text-center text-muted-foreground py-12">
            No results found. Try a different query or make sure the seed script has run.
          </div>
        )}
      </div>
    </div>
  );
}
