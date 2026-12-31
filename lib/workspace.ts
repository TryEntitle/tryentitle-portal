import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// Shared loader for the admin-only workspace pages: the signed-in admin, the
// company names offered in pickers, and display names for record authors.
export async function loadWorkspace() {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await db.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'admin') redirect('/dashboard')

  const [customers, leads, admins] = await Promise.all([
    db.from('profiles').select('company').eq('role', 'customer').limit(1000),
    db.from('crm_leads').select('company').limit(1000),
    db.from('profiles').select('id, full_name, email').eq('role', 'admin'),
  ])
  const names = [...(customers.data ?? []), ...(leads.data ?? [])].map((r) => r.company?.trim()).filter(Boolean) as string[]
  const companies = Array.from(new Set(names)).sort((a, b) => a.localeCompare(b))
  const authors: Record<string, string> = Object.fromEntries((admins.data ?? []).map((a) => [a.id, a.full_name || a.email || 'Admin']))
  return { db, user, companies, authors }
}
