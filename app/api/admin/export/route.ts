import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const ALLOW = new Set([
  "profiles","study_assignments","conversations","messages","pronunciation_attempts",
  "vocab_items","vocab_srs","review_logs","prompts","prompt_likes","prompt_uses","event_log"
]);

function toCSV(rows: any[]) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const esc = (v: any) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const lines = [headers.join(","), ...rows.map(r => headers.map(h => esc(r[h])).join(","))];
  return lines.join("\n");
}

export async function GET(req: Request) {
  const { user, isAdmin } = await requireAdmin();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  if (!isAdmin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const url = new URL(req.url);
  const table = url.searchParams.get("table") ?? "";
  if (!ALLOW.has(table)) return NextResponse.json({ error: "BAD_TABLE" }, { status: 400 });

  const admin = supabaseAdmin();
  const { data, error } = await admin.from(table).select("*").limit(200000);
  if (error) return NextResponse.json({ error: "DB_ERROR", details: error.message }, { status: 500 });

  const csv = toCSV(data ?? []);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${table}.csv"`,
    },
  });
}
