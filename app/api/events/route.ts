import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const Body = z.object({
  sessionId: z.string().uuid().nullable().optional(),
  name: z.string().min(1).max(60),
  payload: z.record(z.any()).default({}),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST", issues: parsed.error.issues }, { status: 400 });

  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const { error: eErr } = await supabase.from("event_log").insert({
    user_id: user.id,
    session_id: parsed.data.sessionId ?? null,
    event_name: parsed.data.name,
    payload: parsed.data.payload,
  });

  if (eErr) return NextResponse.json({ error: "DB_ERROR", details: eErr.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
