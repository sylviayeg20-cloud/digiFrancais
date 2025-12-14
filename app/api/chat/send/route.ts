import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const Body = z.object({
  conversationId: z.string().uuid(),
  clientMessageId: z.string().max(80).optional(),
  inputMode: z.enum(["text", "voice"]),
  text: z.string().nullable().optional(),
  audioUrl: z.string().url().nullable().optional(),
  audioDurationMs: z.number().int().min(0).max(600000).optional(),
});

function systemStyle(bucket: "beginner" | "intermediate" | "expert") {
  if (bucket === "beginner") return "Beginner: simple French, short sentences, gentle corrections; bilingual hint if needed.";
  if (bucket === "intermediate") return "Intermediate: mostly French, brief grammar notes, push for longer answers.";
  return "Expert: nuanced French, register/style coaching, subtle corrections, rich vocabulary.";
}

async function generateTutorReply(args: { bucket: "beginner" | "intermediate" | "expert"; lastUserText: string | null; }) {
  // Replace this with your LLM call.
  const style = systemStyle(args.bucket);
  const last = (args.lastUserText ?? "").trim();
  if (!last) return "Salut ! De quoi veux-tu parler aujourd’hui ?";
  if (args.bucket === "beginner") return `Super ! ✅ (${style}) Peux-tu dire une autre phrase simple ?`;
  if (args.bucket === "intermediate") return `Merci ! (${style}) Peux-tu développer : pourquoi ?`;
  return `Intéressant. (${style}) Peux-tu donner un exemple précis ?`;
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST", issues: parsed.error.issues }, { status: 400 });

  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const { conversationId, clientMessageId, inputMode, text, audioUrl, audioDurationMs } = parsed.data;

  const [{ data: profile }, { data: convo, error: cErr }] = await Promise.all([
    supabase.from("profiles").select("condition_pronunciation,condition_prompts").eq("id", user.id).single(),
    supabase.from("conversations").select("id,bucket").eq("id", conversationId).single(),
  ]);

  if (cErr || !convo) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  const pronunciationEnabled = !!profile?.condition_pronunciation;
  const promptsEnabled = !!profile?.condition_prompts;

  const { data: userMsg, error: insErr } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      user_id: user.id,
      role: "user",
      text: text ?? null,
      audio_url: audioUrl ?? null,
      audio_duration_ms: audioDurationMs ?? null,
      client_message_id: clientMessageId ?? null,
    })
    .select("*")
    .single();

  if (insErr) return NextResponse.json({ error: "DB_ERROR", details: insErr.message }, { status: 500 });

  const tutorText = await generateTutorReply({ bucket: convo.bucket, lastUserText: text ?? null });

  const { data: assistantMsg, error: aErr } = await supabase
    .from("messages")
    .insert({ conversation_id: conversationId, user_id: user.id, role: "assistant", text: tutorText })
    .select("*")
    .single();

  if (aErr) return NextResponse.json({ error: "DB_ERROR", details: aErr.message }, { status: 500 });

  let pronunciation: any = null;
  if (inputMode === "voice" && pronunciationEnabled) {
    pronunciation = {
      attemptId: null,
      asrTranscript: text ?? null,
      overallScore: 80,
      strengths: ["Bonne fluidité"],
      improvements: ["Travaille l’intonation"],
      coachTip: "Répète lentement puis accélère.",
      subscores: { fluency: 0.8, clarity: 0.75 },
    };

    await supabase.from("pronunciation_attempts").insert({
      user_id: user.id,
      conversation_id: conversationId,
      message_id: userMsg.id,
      reference_text: null,
      asr_transcript: pronunciation.asrTranscript,
      overall_score: pronunciation.overallScore,
      strengths: pronunciation.strengths,
      improvements: pronunciation.improvements,
      coach_tip: pronunciation.coachTip,
      subscores: pronunciation.subscores,
    });
  }

  return NextResponse.json({
    userMessage: { id: userMsg.id, role: userMsg.role, text: userMsg.text, audioUrl: userMsg.audio_url, createdAt: userMsg.created_at },
    assistantMessage: { id: assistantMsg.id, role: assistantMsg.role, text: assistantMsg.text, audioUrl: assistantMsg.audio_url, createdAt: assistantMsg.created_at },
    flags: { pronunciationEnabled, promptsEnabled },
    ...(pronunciation ? { pronunciation } : {}),
  });
}
