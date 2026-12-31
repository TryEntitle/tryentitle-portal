'use client'
import {useEffect,useState,type FormEvent} from 'react'
import {createClient} from '@/lib/supabase/client'
import Card from '@/components/Card'
import {colors} from '@/lib/theme'
type Task={id:string;title:string;lead_id:string|null;due_date:string|null;completed_at:string|null}
export default function CRMTasks({leads,targetTask}:{leads:{id:string;company:string}[];targetTask?:string}){
 const [tasks,setTasks]=useState<Task[]>([])
 const [title,setTitle]=useState('')
 const [lead,setLead]=useState('')
 const [due,setDue]=useState('')
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 async function refresh(){const {data,error}=await createClient().from('crm_tasks').select('*').order('due_date',{ascending:true,nullsFirst:false}).limit(500);if(error)setError('Unable to load tasks.');else setTasks(data??[])}
 useEffect(()=>{void refresh();const timer=setInterval(()=>{if(!document.hidden)void refresh()},30000);return()=>clearInterval(timer)},[])
 async function add(e:FormEvent){e.preventDefault();if(busy||!title.trim())return;setBusy(true);setError('');try{const {error}=await createClient().from('crm_tasks').insert({title:title.trim(),lead_id:lead||null,due_date:due||null});if(error)throw error;setTitle('');setLead('');setDue('');await refresh()}catch{setError('Unable to save task.')}finally{setBusy(false)}}
 async function toggle(t:Task){if(busy)return;setBusy(true);setError('');try{const {error}=await createClient().from('crm_tasks').update({completed_at:t.completed_at?null:new Date().toISOString()}).eq('id',t.id);if(error)throw error;await refresh()}catch{setError('Unable to update task.')}finally{setBusy(false)}}
 const field={padding:10,border:'1px solid '+colors.layout.divider,borderRadius:8,font:'inherit'}
 return <Card><h3>Tasks</h3><form onSubmit={add} style={{display:'flex',flexWrap:'wrap',gap:8}}><input aria-label="Task title" required maxLength={250} placeholder="New task" value={title} onChange={e=>setTitle(e.target.value)} style={field}/><select aria-label="Related lead" value={lead} onChange={e=>setLead(e.target.value)} style={field}><option value="">General task</option>{leads.map(l=><option key={l.id} value={l.id}>{l.company}</option>)}</select><input aria-label="Due date" type="date" value={due} onChange={e=>setDue(e.target.value)} style={field}/><button disabled={busy} style={{...field,background:colors.secondary[500],color:'#fff'}}>Add task</button></form>{error&&<p role="alert">{error}</p>}{tasks.length===0&&<p>No tasks yet.</p>}{[false,true].map(done=><section key={String(done)}><h4>{done?'Completed':'Open'}</h4>{tasks.filter(t=>!!t.completed_at===done).sort((a,b)=>Number(b.id===targetTask)-Number(a.id===targetTask)).map(t=><div key={t.id} style={{background:t.id===targetTask?colors.primary[50]:undefined,display:'flex',gap:12,alignItems:'center',padding:'12px 0',borderTop:'1px solid '+colors.layout.divider}}><input type="checkbox" aria-label={'Complete '+t.title} checked={done} disabled={busy} onChange={()=>void toggle(t)}/><div><strong style={{textDecoration:done?'line-through':'none'}}>{t.title}</strong><div style={{color:colors.content.secondary,fontSize:13}}>{leads.find(l=>l.id===t.lead_id)?.company||'General task'} · {t.due_date||'No deadline'}</div></div></div>)}</section>)}</Card>
}
