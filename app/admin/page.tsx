import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AppShell from '@/components/AppShell'
import { ADMIN_NAV } from '@/lib/nav'
import DashboardOverview from '@/components/DashboardOverview'

export default async function Admin() {
 const db=await createClient()
 const {data:{user}}=await db.auth.getUser()
 if(!user) redirect('/login')
 const {data:profile}=await db.from('profiles').select('role').eq('id',user.id).single()
 if(profile?.role!=='admin') redirect('/dashboard')
 const [orders,customers,leads,tasks]=await Promise.all([
  db.from('orders').select('amount,status,created_at',{count:'exact'}).order('created_at',{ascending:false}).limit(1000),
  db.from('profiles').select('id',{count:'exact',head:true}).eq('role','customer'),
  db.from('crm_leads').select('stage,value,source',{count:'exact'}).order('created_at',{ascending:false}).limit(1000),
  db.from('crm_tasks').select('id,title,due_date').is('completed_at',null).order('due_date',{ascending:true,nullsFirst:false}).limit(8)
 ])
 return <AppShell title="Dashboard" subtitle="Business performance and priorities." userEmail={user.email} nav={ADMIN_NAV}>
 <DashboardOverview orders={orders.error?null:orders.data??[]} customers={customers.error?null:customers.count} leads={leads.error?null:leads.data??[]} tasks={tasks.error?null:tasks.data??[]} limitedOrders={(orders.count??0)>1000} limitedLeads={(leads.count??0)>1000}/>
 </AppShell>
}
