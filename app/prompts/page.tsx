"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button, Card, CardBody, CardHeader, Input, Badge } from "@/components/ui";

export default function Prompts() {
  const [q, setQ] = useState("");
  const [bucket, setBucket] = useState("beginner");
  const [sort, setSort] = useState("recent");
  const [prompts, setPrompts] = useState<any[]>([]);

  async function load() {
    const res = await fetch(`/api/prompts?sort=${sort}&bucket=${bucket}&q=${encodeURIComponent(q)}&page=1&pageSize=20`);
    const json = await res.json();
    setPrompts(json.prompts ?? []);
  }

  useEffect(() => { load(); }, [bucket, sort]);

  return (
    <AppShell>
      <div className="space-y-4">
        <Card>
          <CardHeader title="Prompt Library" subtitle="Browse, like, and start guided conversations" />
          <CardBody className="flex flex-wrap items-end gap-3">
            <div className="w-full md:w-72">
              <div className="text-sm font-medium">Search</div>
              <Input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="e.g., travel" />
            </div>
            <div>
              <div className="text-sm font-medium">Bucket</div>
              <div className="mt-2 flex gap-2">
                {["beginner","intermediate","expert"].map(b => (
                  <button key={b} onClick={()=>setBucket(b)}
                    className={`rounded-xl border px-3 py-2 text-sm ${bucket===b ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 hover:bg-zinc-50"}`}>
                    {b}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-sm font-medium">Sort</div>
              <div className="mt-2 flex gap-2">
                {["recent","popular","trending"].map(s => (
                  <button key={s} onClick={()=>setSort(s)}
                    className={`rounded-xl border px-3 py-2 text-sm ${sort===s ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 hover:bg-zinc-50"}`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <Button onClick={load}>Search</Button>
          </CardBody>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {prompts.map(p => (
            <Card key={p.id}>
              <CardHeader title={p.title} subtitle={p.description ?? ""} right={<Badge>{p.bucket ?? "all"}</Badge>} />
              <CardBody className="space-y-3">
                <div className="text-sm text-zinc-700">{p.bodyPreview}</div>
                <div className="flex items-center justify-between">
                  <div className="text-xs text-zinc-600">❤ {p.likeCount} • ▶ {p.useCount}</div>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={async ()=>{
                      const res = await fetch(`/api/prompts/${p.id}/like`, { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ like: !p.viewerHasLiked })});
                      const json = await res.json();
                      p.viewerHasLiked = json.liked; p.likeCount = json.likeCount;
                      setPrompts([...prompts]);
                    }}>
                      {p.viewerHasLiked ? "Liked" : "Like"}
                    </Button>
                    <Button onClick={async ()=>{
                      const res = await fetch(`/api/prompts/${p.id}/use`, { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ conversationTitle: p.title, bucket })});
                      const json = await res.json();
                      if (res.ok) window.location.href = `/practice/${json.conversationId}`;
                    }}>
                      Use
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
