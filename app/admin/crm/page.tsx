import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AppShell from '@/components/AppShell'
import { ADMIN_NAV } from '@/lib/nav'
import SalesWorkspace from '@/components/SalesWorkspace'

export default async function CRMPage() {
 const supabase = await createClient()
 const { data: { user } } = await supabase.auth.getUser()
 if (!user) redirect('/login')
 const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
 if (profile?.role !== 'admin') redirect('/dashboard')
 const { data, error } = await supabase.from('crm_leads').select('*').order('created_at', { ascending: false }).limit(500)
 if (error) throw new Error('Unable to load CRM.')
 return <AppShell title="Sales CRM" subtitle="Manage relationships, opportunities and follow-ups." userEmail={user.email} nav={ADMIN_NAV}><SalesWorkspace initial={data ?? []} /></AppShell>
}
