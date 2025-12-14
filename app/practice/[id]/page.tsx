"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { Button, Card, CardBody, CardHeader, Input, Badge } from "@/components/ui";

type Msg = { id: string; role: "user"|"assistant"; text: string | null; createdAt: string };

export default function PracticeChat() {
  const params = useParams<{ id: string }>();
  const conversationId = params.id;

  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [flags, setFlags] = useState<{ pronunciationEnabled: boolean; promptsEnabled: boolean } | null>(null);
  const [pron, setPron] = useState<any>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, pron]);

  async function send() {
    if (!text.trim()) return;
    const res = await fetch("/api/chat/send", {
      method: "POST",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify({ conversationId, inputMode: "text", text, audioUrl: null, clientMessageId: `c_${Date.now()}` })
    });
    const json = await res.json();
    if (!res.ok) return;

    setFlags(json.flags);
    setPron(json.pronunciation ?? null);

    setMessages(prev => [
      ...prev,
      { id: json.userMessage.id, role: "user", text: json.userMessage.text, createdAt: json.userMessage.createdAt },
      { id: json.assistantMessage.id, role: "assistant", text: json.assistantMessage.text, createdAt: json.assistantMessage.createdAt },
    ]);
    setText("");
  }

  return (
    <AppShell>
      <div className="grid gap-4 lg:grid-cols-[1fr,360px]">
        <Card className="min-h-[70vh]">
          <CardHeader
            title="Conversation"
            subtitle="Chat (AI is stubbed — replace generator in /api/chat/send)"
            right={flags ? (
              <div className="flex gap-2">
                <Badge>Pron: {flags.pronunciationEnabled ? "ON" : "OFF"}</Badge>
                <Badge>Prompts: {flags.promptsEnabled ? "ON" : "OFF"}</Badge>
              </div>
            ) : null}
          />
          <CardBody className="flex h-[70vh] flex-col">
            <div className="flex-1 space-y-3 overflow-auto pr-2">
              {messages.length === 0 ? <div className="text-sm text-zinc-600">Send a message to start.</div> : null}
              {messages.map(m => (
                <div key={m.id} className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${m.role==="user" ? "ml-auto bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-900"}`}>
                  {m.text}
                </div>
              ))}
              <div ref={bottomRef} />
            </div>

            <div className="mt-4 flex gap-2">
              <Input value={text} onChange={(e)=>setText(e.target.value)} placeholder="Type in French..." />
              <Button onClick={send}>Send</Button>
            </div>

            <div className="mt-2 text-xs text-zinc-500">
              Voice UI is intentionally left out in this scaffold, but the backend supports audio URLs.
            </div>
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Pronunciation Feedback" subtitle="Shows after voice turns if enabled" />
            <CardBody>
              {!pron ? <div className="text-sm text-zinc-600">No feedback yet.</div> : (
                <div className="space-y-3">
                  <div className="text-3xl font-semibold">{pron.overallScore}/100</div>
                  <div>
                    <div className="text-sm font-semibold">Strengths</div>
                    <ul className="mt-1 list-disc pl-5 text-sm text-zinc-700">
                      {(pron.strengths ?? []).map((s: string, i: number) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                  <div>
                    <div className="text-sm font-semibold">Improvements</div>
                    <ul className="mt-1 list-disc pl-5 text-sm text-zinc-700">
                      {(pron.improvements ?? []).map((s: string, i: number) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                  {pron.coachTip ? <div className="rounded-xl bg-zinc-50 p-3 text-sm"><b>Coach tip:</b> {pron.coachTip}</div> : null}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
