import AppShell from '@/components/AppShell'
import NotesWorkspace from '@/components/notes/NotesWorkspace'
import { ADMIN_NAV } from '@/lib/nav'
import { loadWorkspace } from '@/lib/workspace'

export default async function NotesPage() {
  const { db, user, companies, authors } = await loadWorkspace()
  const { data, error } = await db
    .from('notes')
    .select('id, title, body, company, category, author_id, updated_at')
    .order('updated_at', { ascending: false })
    .limit(500)
  return (
    <AppShell title="Notes" subtitle="Shared with your admin team." userEmail={user.email} nav={ADMIN_NAV}>
      <NotesWorkspace initial={data ?? []} unavailable={!!error} companies={companies} authors={authors} />
    </AppShell>
  )
}
