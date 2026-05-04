"use client";

import { useState, useEffect } from "react";
import { motion, type Variants } from "framer-motion";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Star, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import categoriesData from "../../../../categories.json";
import { use } from "react";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

interface Repo {
  id: string;
  name: string;
  url: string;
  stars: number;
  language: string;
  enrichments: { description: string; maturity: string } | null;
  latest_snapshot: { composite_score: number; momentum_score: number } | null;
}

const LANG_COLORS: Record<string, string> = {
  Python:     "bg-blue-500/10 text-blue-400 border-blue-500/20",
  Rust:       "bg-orange-500/10 text-orange-400 border-orange-500/20",
  Go:         "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  TypeScript: "bg-blue-600/10 text-blue-300 border-blue-600/20",
  JavaScript: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
};

const CATEGORY_GRADIENTS: Record<string, string> = {
  databases:        "from-blue-500/15 via-transparent to-transparent",
  devops:           "from-slate-500/15 via-transparent to-transparent",
  ai_ml:            "from-purple-500/15 via-transparent to-transparent",
  backend:          "from-orange-500/15 via-transparent to-transparent",
  frontend:         "from-pink-500/15 via-transparent to-transparent",
  messaging:        "from-yellow-500/15 via-transparent to-transparent",
  security:         "from-red-500/15 via-transparent to-transparent",
  developer_tools:  "from-teal-500/15 via-transparent to-transparent",
  data_engineering: "from-indigo-500/15 via-transparent to-transparent",
  cms_content:      "from-green-500/15 via-transparent to-transparent",
  networking:       "from-cyan-500/15 via-transparent to-transparent",
  testing:          "from-rose-500/15 via-transparent to-transparent",
};

export default function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const parent = categoriesData.categories.find((c) => c.id === resolvedParams.id);

  const [repos, setRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!resolvedParams.id) return;
    fetch(`${SUPABASE_URL}/functions/v1/api_repos?category_id=${resolvedParams.id}&sort=composite&limit=20`, {
      headers: { "Authorization": `Bearer ${SUPABASE_ANON_KEY}` },
    })
      .then(r => r.json())
      .then(d => setRepos(d.repos ?? []))
      .catch(() => setRepos([]))
      .finally(() => setLoading(false));
  }, [resolvedParams.id]);

  if (!parent) return (
    <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">
      Category not found
    </div>
  );

  const gradient = CATEGORY_GRADIENTS[parent.id] ?? "from-primary/15 via-transparent to-transparent";

  return (
    <div>
      {/* Hero */}
      <div className={`bg-linear-to-b ${gradient} border-b border-border/50`}>
        <div className="container mx-auto px-4 py-12">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
              <ArrowLeft className="w-3.5 h-3.5" /> All Categories
            </Link>
            <div className="flex items-start gap-4">
              <div className="text-5xl">{(parent as { icon?: string }).icon}</div>
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight">{parent.label}</h1>
                <p className="text-muted-foreground mt-2 max-w-2xl">{parent.description}</p>
                <div className="flex gap-3 mt-4">
                  <Badge variant="secondary">{parent.children?.length} subcategories</Badge>
                  <Badge variant="outline" className="text-primary border-primary/30">
                    {loading ? "Loading repos…" : `${repos.length} repos indexed`}
                  </Badge>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-10 space-y-10">
        {/* Top Repos */}
        <section>
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
            <Star className="w-4 h-4 text-primary" /> Top Repositories
          </h2>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-16 rounded-xl border bg-muted/40 animate-pulse" />
              ))}
            </div>
          ) : repos.length === 0 ? (
            <div className="p-10 text-center border rounded-xl text-muted-foreground">
              No repositories indexed yet — run the seed script to populate this category.
            </div>
          ) : (
            <div className="space-y-3">
              {repos.map((repo, i) => {
                const momentum = Math.round(repo.latest_snapshot?.momentum_score ?? 0);
                const composite = Math.round(repo.latest_snapshot?.composite_score ?? 0);
                return (
                  <motion.div
                    key={repo.id}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.06 }}
                  >
                    <Link href={`/repo/${repo.id}`}>
                      <Card className="group cursor-pointer hover:shadow-md transition-shadow">
                        <CardContent className="p-4 flex items-center gap-4">
                          <span className="text-lg font-black text-muted-foreground/25 w-6 font-mono">{i + 1}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold font-mono group-hover:text-primary transition-colors">{repo.name}</p>
                            <p className="text-xs text-muted-foreground mt-0.5 truncate">
                              {repo.enrichments?.description}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            {repo.language && (
                              <Badge className={`text-xs border ${LANG_COLORS[repo.language] ?? "bg-muted text-muted-foreground"}`}>
                                {repo.language}
                              </Badge>
                            )}
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Star className="w-3 h-3" />{repo.stars?.toLocaleString()}
                            </span>
                            {repo.latest_snapshot && (
                              <div className="w-20 hidden sm:block">
                                <div className="flex justify-between text-[10px] mb-1">
                                  <span className="text-muted-foreground">score</span>
                                  <span className="font-bold text-primary">{composite}</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                                  <motion.div
                                    className="h-full rounded-full bg-primary"
                                    initial={{ width: 0 }}
                                    whileInView={{ width: `${Math.min(composite, 100)}%` }}
                                    viewport={{ once: true }}
                                    transition={{ duration: 0.8, ease: "easeOut", delay: i * 0.1 }}
                                  />
                                </div>
                              </div>
                            )}
                            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          )}
        </section>

        {/* Subcategories */}
        {parent.children && parent.children.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Tag className="w-4 h-4 text-primary" /> Subcategories
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {parent.children.map((child, i) => (
                <motion.div
                  key={child.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Link href={`/category/${child.id}`}>
                    <div className="p-3 rounded-xl border hover:border-primary/40 hover:bg-accent transition-all cursor-pointer group">
                      <p className="text-sm font-medium group-hover:text-primary transition-colors">{child.label}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{child.description}</p>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
