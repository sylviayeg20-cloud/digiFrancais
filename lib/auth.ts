import { supabaseServer } from "@/lib/supabase/server";
export async function requireUser() {
  const supabase = supabaseServer();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { supabase, user: null, error: "UNAUTHENTICATED" as const };
  return { supabase, user: data.user, error: null };
}
export async function requireAdmin() {
  const { supabase, user, error } = await requireUser();
  if (error || !user) return { supabase, user: null, isAdmin: false };
  const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
  return { supabase, user, isAdmin: !!profile?.is_admin };
}
