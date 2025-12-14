import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { AppShell } from "@/components/AppShell";
import { Button, Card, CardBody, CardHeader, Badge } from "@/components/ui";

export default async function Dashboard() {
  const supabase = supabaseServer();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user!;

  const { data: profile } = await supabase
    .from("profiles")
    .select("active_bucket,condition_pronunciation,condition_prompts,condition_cell,xp,level,day_streak")
    .eq("id", user.id)
    .maybeSingle();

  const pronunciationEnabled = !!profile?.condition_pronunciation;
  const promptsEnabled = !!profile?.condition_prompts;

  return (
    <AppShell>
      <div className="space-y-6">
        <Card>
          <CardHeader title="Dashboard" subtitle="Overview + study flags" right={<Badge>Bucket: {profile?.active_bucket ?? "—"}</Badge>} />
          <CardBody className="flex flex-wrap gap-2">
            <Badge>Cell: {profile?.condition_cell ?? "—"}</Badge>
            <Badge>Pronunciation: {pronunciationEnabled ? "ON" : "OFF"}</Badge>
            <Badge>Prompts: {promptsEnabled ? "ON" : "OFF"}</Badge>
            <Badge>XP: {profile?.xp ?? 0}</Badge>
            <Badge>Level: {profile?.level ?? 1}</Badge>
            <Badge>Streak: {profile?.day_streak ?? 0}</Badge>
          </CardBody>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader title="Conversation practice" subtitle="Chat-based practice" />
            <CardBody><Link href="/practice"><Button>Open Practice</Button></Link></CardBody>
          </Card>

          <Card>
            <CardHeader title="Retention review" subtitle="Spaced repetition session" />
            <CardBody className="flex gap-3">
              <Link href="/review"><Button>Start Review</Button></Link>
              <Link href="/vocab"><Button variant="secondary">Vocabulary</Button></Link>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Prompt library" subtitle={promptsEnabled ? "Browse and use prompts" : "Disabled in your condition"} />
            <CardBody>
              {promptsEnabled ? <Link href="/prompts"><Button>Open Prompts</Button></Link> : <Button variant="secondary" disabled>Disabled</Button>}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Pronunciation feedback" subtitle={pronunciationEnabled ? "Voice turns get feedback" : "Disabled in your condition"} />
            <CardBody>
              <Link href="/practice"><Button variant={pronunciationEnabled ? "primary" : "secondary"}>Go to Practice</Button></Link>
            </CardBody>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
