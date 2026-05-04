"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { use } from "react";
import Link from "next/link";
import {
  ArrowLeft, Star, GitFork, AlertCircle, ExternalLink, Bot, Zap,
  TrendingUp, Activity, Shield, GitCommit, Clock, Award, CheckCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

interface RepoData {
  fullName: string;
  url: string;
  language: string;
  stars: number;
  forks: number;
  openIssues: number;
  description: string;
  maturity: string;
  momentum: number;
  health: number;
  composite: number;
  useCase: string;
  limitations: string;
  enrichedDescription: string;
  history: { week: string; stars: number; momentum: number; health: number }[];
}

const MATURITY_CONFIG: Record<string, { color: string; icon: React.ReactNode }> = {
  "Production Ready": { color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/30", icon: <CheckCircle className="w-3 h-3" /> },
  "Growing":          { color: "bg-yellow-500/10 text-yellow-500 border-yellow-500/30",  icon: <TrendingUp className="w-3 h-3" /> },
  "Experimental":     { color: "bg-orange-500/10 text-orange-400 border-orange-500/30", icon: <Activity className="w-3 h-3" /> },
  "Unknown":          { color: "bg-muted text-muted-foreground border-border",          icon: <Clock className="w-3 h-3" /> },
};

const LANG_COLORS: Record<string, string> = {
  Python:     "bg-blue-500/10 text-blue-400 border-blue-500/20",
  Rust:       "bg-orange-500/10 text-orange-400 border-orange-500/20",
  Go:         "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  TypeScript: "bg-blue-600/10 text-blue-300 border-blue-600/20",
  JavaScript: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
};

function ScoreRing({ value, label, color }: { value: number; label: string; color: string }) {
  const r = 38;
  const circ = 2 * Math.PI * r;
  const dash = (Math.min(value, 100) / 100) * circ;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-24 h-24">
        <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={r} fill="none" strokeWidth="8" className="stroke-muted" />
          <motion.circle
            cx="50" cy="50" r={r} fill="none" strokeWidth="8"
            stroke={color} strokeLinecap="round"
            strokeDasharray={`${circ}`}
            initial={{ strokeDashoffset: circ }}
            whileInView={{ strokeDashoffset: circ - dash }}
            viewport={{ once: true }}
            transition={{ duration: 1.2, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            className="text-2xl font-extrabold"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5 }}
          >
            {value}
          </motion.span>
        </div>
      </div>
      <span className="text-xs text-muted-foreground font-medium">{label}</span>
    </div>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-muted ${className}`} />;
}

export default function RepoPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const [repo, setRepo] = useState<RepoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetch(`${SUPABASE_URL}/functions/v1/api_repo?id=${resolvedParams.id}`, {
      headers: { "Authorization": `Bearer ${SUPABASE_ANON_KEY}` },
    })
      .then(r => r.json())
      .then(data => {
        if (data.error || !data.repo) { setNotFound(true); return; }
        const r = data.repo;
        const snaps: { week_of: string; stars: number; momentum_score: number; health_score: number; composite_score: number }[] =
          (r.snapshots ?? []).sort((a: { week_of: string }, b: { week_of: string }) =>
            new Date(a.week_of).getTime() - new Date(b.week_of).getTime()
          );
        const latest = snaps[snaps.length - 1];

        setRepo({
          fullName:           r.name,
          url:                r.url,
          language:           r.language ?? "Unknown",
          stars:              r.stars ?? 0,
          forks:              r.forks ?? 0,
          openIssues:         r.open_issues ?? 0,
          description:        r.github_description ?? "",
          maturity:           r.enrichments?.maturity ?? "Unknown",
          momentum:           Math.round(latest?.momentum_score ?? 0),
          health:             Math.round(latest?.health_score ?? 0),
          composite:          Math.round(latest?.composite_score ?? 0),
          enrichedDescription: r.enrichments?.description ?? r.github_description ?? "",
          useCase:            r.enrichments?.use_case ?? "",
          limitations:        r.enrichments?.limitations ?? "",
          history: snaps.map((s, i) => ({
            week:     `W${i + 1}`,
            stars:    s.stars,
            momentum: Math.round(s.momentum_score),
            health:   Math.round(s.health_score),
          })),
        });
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [resolvedParams.id]);

  if (loading) return (
    <div className="container mx-auto px-4 py-10 space-y-6">
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-10 w-96" />
      <Skeleton className="h-4 w-full max-w-2xl" />
      <div className="flex gap-6 mt-8">
        {[1,2,3].map(i => <Skeleton key={i} className="h-24 w-24 rounded-full" />)}
      </div>
    </div>
  );

  if (notFound || !repo) return (
    <div className="container mx-auto px-4 py-20 text-center space-y-4">
      <h1 className="text-2xl font-bold">Repository not found</h1>
      <Link href="/" className="text-primary hover:underline">← Back to categories</Link>
    </div>
  );

  const maturityCfg = MATURITY_CONFIG[repo.maturity] ?? MATURITY_CONFIG["Unknown"];

  return (
    <div>
      {/* Hero */}
      <div className="border-b border-border/50 bg-linear-to-b from-primary/5 to-transparent">
        <div className="container mx-auto px-4 py-10">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Categories
            </Link>

            <div className="flex flex-col md:flex-row md:items-start gap-6 justify-between">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <Badge className={`text-xs border flex items-center gap-1 ${maturityCfg.color}`}>
                    {maturityCfg.icon} {repo.maturity}
                  </Badge>
                  <Badge className={`text-xs border ${LANG_COLORS[repo.language] ?? "bg-muted text-muted-foreground"}`}>
                    {repo.language}
                  </Badge>
                </div>

                <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight font-mono mb-2">
                  {repo.fullName}
                </h1>
                <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed">{repo.description}</p>

                <div className="flex items-center gap-5 mt-4 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Star className="w-4 h-4 text-yellow-400" />
                    <strong className="text-foreground">{repo.stars.toLocaleString()}</strong> stars
                  </span>
                  <span className="flex items-center gap-1.5">
                    <GitFork className="w-4 h-4" />
                    <strong className="text-foreground">{repo.forks.toLocaleString()}</strong> forks
                  </span>
                  <span className="flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" />
                    <strong className="text-foreground">{repo.openIssues.toLocaleString()}</strong> issues
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-8 shrink-0">
                <ScoreRing value={repo.momentum}  label="Momentum"  color="oklch(0.65 0.22 264)" />
                <ScoreRing value={repo.health}    label="Health"    color="oklch(0.7 0.18 160)" />
                <ScoreRing value={repo.composite} label="Composite" color="oklch(0.7 0.2 30)" />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <a href={repo.url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-foreground text-background text-sm font-medium hover:opacity-80 transition-opacity">
                <ExternalLink className="w-3.5 h-3.5" /> View on GitHub
              </a>
              <Link href="/search"
                className="flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 text-primary text-sm font-medium hover:bg-primary/10 transition-colors">
                <Bot className="w-3.5 h-3.5" /> Find Similar
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 py-10">
        <Tabs defaultValue="trends">
          <TabsList className="mb-8">
            <TabsTrigger value="trends" className="flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" /> Trend History
            </TabsTrigger>
            <TabsTrigger value="insights" className="flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5" /> AI Insights
            </TabsTrigger>
            <TabsTrigger value="scores" className="flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" /> Score Breakdown
            </TabsTrigger>
          </TabsList>

          {/* Trend History */}
          <TabsContent value="trends" className="space-y-6">
            {repo.history.length < 2 ? (
              <div className="p-10 text-center border rounded-xl text-muted-foreground text-sm">
                Only one week of data available — trends will grow as the weekly pipeline runs.
              </div>
            ) : (
              <>
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <Star className="w-4 h-4 text-yellow-400" /> Star Growth
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={220}>
                        <AreaChart data={repo.history} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                          <defs>
                            <linearGradient id="starsGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%"  stopColor="oklch(0.7 0.2 60)"  stopOpacity={0.35} />
                              <stop offset="95%" stopColor="oklch(0.7 0.2 60)"  stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.5 0 0 / 8%)" />
                          <XAxis dataKey="week" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                          <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                            tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                          <Tooltip
                            contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                            formatter={(v) => [(v as number | undefined)?.toLocaleString() ?? "0", "Stars"]}
                          />
                          <Area type="monotone" dataKey="stars" stroke="oklch(0.7 0.2 60)" strokeWidth={2} fill="url(#starsGrad)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </motion.div>

                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <Activity className="w-4 h-4 text-primary" /> Momentum vs Health
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={repo.history} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.5 0 0 / 8%)" />
                          <XAxis dataKey="week" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                          <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} domain={[0, 100]} />
                          <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                          <Bar dataKey="momentum" name="Momentum" fill="oklch(0.65 0.22 264 / 80%)" radius={[3,3,0,0]} />
                          <Bar dataKey="health"   name="Health"   fill="oklch(0.7 0.18 160 / 80%)"  radius={[3,3,0,0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </motion.div>
              </>
            )}
          </TabsContent>

          {/* AI Insights */}
          <TabsContent value="insights">
            <motion.div className="space-y-4" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2 text-primary">
                    <Bot className="w-4 h-4" /> AI-Generated Summary
                    <Badge variant="outline" className="ml-auto text-[10px] font-mono border-primary/30 text-primary">
                      <Zap className="w-2.5 h-2.5 mr-1" />llama-3.2-3b · Groq
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed">{repo.enrichedDescription}</p>
                </CardContent>
              </Card>

              <div className="grid md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-500" /> Primary Use Case
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground leading-relaxed">{repo.useCase || "—"}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-500" /> Known Limitations
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground leading-relaxed">{repo.limitations || "—"}</p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Shield className="w-4 h-4 text-primary" /> Repository Metadata
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <dl className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    {[
                      { label: "Language",    value: repo.language, icon: <GitCommit className="w-3.5 h-3.5" /> },
                      { label: "Stars",       value: repo.stars.toLocaleString(), icon: <Star className="w-3.5 h-3.5 text-yellow-400" /> },
                      { label: "Forks",       value: repo.forks.toLocaleString(), icon: <GitFork className="w-3.5 h-3.5" /> },
                      { label: "Open Issues", value: repo.openIssues.toLocaleString(), icon: <AlertCircle className="w-3.5 h-3.5" /> },
                    ].map((item) => (
                      <div key={item.label} className="p-3 rounded-lg bg-muted/50">
                        <dt className="text-xs text-muted-foreground flex items-center gap-1 mb-1">{item.icon} {item.label}</dt>
                        <dd className="font-semibold">{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>

          {/* Score Breakdown */}
          <TabsContent value="scores">
            <motion.div className="space-y-4" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Score Formula</CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="text-xs font-mono bg-muted p-4 rounded-lg overflow-x-auto leading-relaxed">
{`momentum  = (stars_this_week / total_stars) × age_factor × 1000
health    = fork_ratio(35%) + star_magnitude(40%) + issue_activity(25%)
composite = (momentum × 0.45) + (health × 0.55)`}
                  </pre>
                </CardContent>
              </Card>

              <div className="grid md:grid-cols-3 gap-4">
                {[
                  { label: "Momentum Score", value: repo.momentum,  desc: "How fast this repo is growing relative to its size.", color: "oklch(0.65 0.22 264)" },
                  { label: "Health Score",   value: repo.health,    desc: "Fork ratio, star magnitude, and issue activity signals.", color: "oklch(0.7 0.18 160)" },
                  { label: "Composite",      value: repo.composite, desc: "Weighted blend: 45% momentum + 55% health.", color: "oklch(0.7 0.2 30)" },
                ].map((item) => (
                  <Card key={item.label}>
                    <CardContent className="pt-6 pb-6 text-center">
                      <div className="flex justify-center mb-4">
                        <ScoreRing value={item.value} label={item.label} color={item.color} />
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <Card className="border-amber-500/20 bg-amber-500/5">
                <CardContent className="pt-4 pb-4 flex gap-3 items-start text-xs text-amber-600 dark:text-amber-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  Scores are calculated server-side using pure SQL — no LLM involved. The LLM only handles
                  repo enrichment (descriptions, use cases) and search reranking. All scoring is deterministic and auditable.
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
