import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const Body = z.object({
  consent: z.boolean(),
  selfBucket: z.enum(["beginner", "intermediate", "expert"]),
  placementBucket: z.enum(["beginner", "intermediate", "expert"]).nullable().optional(),
  method: z.enum(["balanced", "hash"]).default("balanced"),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST", issues: parsed.error.issues }, { status: 400 });

  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const { consent, selfBucket, placementBucket, method } = parsed.data;

  const { data: profile, error: rpcErr } = await supabase
    .rpc("complete_onboarding", {
      p_consent: consent,
      p_self_bucket: selfBucket,
      p_placement_bucket: placementBucket ?? null,
      p_method: method,
    })
    .single();

  if (rpcErr) return NextResponse.json({ error: "RPC_FAILED", details: rpcErr.message }, { status: 500 });

  return NextResponse.json({
    profile: {
      id: profile.id,
      consentAt: profile.consent_at,
      selfBucket: profile.self_bucket,
      placementBucket: profile.placement_bucket,
      activeBucket: profile.active_bucket,
      conditionCell: profile.condition_cell,
      conditionPronunciation: profile.condition_pronunciation,
      conditionPrompts: profile.condition_prompts,
      conditionAssignedAt: profile.condition_assigned_at,
      conditionMethod: profile.condition_method,
    },
  });
}
