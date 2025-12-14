import { requireAdmin } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { Card, CardBody, CardHeader, Button } from "@/components/ui";

const TABLES = [
  "profiles","study_assignments","conversations","messages","pronunciation_attempts",
  "vocab_items","vocab_srs","review_logs","prompts","prompt_likes","prompt_uses","event_log"
];

export default async function Admin() {
  const { isAdmin } = await requireAdmin();
  return (
    <AppShell>
      <Card>
        <CardHeader title="Admin exports" subtitle={isAdmin ? "CSV exports for analysis" : "Access denied"} />
        <CardBody className="space-y-2">
          {!isAdmin ? (
            <div className="text-sm text-zinc-600">Set <code className="rounded bg-zinc-100 px-1">profiles.is_admin</code> = true for your user.</div>
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              {TABLES.map(t => (
                <a key={t} href={`/api/admin/export?table=${t}`}>
                  <Button variant="secondary" className="w-full justify-between">
                    Export {t} <span className="text-xs">CSV</span>
                  </Button>
                </a>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </AppShell>
  );
}
