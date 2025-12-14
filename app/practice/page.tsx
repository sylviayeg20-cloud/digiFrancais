"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Button, Card, CardBody, CardHeader, Input } from "@/components/ui";

type Bucket = "beginner" | "intermediate" | "expert";

export default function PracticeList() {
  const [convos, setConvos] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [bucket, setBucket] = useState<Bucket>("beginner");
  const [topic, setTopic] = useState("");

  async function refresh() {
    const res = await fetch("/api/conversations");
    const json = await res.json();
    setConvos(json.conversations ?? []);
  }

  useEffect(() => { refresh(); }, []);

  async function create() {
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify({ title: title || "New Conversation", bucket, topic: topic || null, promptId: null }),
    });
    const json = await res.json();
    if (res.ok) window.location.href = `/practice/${json.conversation.id}`;
  }

  return (
    <AppShell>
      <Card>
        <CardHeader title="Practice" subtitle="Your conversations" right={<Button onClick={()=>setOpen(true)}>New</Button>} />
        <CardBody className="space-y-2">
          {convos.length === 0 ? (
            <div className="text-sm text-zinc-600">No conversations yet.</div>
          ) : convos.map(c => (
            <Link key={c.id} href={`/practice/${c.id}`} className="block rounded-xl border border-zinc-200 p-3 hover:bg-zinc-50">
              <div className="text-sm font-semibold">{c.title}</div>
              <div className="text-xs text-zinc-600">Bucket: {c.bucket}</div>
            </Link>
          ))}
        </CardBody>
      </Card>

      {open ? (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/30 p-6">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <div className="text-base font-semibold">New conversation</div>
            <div className="mt-4 space-y-3">
              <div>
                <div className="text-sm font-medium">Title</div>
                <Input value={title} onChange={(e)=>setTitle(e.target.value)} placeholder="e.g., At the market" />
              </div>
              <div>
                <div className="text-sm font-medium">Bucket</div>
                <div className="mt-2 flex gap-2">
                  {(["beginner","intermediate","expert"] as Bucket[]).map(b => (
                    <button key={b} onClick={()=>setBucket(b)}
                      className={`rounded-xl border px-3 py-2 text-sm ${bucket===b ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 hover:bg-zinc-50"}`}>
                      {b}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-sm font-medium">Topic (optional)</div>
                <Input value={topic} onChange={(e)=>setTopic(e.target.value)} placeholder="Optional topic focus" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={()=>setOpen(false)}>Cancel</Button>
                <Button onClick={create}>Create</Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
