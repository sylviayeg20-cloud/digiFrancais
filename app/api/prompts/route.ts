import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const Create = z.object({
  title: z.string().min(1).max(80),
  description: z.string().max(200).nullable().optional(),
  body: z.string().min(10).max(2000),
  bucket: z.enum(["beginner", "intermediate", "expert"]).nullable().optional(),
  category: z.string().max(50).nullable().optional(),
  tags: z.array(z.string().max(30)).optional(),
  isPublic: z.boolean().default(true),
});

export async function GET(req: Request) {
  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const bucket = url.searchParams.get("bucket");
  const category = url.searchParams.get("category");
  const sort = url.searchParams.get("sort") ?? "recent";
  const page = Math.max(Number(url.searchParams.get("page") ?? 1), 1);
  const pageSize = Math.min(Number(url.searchParams.get("pageSize") ?? 12), 50);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase.from("prompt_stats").select("*", { count: "exact" });

  if (bucket) query = query.or(`bucket.eq.${bucket},bucket.is.null`);
  if (category) query = query.eq("category", category);
  if (q) query = query.ilike("title", `%${q}%`);

  if (sort === "popular") query = query.order("like_count", { ascending: false });
  else if (sort === "trending") query = query.order("use_count", { ascending: false });
  else query = query.order("created_at", { ascending: false });

  const { data: prompts, count, error: pErr } = await query.range(from, to);
  if (pErr) return NextResponse.json({ error: "DB_ERROR", details: pErr.message }, { status: 500 });

  const ids = (prompts ?? []).map((p: any) => p.id);
  const liked = new Set<string>();
  if (ids.length) {
    const { data: likes } = await supabase.from("prompt_likes").select("prompt_id").eq("user_id", user.id).in("prompt_id", ids);
    (likes ?? []).forEach((r: any) => liked.add(r.prompt_id));
  }

  return NextResponse.json({
    summary: { totalPrompts: count ?? 0 },
    prompts: (prompts ?? []).map((p: any) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      bodyPreview: (p.body ?? "").slice(0, 120),
      bucket: p.bucket,
      category: p.category,
      tags: p.tags ?? [],
      likeCount: p.like_count ?? 0,
      useCount: p.use_count ?? 0,
      viewerHasLiked: liked.has(p.id),
    })),
  });
}

export async function POST(req: Request) {
  const parsed = Create.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST", issues: parsed.error.issues }, { status: 400 });

  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const { data, error: iErr } = await supabase.from("prompts").insert({
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    body: parsed.data.body,
    bucket: parsed.data.bucket ?? null,
    category: parsed.data.category ?? null,
    tags: parsed.data.tags ?? [],
    is_public: parsed.data.isPublic,
    created_by: user.id,
  }).select("id,created_at").single();

  if (iErr) return NextResponse.json({ error: "DB_ERROR", details: iErr.message }, { status: 500 });

  return NextResponse.json({ prompt: { id: data.id, createdAt: data.created_at } }, { status: 201 });
}
