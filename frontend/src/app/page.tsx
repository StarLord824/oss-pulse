"use client";

import Link from "next/link";
import { motion, type Variants } from "framer-motion";
import { useEffect, useState } from "react";
import {
  Database, Settings, Bot, Pen, Layout, Mail,
  Shield, Wrench, BarChart, FileText, Globe, TestTube2,
  ArrowRight, TrendingUp, Zap, Star,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import categoriesData from "../../categories.json";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const ICONS: Record<string, React.ReactNode> = {
  databases:        <Database className="w-6 h-6" />,
  devops:           <Settings className="w-6 h-6" />,
  ai_ml:            <Bot className="w-6 h-6" />,
  backend:          <Pen className="w-6 h-6" />,
  frontend:         <Layout className="w-6 h-6" />,
  messaging:        <Mail className="w-6 h-6" />,
  security:         <Shield className="w-6 h-6" />,
  developer_tools:  <Wrench className="w-6 h-6" />,
  data_engineering: <BarChart className="w-6 h-6" />,
  cms_content:      <FileText className="w-6 h-6" />,
  networking:       <Globe className="w-6 h-6" />,
  testing:          <TestTube2 className="w-6 h-6" />,
};

const COLORS: Record<string, string> = {
  databases:        "from-blue-500/20 to-cyan-500/20 border-blue-500/30 text-blue-500",
  devops:           "from-slate-500/20 to-zinc-500/20 border-slate-400/30 text-slate-400",
  ai_ml:            "from-purple-500/20 to-violet-500/20 border-purple-500/30 text-purple-400",
  backend:          "from-orange-500/20 to-amber-500/20 border-orange-500/30 text-orange-400",
  frontend:         "from-pink-500/20 to-rose-500/20 border-pink-500/30 text-pink-400",
  messaging:        "from-yellow-500/20 to-amber-400/20 border-yellow-500/30 text-yellow-400",
  security:         "from-red-500/20 to-rose-600/20 border-red-500/30 text-red-400",
  developer_tools:  "from-teal-500/20 to-emerald-500/20 border-teal-500/30 text-teal-400",
  data_engineering: "from-indigo-500/20 to-blue-600/20 border-indigo-500/30 text-indigo-400",
  cms_content:      "from-green-500/20 to-emerald-600/20 border-green-500/30 text-green-400",
  networking:       "from-cyan-500/20 to-sky-500/20 border-cyan-500/30 text-cyan-400",
  testing:          "from-rose-500/20 to-pink-600/20 border-rose-500/30 text-rose-400",
};

const STATS = [
  { label: "Repositories Tracked", value: "52", icon: <Star className="w-4 h-4" /> },
  { label: "Categories", value: "89", icon: <Layout className="w-4 h-4" /> },
  { label: "Snapshots / Week", value: "52+", icon: <TrendingUp className="w-4 h-4" /> },
  { label: "LLM Cost / Month", value: "$0", icon: <Zap className="w-4 h-4" /> },
];

const containerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
};

interface TrendingRepo {
  id: string;
  name: string;
  stars: number;
  language: string;
  latest_snapshot: { composite_score: number; momentum_score: number } | null;
}

export default function Home() {
  const parents = categoriesData.categories;
  const [trending, setTrending] = useState<TrendingRepo[]>([]);

  useEffect(() => {
    fetch(`${SUPABASE_URL}/functions/v1/api_repos?sort=composite&limit=3`, {
      headers: { "Authorization": `Bearer ${SUPABASE_ANON_KEY}` },
    })
      .then(r => r.json())
      .then(d => setTrending(d.repos ?? []))
      .catch(() => {});
  }, []);

  return (
    <div>
      {/* ─── Hero ─── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border))_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border))_1px,transparent_1px)] bg-size-[40px_40px] opacity-30" />
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -top-20 right-10 w-72 h-72 rounded-full bg-purple-500/10 blur-3xl" />

        <div className="relative container mx-auto px-4 pt-24 pb-20 text-center">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20 mb-6">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
              </span>
              Live · Updated Daily via GitHub API
            </div>
          </motion.div>

          <motion.h1
            className="text-5xl md:text-7xl font-extrabold tracking-tight leading-tight mb-6"
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}
          >
            Find the right open source tool{" "}
            <br className="hidden md:block" />
            <span className="gradient-text">before everyone else does.</span>
          </motion.h1>

          <motion.p
            className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10"
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.2 }}
          >
            OSS Pulse scores 52+ repositories by <strong className="text-foreground">real momentum</strong> — not
            just stars. Powered by a 8B-parameter LLM on Groq&apos;s free tier.
          </motion.p>

          <motion.div
            className="flex flex-col sm:flex-row items-center justify-center gap-3"
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.3 }}
          >
            <Link href="/search" className="flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-all glow-primary text-sm">
              <Bot className="w-4 h-4" />
              Try AI Search
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/trends" className="flex items-center gap-2 px-6 py-3 rounded-full border border-border bg-card font-semibold hover:bg-accent transition-all text-sm">
              <TrendingUp className="w-4 h-4" />
              View Trends
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ─── Stats ─── */}
      <section className="container mx-auto px-4 pb-12">
        <motion.div
          className="grid grid-cols-2 md:grid-cols-4 gap-4"
          variants={containerVariants} initial="hidden" whileInView="visible" viewport={{ once: true }}
        >
          {STATS.map((stat) => (
            <motion.div key={stat.label} variants={itemVariants}>
              <Card className="text-center py-6 card-hover">
                <div className="flex justify-center mb-2 text-primary">{stat.icon}</div>
                <div className="text-2xl font-bold">{stat.value}</div>
                <div className="text-xs text-muted-foreground mt-1">{stat.label}</div>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* ─── Trending now ─── */}
      <section className="container mx-auto px-4 pb-16">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Top Repos Right Now
          </h2>
          <Link href="/trends" className="text-sm text-primary hover:underline flex items-center gap-1">
            See all <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {trending.length > 0 ? trending.map((repo, i) => (
            <motion.div
              key={repo.id}
              initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }} transition={{ delay: i * 0.1 }}
            >
              <Link href={`/repo/${repo.id}`}>
                <Card className="card-hover cursor-pointer group">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-sm font-mono group-hover:text-primary transition-colors">{repo.name}</CardTitle>
                        <div className="flex gap-2 mt-2">
                          {repo.language && <Badge variant="secondary" className="text-xs">{repo.language}</Badge>}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity mt-1" />
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex items-center gap-4 text-sm">
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <Star className="w-3.5 h-3.5" />
                        {repo.stars?.toLocaleString()}
                      </span>
                      <span className="flex items-center gap-1 text-primary font-medium">
                        <Zap className="w-3.5 h-3.5" />
                        score {Math.round(repo.latest_snapshot?.composite_score ?? 0)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          )) : [1, 2, 3].map(i => (
            <div key={i} className="h-28 rounded-xl border bg-muted/40 animate-pulse" />
          ))}
        </div>
      </section>

      {/* ─── Categories ─── */}
      <section className="container mx-auto px-4 pb-24">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold">Explore by Category</h2>
            <p className="text-muted-foreground text-sm mt-1">12 parent categories · 89 subcategories · 52+ repos</p>
          </div>
        </div>

        <motion.div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
          variants={containerVariants} initial="hidden" whileInView="visible"
          viewport={{ once: true, margin: "-50px" }}
        >
          {parents.map((cat) => {
            const colorClass = COLORS[cat.id] ?? "from-primary/10 to-primary/5 border-primary/20 text-primary";
            const [from, to, borderCls, textCls] = colorClass.split(" ");
            return (
              <motion.div key={cat.id} variants={itemVariants}>
                <Link href={`/category/${cat.id}`}>
                  <Card className={`h-full card-hover cursor-pointer group border bg-linear-to-br ${from} ${to} border-opacity-50`}>
                    <CardHeader className="pb-3">
                      <div className={`inline-flex p-2 rounded-lg bg-linear-to-br ${from} ${to} mb-3 w-fit border ${borderCls} ${textCls}`}>
                        {ICONS[cat.id]}
                      </div>
                      <CardTitle className="text-base group-hover:text-primary transition-colors">
                        {cat.label}
                      </CardTitle>
                      <CardDescription className="text-xs line-clamp-2 leading-relaxed">
                        {cat.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0 flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">
                        {cat.children?.length ?? 0} subcategories
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-all group-hover:translate-x-0.5" />
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      {/* ─── CTA: How it works ─── */}
      <section className="border-t border-border/50">
        <div className="container mx-auto px-4 py-20 text-center">
          <h2 className="text-3xl font-bold mb-4">Weak model. Strong engineering.</h2>
          <p className="text-muted-foreground max-w-xl mx-auto mb-10">
            The LLM never does math. SQL handles scoring. pgvector handles retrieval.
            The 8B model&apos;s only job: read 10 candidates and rank them.
          </p>
          <div className="grid md:grid-cols-3 gap-6 max-w-3xl mx-auto text-left">
            {[
              { step: "01", title: "GitHub API fetches stats", body: "Stars, forks, commits, issues — raw data, no LLM." },
              { step: "02", title: "pgvector retrieves candidates", body: "Your query is embedded; the top 10 nearest repos are pulled." },
              { step: "03", title: "Llama 3.1 8B reranks", body: "The model reads 10 options and returns a ranked explanation." },
            ].map((item) => (
              <div key={item.step} className="flex gap-4 items-start">
                <span className="text-4xl font-black text-primary/20 font-mono leading-none">{item.step}</span>
                <div>
                  <h3 className="font-semibold mb-1">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
