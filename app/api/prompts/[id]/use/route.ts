import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const Body = z.object({
  conversationTitle: z.string().min(1).max(80),
  bucket: z.enum(["beginner", "intermediate", "expert"]),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST", issues: parsed.error.issues }, { status: 400 });

  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const promptId = params.id;

  const { data: convo, error: cErr } = await supabase.from("conversations").insert({
    user_id: user.id,
    title: parsed.data.conversationTitle,
    bucket: parsed.data.bucket,
    topic: null,
    prompt_id: promptId,
  }).select("id").single();

  if (cErr) return NextResponse.json({ error: "DB_ERROR", details: cErr.message }, { status: 500 });

  await supabase.from("prompt_uses").insert({ prompt_id: promptId, user_id: user.id, conversation_id: convo.id });

  return NextResponse.json({ conversationId: convo.id }, { status: 201 });
}
