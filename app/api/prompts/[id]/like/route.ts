import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const Body = z.object({ like: z.boolean() });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST", issues: parsed.error.issues }, { status: 400 });

  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const promptId = params.id;

  if (parsed.data.like) {
    await supabase.from("prompt_likes").insert({ prompt_id: promptId, user_id: user.id });
  } else {
    await supabase.from("prompt_likes").delete().eq("prompt_id", promptId).eq("user_id", user.id);
  }

  const { data: stats } = await supabase.from("prompt_stats").select("like_count").eq("id", promptId).single();
  return NextResponse.json({ liked: parsed.data.like, likeCount: stats?.like_count ?? 0 });
}
