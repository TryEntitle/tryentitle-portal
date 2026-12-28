import {redirect} from 'next/navigation'
import {createClient} from '@/lib/supabase/server'
import AppShell from '@/components/AppShell'
import Card from '@/components/Card'
import {ADMIN_NAV} from '@/lib/nav'
import {colors} from '@/lib/theme'
export const dynamic='force-dynamic'
export default async function Infrastructure(){
 const db=await createClient()
 const {data:{user}}=await db.auth.getUser()
 if(!user)redirect('/login')
 const {data:profile}=await db.from('profiles').select('role').eq('id',user.id).single()
 if(profile?.role!=='admin')redirect('/dashboard')
 const start=Date.now()
 const checks=await Promise.all(['crm_leads','crm_tasks','crm_activity'].map(async table=>{const {error}=await db.from(table).select('id').limit(1);return {table,ok:!error}}))
 const elapsed=Date.now()-start
 const links=[['GitHub','https://github.com/TryEntitle/tryentitle-portal/actions'],['Sentry','https://tryentitle-wu.sentry.io'],['Supabase','https://supabase.com/dashboard/project/kwrughhjoioykxxrfebn'],['Slack','https://app.slack.com'],['Hostinger','https://hpanel.hostinger.com']]
 return <AppShell title="Infrastructure" subtitle="Service health and operational tools." userEmail={user.email} nav={ADMIN_NAV}><div style={{display:'grid',gap:16}}><Card><h3>Database health</h3><p>Authenticated CRM read checks · {elapsed} ms combined</p>{checks.map(c=><p key={c.table}>{c.table}: <strong style={{color:c.ok?colors.success[600]:colors.danger[600]}}>{c.ok?'Reachable':'Check failed'}</strong></p>)}<small>Checked {new Date().toISOString()} on page load.</small></Card><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:12}}>{links.map(([name,url])=><Card key={name}><h3>{name}</h3><p style={{color:colors.content.secondary}}>External console · health not verified here</p><a href={url} target="_blank" rel="noreferrer" style={{color:colors.primary[600]}}>Open console</a></Card>)}</div></div></AppShell>
}
