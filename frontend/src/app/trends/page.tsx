"use client";

import { useEffect, useState } from "react";
import { motion, type Variants } from "framer-motion";
import {
  TrendingUp, Flame, Sparkles, Star, ArrowRight, Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import Link from "next/link";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

interface Repo {
  id: string;
  name: string;
  url: string;
  stars: number;
  language: string;
  enrichments: { description: string; maturity: string } | null;
  latest_snapshot: { composite_score: number; momentum_score: number; health_score: number; stars_delta: number } | null;
}

const LANG_COLORS: Record<string, string> = {
  Python:     "bg-blue-500/10 text-blue-400 border-blue-500/20",
  Rust:       "bg-orange-500/10 text-orange-400 border-orange-500/20",
  Go:         "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  TypeScript: "bg-blue-600/10 text-blue-300 border-blue-600/20",
  JavaScript: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  C:          "bg-gray-500/10 text-gray-400 border-gray-500/20",
};

export default function TrendsPage() {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${SUPABASE_URL}/functions/v1/api_repos?sort=composite&limit=30`, {
      headers: { "Authorization": `Bearer ${SUPABASE_ANON_KEY}` },
    })
      .then(r => r.json())
      .then(d => setRepos(d.repos ?? []))
      .catch(() => setRepos([]))
      .finally(() => setLoading(false));
  }, []);

  const topMomentum = [...repos].sort(
    (a, b) => (b.latest_snapshot?.momentum_score ?? 0) - (a.latest_snapshot?.momentum_score ?? 0)
  ).slice(0, 8);

  const topComposite = [...repos].sort(
    (a, b) => (b.latest_snapshot?.composite_score ?? 0) - (a.latest_snapshot?.composite_score ?? 0)
  ).slice(0, 8);

  // Build a mini chart from composite scores across all repos
  const chartData = topMomentum.slice(0, 8).map((r, i) => ({
    name: r.name.split("/")[1] ?? r.name,
    momentum: Math.round(r.latest_snapshot?.momentum_score ?? 0),
    health: Math.round(r.latest_snapshot?.health_score ?? 0),
  }));

  return (
    <div className="container mx-auto px-4 py-12">
      {/* Header */}
      <motion.div
        className="mb-10"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="w-6 h-6 text-primary" />
          <h1 className="text-3xl font-extrabold tracking-tight">Trends</h1>
          <Badge variant="outline" className="ml-2 text-xs border-primary/30 text-primary">
            <span className="relative flex h-2 w-2 mr-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
            </span>
            Live · Real Data
          </Badge>
        </div>
        <p className="text-muted-foreground">
          Weekly momentum rankings across {repos.length} tracked repositories. Sorted by composite score.
        </p>
      </motion.div>

      {/* Overview chart */}
      {!loading && chartData.length > 0 && (
        <motion.div
          className="mb-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Zap className="w-4 h-4 text-primary" />
                Top Repos — Momentum vs Health
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="momGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="oklch(0.65 0.22 264)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="oklch(0.65 0.22 264)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.5 0 0 / 10%)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="momentum" name="Momentum" stroke="oklch(0.65 0.22 264)" strokeWidth={2} fill="url(#momGrad)" />
                  <Area type="monotone" dataKey="health" name="Health" stroke="oklch(0.7 0.18 160)" strokeWidth={2} fill="none" strokeDasharray="4 2" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="movers">
        <TabsList className="mb-6">
          <TabsTrigger value="movers" className="flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" /> Top Momentum
          </TabsTrigger>
          <TabsTrigger value="composite" className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Top Composite
          </TabsTrigger>
        </TabsList>

        {/* ── Top Momentum ── */}
        <TabsContent value="movers">
          {loading ? (
            <div className="space-y-3">
              {[1,2,3,4,5].map(i => <div key={i} className="h-16 rounded-xl border bg-muted/40 animate-pulse" />)}
            </div>
          ) : (
            <motion.div
              className="space-y-3"
              initial="hidden"
              animate="visible"
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.06 } } } as Variants}
            >
              {topMomentum.map((repo, i) => {
                const momentum = Math.round(repo.latest_snapshot?.momentum_score ?? 0);
                return (
                  <motion.div
                    key={repo.id}
                    variants={{ hidden: { opacity: 0, x: -16 }, visible: { opacity: 1, x: 0 } }}
                  >
                    <Link href={`/repo/${repo.id}`}>
                      <Card className="card-hover group cursor-pointer">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-4">
                            <span className="text-xl font-black text-muted-foreground/30 w-7 text-center shrink-0 font-mono">
                              {i + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold font-mono group-hover:text-primary transition-colors truncate">
                                {repo.name}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                {repo.language && (
                                  <Badge className={`text-xs border ${LANG_COLORS[repo.language] ?? "bg-muted text-muted-foreground"}`}>
                                    {repo.language}
                                  </Badge>
                                )}
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Star className="w-3 h-3" /> {repo.stars?.toLocaleString()}
                                </span>
                              </div>
                            </div>
                            <div className="w-24 shrink-0">
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="text-muted-foreground">momentum</span>
                                <span className="font-semibold text-primary">{momentum}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                                <motion.div
                                  className="h-full rounded-full bg-primary"
                                  initial={{ width: 0 }}
                                  whileInView={{ width: `${Math.min(momentum, 100)}%` }}
                                  viewport={{ once: true }}
                                  transition={{ duration: 0.8, ease: "easeOut" }}
                                />
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </TabsContent>

        {/* ── Top Composite ── */}
        <TabsContent value="composite">
          {loading ? (
            <div className="space-y-3">
              {[1,2,3,4,5].map(i => <div key={i} className="h-16 rounded-xl border bg-muted/40 animate-pulse" />)}
            </div>
          ) : (
            <motion.div
              className="space-y-3"
              initial="hidden"
              animate="visible"
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.06 } } } as Variants}
            >
              {topComposite.map((repo, i) => {
                const composite = Math.round(repo.latest_snapshot?.composite_score ?? 0);
                const description = repo.enrichments?.description ?? "";
                return (
                  <motion.div
                    key={repo.id}
                    variants={{ hidden: { opacity: 0, x: -16 }, visible: { opacity: 1, x: 0 } }}
                  >
                    <Link href={`/repo/${repo.id}`}>
                      <Card className="card-hover group cursor-pointer">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-4">
                            <span className="text-xl font-black text-muted-foreground/30 w-7 text-center shrink-0 font-mono">
                              {i + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold font-mono group-hover:text-primary transition-colors truncate">
                                {repo.name}
                              </p>
                              <p className="text-xs text-muted-foreground mt-0.5 truncate">{description}</p>
                            </div>
                            <div className="w-24 shrink-0">
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="text-muted-foreground">composite</span>
                                <span className="font-semibold text-primary">{composite}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                                <motion.div
                                  className="h-full rounded-full bg-linear-to-r from-primary to-emerald-400"
                                  initial={{ width: 0 }}
                                  whileInView={{ width: `${Math.min(composite, 100)}%` }}
                                  viewport={{ once: true }}
                                  transition={{ duration: 0.8, ease: "easeOut" }}
                                />
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
