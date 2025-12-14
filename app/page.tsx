import Link from "next/link";
import { Card, CardBody, Button } from "@/components/ui";

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <div className="text-sm font-semibold text-zinc-600">DigiFrançais</div>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">
        French learning app scaffold for a PhD thesis
      </h1>
      <p className="mt-4 max-w-2xl text-zinc-600">
        Conversation practice, pronunciation feedback (feature-flagged), vocab retention with spaced repetition,
        and a prompt library (feature-flagged) — instrumented for research.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/login"><Button>Sign in</Button></Link>
        <Link href="/dashboard"><Button variant="secondary">Dashboard</Button></Link>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        <Card><CardBody>
          <div className="text-sm font-semibold">Conversation Practice</div>
          <div className="mt-1 text-sm text-zinc-600">Bucket-aware tutor behavior.</div>
        </CardBody></Card>
        <Card><CardBody>
          <div className="text-sm font-semibold">Pronunciation Feedback</div>
          <div className="mt-1 text-sm text-zinc-600">Stubbed scorer + storage model.</div>
        </CardBody></Card>
        <Card><CardBody>
          <div className="text-sm font-semibold">Vocab Retention</div>
          <div className="mt-1 text-sm text-zinc-600">SRS queue + grade logging.</div>
        </CardBody></Card>
      </div>
    </main>
  );
}
