import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const Create = z.object({
  title: z.string().min(1).max(80),
  bucket: z.enum(["beginner", "intermediate", "expert"]),
  topic: z.string().max(120).nullable().optional(),
  promptId: z.string().uuid().nullable().optional(),
});

export async function POST(req: Request) {
  const parsed = Create.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST", issues: parsed.error.issues }, { status: 400 });

  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const { title, bucket, topic, promptId } = parsed.data;

  const { data, error: dbErr } = await supabase
    .from("conversations")
    .insert({
      user_id: user.id,
      title,
      bucket,
      topic: topic ?? null,
      prompt_id: promptId ?? null,
    })
    .select("*")
    .single();

  if (dbErr) return NextResponse.json({ error: "DB_ERROR", details: dbErr.message }, { status: 500 });

  return NextResponse.json({
    conversation: {
      id: data.id,
      title: data.title,
      bucket: data.bucket,
      topic: data.topic,
      promptId: data.prompt_id,
      createdAt: data.created_at,
      lastMessageAt: data.last_message_at,
    },
  }, { status: 201 });
}

export async function GET() {
  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const { data: convos, error: convErr } = await supabase
    .from("conversations")
    .select("id,title,bucket,last_message_at,created_at")
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .limit(50);

  if (convErr) return NextResponse.json({ error: "DB_ERROR", details: convErr.message }, { status: 500 });

  return NextResponse.json({
    conversations: (convos ?? []).map(c => ({
      id: c.id,
      title: c.title,
      bucket: c.bucket,
      messageCount: 0,
      lastMessageAt: c.last_message_at,
    })),
  });
}
