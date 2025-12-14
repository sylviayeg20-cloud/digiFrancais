"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button, Card, CardBody, CardHeader, Input, Badge } from "@/components/ui";

export default function Review() {
  const [queue, setQueue] = useState<any[]>([]);
  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState("");

  async function load() {
    const res = await fetch("/api/review/next?limit=20");
    const json = await res.json();
    setQueue(json.items ?? []);
    setIdx(0);
    setAnswer("");
  }

  useEffect(() => { load(); }, []);

  const current = queue[idx];

  async function grade(correct: boolean) {
    if (!current) return;
    await fetch("/api/review/grade", {
      method: "POST",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify({
        vocabItemId: current.vocabItem.id,
        result: correct ? "correct" : "incorrect",
        confidence: 3,
        responseMs: 0,
        promptType: current.promptType,
      })
    });
    setIdx(i => i + 1);
    setAnswer("");
  }

  return (
    <AppShell>
      <Card>
        <CardHeader title="Review" subtitle="Spaced repetition session" right={<Button variant="secondary" onClick={load}>Refresh</Button>} />
        <CardBody className="space-y-4">
          {!current ? (
            <div className="text-sm text-zinc-600">No items due right now 🎉</div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <Badge>{idx+1}/{queue.length}</Badge>
                <Badge>Mode: {current.promptType}</Badge>
                <Badge>Bucket: {current.vocabItem.bucket}</Badge>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
                <div className="text-sm text-zinc-600">French</div>
                <div className="mt-1 text-2xl font-semibold">{current.vocabItem.french}</div>
                {current.vocabItem.english ? <div className="mt-2 text-sm text-zinc-700">Hint: {current.vocabItem.english}</div> : null}
              </div>

              <div>
                <div className="text-sm font-medium">Your answer</div>
                <Input value={answer} onChange={(e)=>setAnswer(e.target.value)} placeholder="Type recall / translation..." />
              </div>

              <div className="flex gap-2">
                <Button variant="secondary" onClick={()=>grade(false)}>Incorrect</Button>
                <Button onClick={()=>grade(true)}>Correct</Button>
              </div>

              <div className="text-xs text-zinc-500">
                Self-grading works well for early pilots. Add automatic checking later if needed.
              </div>
            </>
          )}
        </CardBody>
      </Card>
    </AppShell>
  );
}
