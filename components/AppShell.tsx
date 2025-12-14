"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { Button } from "@/components/ui";

export function AppShell({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => supabaseBrowser(), []);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, [supabase]);

  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <Link href="/dashboard" className="text-sm font-semibold">DigiFrançais</Link>
          <div className="flex items-center gap-3">
            {email ? <div className="text-xs text-zinc-600">{email}</div> : null}
            <Button variant="secondary" onClick={signOut}>Sign out</Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-6 py-6 md:grid-cols-[220px,1fr]">
        <nav className="rounded-2xl border border-zinc-200 bg-white p-3">
          <div className="space-y-1 text-sm">
            <Link className="block rounded-xl px-3 py-2 hover:bg-zinc-50" href="/dashboard">Dashboard</Link>
            <Link className="block rounded-xl px-3 py-2 hover:bg-zinc-50" href="/practice">Practice</Link>
            <Link className="block rounded-xl px-3 py-2 hover:bg-zinc-50" href="/vocab">Vocabulary</Link>
            <Link className="block rounded-xl px-3 py-2 hover:bg-zinc-50" href="/review">Review</Link>
            <Link className="block rounded-xl px-3 py-2 hover:bg-zinc-50" href="/prompts">Prompts</Link>
            <Link className="block rounded-xl px-3 py-2 hover:bg-zinc-50" href="/admin">Admin</Link>
          </div>
        </nav>

        <main>{children}</main>
      </div>
    </div>
  );
}
