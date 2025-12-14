import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const Body = z.object({
  fileName: z.string().min(1).max(200),
  contentType: z.string().min(3).max(100),
  bytes: z.number().int().min(1).max(50_000_000),
  purpose: z.enum(["message", "pronunciation"]),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST", issues: parsed.error.issues }, { status: 400 });

  const { user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const admin = supabaseAdmin();
  const path = `user_uploads/${user.id}/${Date.now()}_${parsed.data.fileName}`;

  const { data, error: sErr } = await admin.storage.from("audio").createSignedUploadUrl(path);
  if (sErr) return NextResponse.json({ error: "STORAGE_ERROR", details: sErr.message }, { status: 500 });

  return NextResponse.json({ path, signedUrl: data.signedUrl, token: data.token, expiresIn: 60 });
}
