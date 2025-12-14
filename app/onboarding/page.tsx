"use client";

import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { Button, Card, CardBody, CardHeader, Badge } from "@/components/ui";

type Bucket = "beginner" | "intermediate" | "expert";

export default function OnboardingPage() {
  const supabase = useMemo(() => supabaseBrowser(), []);
  const [bucket, setBucket] = useState<Bucket>("beginner");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) window.location.href = "/login?next=/onboarding";
    });
  }, [supabase]);

  async function complete() {
    setErr(null);
    setLoading(true);
    try {
      const res = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type":"application/json" },
        body: JSON.stringify({ consent, selfBucket: bucket, placementBucket: null, method: "balanced" })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Failed");
      window.location.href = "/dashboard";
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <Card>
        <CardHeader title="Onboarding" subtitle="Consent + bucket selection (research instrumentation)" />
        <CardBody className="space-y-6">
          <div>
            <div className="text-sm font-medium">Choose your bucket</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["beginner","intermediate","expert"] as Bucket[]).map(b => (
                <button key={b} onClick={() => setBucket(b)}
                  className={`rounded-xl border px-4 py-2 text-sm ${bucket===b ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white hover:bg-zinc-50"}`}>
                  {b[0].toUpperCase()+b.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
            <div className="text-sm font-semibold">Automatic assignment</div>
            <div className="mt-1 text-sm text-zinc-600">
              Within your bucket, you’ll be assigned to a <b>balanced 2×2</b> study condition.
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge>Pronunciation: ON/OFF</Badge>
              <Badge>Prompts: ON/OFF</Badge>
              <Badge>Bucket: {bucket}</Badge>
            </div>
          </div>

          <label className="flex items-start gap-3">
            <input type="checkbox" checked={consent} onChange={(e)=>setConsent(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-zinc-300" />
            <span className="text-sm text-zinc-700">
              I consent to participate and allow my anonymized interaction data to be recorded for research.
            </span>
          </label>

          {err ? <div className="text-sm text-red-600">{err}</div> : null}

          <Button onClick={complete} disabled={!consent || loading} className="w-full">
            {loading ? "Setting up..." : "Continue"}
          </Button>
        </CardBody>
      </Card>
    </main>
  );
}
