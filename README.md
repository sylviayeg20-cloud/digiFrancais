# DigiFrançais (Next.js App Router + Supabase)

## Best-choice stack used
- Next.js App Router (simple, modern)
- Supabase Auth (magic link)
- Supabase Postgres + Storage
- Tailwind CSS
- **Balanced 2×2 factorial feature flags** (Pronunciation × Prompts) stratified by bucket

## Setup
1) Create a Supabase project  
2) Run SQL: `supabase/migrations/001_init.sql`  
3) Create Storage bucket: `audio` (recommended private)  
4) Add `.env.local`:
```bash
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```
5) Install + run:
```bash
npm install
npm run dev
```

## Notes
- Chat + pronunciation are **stubbed** (you can wire to your LLM/ASR later).
- Review (SRS) is fully functional using `vocab_items` + `vocab_srs`.
- Prompt Library CRUD + like/use are included.
- Admin CSV export available at `/admin` (set `profiles.is_admin=true` for your user).
