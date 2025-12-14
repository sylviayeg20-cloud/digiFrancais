"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { Button, Card, CardBody, CardHeader, Input } from "@/components/ui";

export default function LoginPage() {
  const supabase = useMemo(() => supabaseBrowser(), []);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const next = useSearchParams().get("next") ?? "/onboarding";

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) window.location.href = next;
    });
  }, [supabase, next]);

  async function sendLink() {
    setErr(null);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}${next}` },
    });
    if (error) setErr(error.message);
    else setSent(true);
  }

  return (
    <main className="mx-auto max-w-lg px-6 py-16">
      <Card>
        <CardHeader title="Sign in" subtitle="Email magic link (fastest thesis setup)" />
        <CardBody className="space-y-3">
          <label className="text-sm font-medium">Email</label>
          <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          <Button onClick={sendLink} disabled={!email || sent} className="w-full">
            {sent ? "Link sent — check your email" : "Send magic link"}
          </Button>
          {err ? <div className="text-sm text-red-600">{err}</div> : null}
          <div className="pt-2">
            <Link className="text-sm text-zinc-700 underline" href="/">Back</Link>
          </div>
        </CardBody>
      </Card>
    </main>
  );
}
