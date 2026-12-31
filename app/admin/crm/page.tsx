import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AppShell from '@/components/AppShell'
import { ADMIN_NAV } from '@/lib/nav'
import SalesWorkspace from '@/components/SalesWorkspace'

export default async function CRMPage({searchParams}:{searchParams:{lead?:string;view?:string;task?:string;activity?:string}}) {
 const supabase = await createClient()
 const { data: { user } } = await supabase.auth.getUser()
 if (!user) redirect('/login')
 const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
 if (profile?.role !== 'admin') redirect('/dashboard')
 const { data, error } = await supabase.from('crm_leads').select('*').order('created_at', { ascending: false }).limit(500)
 if (error) throw new Error('Unable to load CRM.')
 const target=searchParams.lead?await supabase.from('crm_leads').select('*').eq('id',searchParams.lead).maybeSingle():null
 const rows=data??[]
 if(target?.data&&!rows.some(r=>r.id===target.data.id))rows.unshift(target.data)
 return <AppShell title="Sales CRM" subtitle="Manage relationships, opportunities and follow-ups." userEmail={user.email} nav={ADMIN_NAV}><SalesWorkspace key={JSON.stringify(searchParams)} initial={rows} targetLead={searchParams.lead} targetView={searchParams.view} targetTask={searchParams.task} targetActivity={searchParams.activity} /></AppShell>
}
