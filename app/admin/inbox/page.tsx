import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AppShell from '@/components/AppShell'
import { ADMIN_NAV } from '@/lib/nav'
import OperationsInbox, { type InboxItem } from '@/components/OperationsInbox'

export default async function InboxPage() {
 const db=await createClient()
 const {data:{user}}=await db.auth.getUser()
 if(!user) redirect('/login')
 const {data:profile}=await db.from('profiles').select('role').eq('id',user.id).single()
 if(profile?.role!=='admin') redirect('/dashboard')
 const today=new Date().toISOString().slice(0,10)
 const [tasks,leads,activity,messages]=await Promise.all([
  db.from('crm_tasks').select('id,title,due_date,created_at').is('completed_at',null).lte('due_date',today).order('due_date').limit(50),
  db.from('crm_leads').select('id,company,follow_up,stage,created_at').not('stage','in','("Won","Lost")').lte('follow_up',today).order('follow_up').limit(50),
  db.from('crm_activity').select('id,event,created_at').order('created_at',{ascending:false}).limit(50),
  db.from('messages').select('id,customer_id,body,created_at').order('created_at',{ascending:false}).limit(50)
 ])
 const items:InboxItem[]=[
  ...(tasks.data??[]).map(t=>({id:'task-'+t.id+'-'+t.due_date,category:'Tasks' as const,title:t.title,detail:'Due '+t.due_date,date:t.created_at,urgent:t.due_date<today,href:'/admin/crm?view=tasks&task='+t.id})),
  ...(leads.data??[]).map(l=>({id:'lead-'+l.id+'-'+l.follow_up,category:'Leads' as const,title:'Follow up with '+l.company,detail:l.stage+' · Due '+l.follow_up,date:l.created_at,urgent:l.follow_up<today,href:'/admin/crm?lead='+l.id})),
  ...(activity.data??[]).map(a=>({id:'activity-'+a.id,category:'Activity' as const,title:a.event,detail:'CRM activity',date:a.created_at,urgent:false,href:'/admin/crm?view=activity&activity='+a.id})),
  ...(messages.data??[]).map(m=>({id:'message-'+m.id,category:'Messages' as const,title:'Portal conversation',detail:String(m.body??'').slice(0,180),date:m.created_at,urgent:false,href:'/admin/messages?customer='+encodeURIComponent(m.customer_id)}))
 ]
 const receipts=items.length?await db.from('inbox_reads').select('item_id').eq('user_id',user.id).in('item_id',items.map(i=>i.id)):{data:[],error:null}
 return <AppShell title="Inbox" subtitle="Everything that needs your attention, in one place." userEmail={user.email} nav={ADMIN_NAV}><OperationsInbox items={items} userId={user.id} initialRead={(receipts.data??[]).map(r=>r.item_id)} readUnavailable={!!receipts.error} incomplete={[tasks,leads,activity,messages].some(r=>!!r.error)} /></AppShell>
}
