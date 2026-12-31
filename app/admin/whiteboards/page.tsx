import AppShell from '@/components/AppShell'
import WhiteboardsWorkspace from '@/components/whiteboards/WhiteboardsWorkspace'
import { ADMIN_NAV } from '@/lib/nav'
import { loadWorkspace } from '@/lib/workspace'

export default async function WhiteboardsPage() {
  const { db, user, companies, authors } = await loadWorkspace()
  const { data, error } = await db
    .from('whiteboards')
    .select('id, title, company, template, scene, favorite, archived, author_id, updated_at')
    .order('updated_at', { ascending: false })
    .limit(200)
  return (
    <AppShell title="Whiteboards" subtitle="Shared with your admin team." userEmail={user.email} nav={ADMIN_NAV}>
      <WhiteboardsWorkspace initial={data ?? []} unavailable={!!error} companies={companies} authors={authors} />
    </AppShell>
  )
}
