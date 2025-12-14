"use client";

import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button, Card, CardBody, CardHeader, Input } from "@/components/ui";

export default function Vocab() {
  const [french, setFrench] = useState("");
  const [english, setEnglish] = useState("");
  const [bucket, setBucket] = useState<"beginner"|"intermediate"|"expert">("beginner");
  const [status, setStatus] = useState<string | null>(null);

  async function save() {
    setStatus(null);
    const res = await fetch("/api/vocab/save", {
      method: "POST",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify({ french, english: english || null, example: null, bucket, sourceMessageId: null })
    });
    if (res.ok) {
      setFrench(""); setEnglish("");
      setStatus("Saved ✅");
    } else {
      const json = await res.json();
      setStatus(`Error: ${json?.error ?? "Failed"}`);
    }
  }

  return (
    <AppShell>
      <Card>
        <CardHeader title="Vocabulary" subtitle="Save a phrase (list UI is optional to add next)" />
        <CardBody className="space-y-4">
          <div>
            <div className="text-sm font-medium">French</div>
            <Input value={french} onChange={(e)=>setFrench(e.target.value)} placeholder="e.g., Je voudrais un café." />
          </div>
          <div>
            <div className="text-sm font-medium">English (optional)</div>
            <Input value={english} onChange={(e)=>setEnglish(e.target.value)} placeholder="I would like a coffee." />
          </div>
          <div>
            <div className="text-sm font-medium">Bucket</div>
            <div className="mt-2 flex gap-2">
              {(["beginner","intermediate","expert"] as const).map(b => (
                <button key={b} onClick={()=>setBucket(b)}
                  className={`rounded-xl border px-3 py-2 text-sm ${bucket===b ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 hover:bg-zinc-50"}`}>
                  {b}
                </button>
              ))}
            </div>
          </div>
          <Button onClick={save} disabled={!french.trim()}>Save</Button>
          {status ? <div className="text-sm text-zinc-700">{status}</div> : null}
        </CardBody>
      </Card>
    </AppShell>
  );
}
