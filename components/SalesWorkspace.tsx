'use client'
import { useState, useMemo, useEffect, type FormEvent } from 'react'
import { createClient } from '@/lib/supabase/client'
import CRMTasks from '@/components/CRMTasks'
import { filterLeads, leadMetrics } from '@/lib/leads-filter.mjs'
import Card from '@/components/Card'
import { colors } from '@/lib/theme'

const stages = ['New lead','Contacted','Discovery','Proposal','Negotiation','Won','Lost'] as const
type Stage = typeof stages[number]
type Lead = { id:string; company:string; contact:string; email:string; source:string; stage:Stage; value:number; notes:string; follow_up:string|null; created_at:string }
const blank = {company:'',contact:'',email:'',source:'',stage:'New lead' as Stage,value:'0',notes:'',follow_up:''}
const money = (n:number) => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n)
const field = {padding:'10px 12px',border:'1px solid '+colors.default[200],borderRadius:8,background:colors.layout.surface,color:colors.content.primary,minWidth:0,font:'inherit'} as const
const action = {...field,background:colors.secondary[500],color:'#fff',border:'none',cursor:'pointer',fontWeight:600} as const

export default function SalesWorkspace({initial,targetLead,targetView,targetTask,targetActivity}:{initial:Lead[];targetLead?:string;targetView?:string;targetTask?:string;targetActivity?:string}) {
 const [rows,setRows]=useState(initial)
 const [query,setQuery]=useState('')
 const [leadFilter,setLeadFilter]=useState<'Open'|'Won'|'Lost'|'All'>('Open')
 const [view,setView]=useState<'pipeline'|'list'|'followups'|'companies'|'contacts'|'activity'|'tasks'>(targetView==='tasks'?'tasks':targetView==='activity'?'activity':'pipeline')
 const [activity,setActivity]=useState<{id:string;lead_id:string;event:string;created_at:string}[]>([])
 const [activityError,setActivityError]=useState(false)
 useEffect(()=>{if(view!=='activity')return;let alive=true;async function refresh(){if(document.hidden)return;const {data,error}=await createClient().from('crm_activity').select('id,lead_id,event,created_at').order('created_at',{ascending:false}).limit(100);if(alive){setActivityError(!!error);if(data)setActivity(data)}}void refresh();const timer=window.setInterval(refresh,30000);return()=>{alive=false;window.clearInterval(timer)}},[view])
 const selected=initial.find(r=>r.id===targetLead)
 const [draft,setDraft]=useState(selected?{...selected,value:String(selected.value),follow_up:selected.follow_up??''}:blank)
 const [editing,setEditing]=useState<string|null>(selected?.id??null)
 const [open,setOpen]=useState(!!selected)
 const [busy,setBusy]=useState(false)
 const [dragging,setDragging]=useState<string|null>(null)
 const [dropStage,setDropStage]=useState<Stage|null>(null)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 useEffect(()=>{
  function shortcut(e:KeyboardEvent){
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();document.getElementById('crm-search')?.focus()
   }
  }
  window.addEventListener('keydown',shortcut)
  return ()=>window.removeEventListener('keydown',shortcut)
 },[])
 const [syncStatus,setSyncStatus]=useState('Connected')
 useEffect(()=>{
  if(busy||open)return
  let alive=true
  let inFlight=false
  async function sync(){
   if(document.hidden||inFlight)return
   inFlight=true
   try {
   const {data,error}=await createClient().from('crm_leads').select('*').order('created_at',{ascending:false}).limit(500)
   if(alive){if(data&&!error){setRows(data as Lead[]);setSyncStatus('Synced '+new Date().toLocaleTimeString())}else setSyncStatus('Sync unavailable')}
   } finally {inFlight=false}
  }
  const timer=window.setInterval(sync,30000)
  window.addEventListener('focus',sync)
  return()=>{alive=false;window.clearInterval(timer);window.removeEventListener('focus',sync)}
 },[busy,open])
 const filtered=useMemo(()=>rows.filter(r=>[r.company,r.contact,r.email,r.source].join(' ').toLowerCase().includes(query.toLowerCase())),[rows,query])
 const listed=useMemo(()=>filterLeads(rows,leadFilter,query),[rows,leadFilter,query])
 const summary=leadMetrics(rows)
 const active=rows.filter(r=>r.stage!=='Won'&&r.stage!=='Lost')
 const now=new Date()
 const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
 const due=active.filter(r=>r.follow_up&&r.follow_up<=today)
 function edit(r:Lead) {setDraft({...r,value:String(r.value),follow_up:r.follow_up??''});setEditing(r.id);setOpen(true);setError('')}
 function create(){setDraft(blank);setEditing(null);setOpen(true);setError('')}
 async function save(e:FormEvent) {
  e.preventDefault();setBusy(true);setError('');setNotice('')
  try {
   const payload={company:draft.company.trim(),contact:draft.contact.trim(),email:draft.email.trim(),source:draft.source.trim(),stage:draft.stage,value:Number(draft.value),notes:draft.notes,follow_up:draft.follow_up||null}
   if(!payload.company||!Number.isFinite(payload.value)||payload.value<0) throw new Error('Enter a company and valid deal value.')
   const db=createClient()
   const result=editing?await db.from('crm_leads').update(payload).eq('id',editing).select().single():await db.from('crm_leads').insert(payload).select().single()
   if(result.error||!result.data) throw new Error('Unable to save. Please retry.')
   const row=result.data as Lead
   setRows(old=>editing?old.map(r=>r.id===editing?row:r):[row,...old]);setOpen(false);setNotice('Lead saved.')
  } catch(e){setError(e instanceof Error?e.message:'Unable to save.')} finally{setBusy(false)}
 }
 async function move(id:string,stage:Stage){
  if(busy)return;setBusy(true);setError('');setNotice('')
  const previous=rows.find(r=>r.id===id)?.stage
  setRows(old=>old.map(r=>r.id===id?{...r,stage}:r))
  try{const {data,error}=await createClient().from('crm_leads').update({stage}).eq('id',id).select().single()
   if(error||!data)throw new Error('Unable to move lead.')
   setRows(old=>old.map(r=>r.id===id?data as Lead:r));setNotice('Stage updated.')
  }catch{if(previous)setRows(old=>old.map(r=>r.id===id?{...r,stage:previous}:r));setError('Unable to move lead. Please retry.')}finally{setBusy(false)}
 }
 async function completeFollowup(id:string){
  if(busy)return;setBusy(true);setError('');setNotice('')
  try{
   const {data,error}=await createClient().from('crm_leads').update({follow_up:null}).eq('id',id).select().single()
   if(error||!data)throw new Error('Unable to complete follow-up.')
   setRows(old=>old.map(r=>r.id===id?data as Lead:r));setNotice('Follow-up completed.')
  }catch{setError('Unable to complete follow-up. Please retry.')}finally{setBusy(false)}
 }
 const metrics=[['Open pipeline',money(active.reduce((n,r)=>n+Number(r.value),0))],['Active leads',String(active.length)],['Won value',money(rows.filter(r=>r.stage==='Won').reduce((n,r)=>n+Number(r.value),0))],['Follow-ups due',String(due.length)]]
 return <div style={{display:'grid',gap:20}}>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:14}}>
   {metrics.map(([label,value])=><Card key={label} style={{padding:18}}><div style={{color:colors.content.secondary,fontSize:13}}>{label}</div><div style={{fontSize:28,fontWeight:700,marginTop:8,color:colors.primary[500]}}>{value}</div></Card>)}
  </div>
  <Card style={{padding:18}}>
   <div style={{display:'flex',height:8,borderRadius:8,overflow:'hidden',background:colors.default[100],marginBottom:14}} aria-label="Pipeline stage distribution">{stages.map((s,i)=><div key={s} title={s+': '+rows.filter(r=>r.stage===s).length} style={{flex:rows.filter(r=>r.stage===s).length,background:[colors.primary[200],colors.primary[400],colors.primary[600],colors.secondary[300],colors.secondary[500],colors.success[500],colors.default[400]][i]}}/>)}</div>
   <div style={{display:'flex',flexWrap:'wrap',gap:10,alignItems:'center'}}>
    {(['pipeline','list','companies','contacts','followups','activity','tasks'] as const).map(v=><button key={v} aria-pressed={view===v} onClick={()=>setView(v)} style={{...field,cursor:'pointer',background:view===v?colors.primary[50]:colors.layout.surface,fontWeight:view===v?600:400}}>{v==='followups'?'Follow-ups':v==='list'?'Leads':v==='companies'?'Companies':v==='contacts'?'Contacts':v==='activity'?'Activity':v==='tasks'?'Tasks':'Pipeline'}</button>)}
    <input id="crm-search" aria-label="Search leads" placeholder="Search companies, contacts... (Ctrl/⌘ K)" value={query} onChange={e=>setQuery(e.target.value)} style={{...field,flex:'1 1 180px'}}/>
    <button style={action} disabled={busy} onClick={create}>+ New lead</button><span role="status" style={{fontSize:12,color:colors.content.secondary}}>{syncStatus}</span>
   </div>
   {targetLead&&!selected&&<p role="alert">Requested lead unavailable.</p>}
   {error&&<p role="alert" style={{color:colors.danger[600]}}>{error}</p>}
   {notice&&<p role="status" style={{color:colors.success[600]}}>{notice}</p>}
   {open&&<form onSubmit={save} style={{display:'grid',gap:12,marginTop:20,borderTop:'1px solid '+colors.layout.divider,paddingTop:20}}>
    <strong>{editing?'Edit lead':'New lead'}</strong>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12}}>
    {(['company','contact','email','source','value','follow_up'] as const).map(k=><label key={k} style={{display:'grid',gap:5,fontSize:13}}>{({company:'Company',contact:'Contact',email:'Email',source:'Source',value:'Deal value (USD)',follow_up:'Follow-up date'})[k]}<input style={field} required={k==='company'} type={k==='email'?'email':k==='value'?'number':k==='follow_up'?'date':'text'} min={k==='value'?0:undefined} step={k==='value'?'0.01':undefined} value={draft[k]} onChange={e=>setDraft(d=>({...d,[k]:e.target.value}))}/></label>)}
    <label style={{display:'grid',gap:5,fontSize:13}}>Stage<select style={field} value={draft.stage} onChange={e=>setDraft(d=>({...d,stage:e.target.value as Stage}))}>{stages.map(s=><option key={s}>{s}</option>)}</select></label>
    </div>
    <label style={{display:'grid',gap:5,fontSize:13}}>Notes<textarea style={field} rows={3} value={draft.notes} onChange={e=>setDraft(d=>({...d,notes:e.target.value}))}/></label>
    <div style={{display:'flex',gap:8}}><button style={action} disabled={busy}>{busy?'Saving…':'Save lead'}</button><button type="button" style={field} disabled={busy} onClick={()=>setOpen(false)}>Cancel</button></div>
   </form>}
  </Card>
  {view==='list'&&<Card style={{minWidth:0,padding:16}}>
   <h2 style={{marginTop:0}}>Leads</h2>
   <p style={{fontSize:13,color:colors.content.secondary}}>KPIs cover {rows.length} loaded leads (maximum 500), not database-wide totals.</p>
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(130px,100%),1fr))',gap:12,marginBottom:16}}>
    {([['Open',summary.open],['Won',summary.won],['Lost',summary.lost],['Open pipeline',money(summary.pipeline)]] as const).map(([label,value])=><div key={label} style={{padding:12,background:colors.primary[50],borderRadius:8}}><div>{label}</div><strong style={{fontSize:22}}>{value}</strong></div>)}
   </div>
   <div role="group" aria-label="Lead status filter" style={{display:'flex',flexWrap:'wrap',gap:8}}>
    {(['Open','Won','Lost','All'] as const).map(v=><button key={v} aria-pressed={leadFilter===v} onClick={()=>setLeadFilter(v)} style={{...field,cursor:'pointer',background:leadFilter===v?colors.primary[50]:colors.layout.surface,fontWeight:leadFilter===v?700:400}}>{v}</button>)}
   </div>
   <p role="status">{listed.length} matching leads</p>
   <div tabIndex={0} role="region" aria-label="Scrollable leads table" style={{overflowX:'auto',maxWidth:'100%'}}>
    <table style={{width:'100%',minWidth:620,borderCollapse:'collapse',textAlign:'left',fontSize:13}}><caption style={{textAlign:'left',padding:8}}>Select a company to edit its lead record.</caption><thead><tr>{['Company','Contact','Source','Stage','Value','Follow-up'].map(h=><th scope="col" key={h} style={{padding:10}}>{h}</th>)}</tr></thead><tbody>{listed.map(r=><tr key={r.id} style={{borderTop:'1px solid '+colors.layout.divider}}><td style={{padding:10}}><button disabled={busy} style={{...field,cursor:'pointer',textAlign:'left'}} onClick={()=>{edit(r);document.getElementById('crm-search')?.scrollIntoView({block:'center'})}}>{r.company}</button></td><td>{r.contact||r.email||'—'}</td><td>{r.source||'—'}</td><td><select aria-label={'Stage for '+r.company} disabled={busy} value={r.stage} style={field} onChange={e=>void move(r.id,e.target.value as Stage)}>{stages.map(stage=><option key={stage}>{stage}</option>)}</select></td><td>{money(Number(r.value))}</td><td>{r.follow_up||'—'}</td></tr>)}</tbody></table>
   </div>{!listed.length&&<p>No matching leads.</p>}
  </Card>}
  {view==='list'?null:view==='tasks'?<CRMTasks leads={rows} targetTask={targetTask}/>:view==='activity'?<Card><h3>Recent activity</h3>{activityError?<p role="alert">Unable to load activity.</p>:activity.length?activity.slice().sort((a,b)=>Number(b.id===targetActivity)-Number(a.id===targetActivity)).map(a=><div key={a.id} style={{background:a.id===targetActivity?colors.primary[50]:undefined,padding:'12px 0',borderBottom:'1px solid '+colors.layout.divider}}><strong>{a.event}</strong><div style={{color:colors.content.secondary,fontSize:13}}>{rows.find(r=>r.id===a.lead_id)?.company||'Lead'} · {new Date(a.created_at).toLocaleString()}</div></div>):<p>No activity recorded yet.</p>}</Card>:view==='companies'?<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))',gap:14}}>{Array.from(new Set(filtered.map(r=>r.company.trim().toLowerCase()))).map(key=>{const group=filtered.filter(r=>r.company.trim().toLowerCase()===key);return <Card key={key}><div style={{fontSize:18,fontWeight:700}}>{group[0].company}</div><p style={{color:colors.content.secondary}}>{group.length} opportunities · {money(group.reduce((n,r)=>n+Number(r.value),0))}</p>{group.map(r=><button key={r.id} style={{...field,display:'block',width:'100%',marginTop:8,textAlign:'left',cursor:'pointer'}} onClick={()=>edit(r)}>{r.contact||r.stage} · {r.stage}</button>)}</Card>})}{!filtered.length&&<Card>No companies found.</Card>}</div>:view==='contacts'?<Card><div style={{display:'grid',gap:10}}>{filtered.filter(r=>r.contact||r.email).map(r=><div key={r.id} style={{display:'flex',flexWrap:'wrap',gap:12,alignItems:'center',borderBottom:'1px solid '+colors.layout.divider,paddingBottom:12}}><div style={{flex:1}}><strong>{r.contact||r.email}</strong><div style={{fontSize:13,color:colors.content.secondary}}>{r.company} · {r.email}</div></div><button style={{...field,cursor:'pointer'}} onClick={()=>edit(r)}>View record</button></div>)}{!filtered.some(r=>r.contact||r.email)&&<p>No contacts found.</p>}</div></Card>:view==='pipeline'?<div style={{display:'flex',gap:12,overflowX:'auto',paddingBottom:12}}>
   {stages.map((stage,i)=>{const leads=filtered.filter(r=>r.stage===stage);return <section key={stage} onDragOver={e=>{if(dragging&&!busy){e.preventDefault();setDropStage(stage)}}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setDropStage(null)}} onDrop={e=>{e.preventDefault();if(dragging&&!busy&&rows.some(r=>r.id===dragging&&r.stage!==stage))void move(dragging,stage);setDragging(null);setDropStage(null)}} style={{outline:dropStage===stage?"2px solid "+colors.primary[500]:undefined,flex:'0 0 220px',background:colors.default[100],borderRadius:14,padding:12,borderTop:'3px solid '+(i<3?colors.primary[400]:colors.secondary[500])}}>
    <div style={{display:'flex',justifyContent:'space-between',fontWeight:600,fontSize:14}}>{stage}<span>{leads.length}</span></div><p style={{fontSize:12,color:colors.content.secondary}}>{money(leads.reduce((n,r)=>n+Number(r.value),0))}</p>
    {leads.map(r=><div key={r.id} draggable={!busy} onDragStart={e=>{e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",r.id);setDragging(r.id)}} onDragEnd={()=>{setDragging(null);setDropStage(null)}} style={{opacity:dragging===r.id?0.55:1,cursor:"grab"}}><Card style={{padding:12,marginBottom:10}}><button onClick={()=>edit(r)} style={{border:0,background:'none',padding:0,textAlign:'left',cursor:'pointer',fontWeight:600,color:colors.content.primary}}>{r.company}</button><p style={{fontSize:12,color:colors.content.secondary}}>{r.contact||'No contact'}</p><strong>{money(Number(r.value))}</strong><select aria-label={'Stage for '+r.company} disabled={busy} style={{...field,width:'100%',marginTop:10,fontSize:12}} value={r.stage} onChange={e=>void move(r.id,e.target.value as Stage)}>{stages.map(s=><option key={s}>{s}</option>)}</select></Card></div>)}
    {!leads.length&&<p style={{fontSize:12,color:colors.content.secondary}}>No leads</p>}
   </section>})}
  </div>:<Card style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',textAlign:'left',fontSize:13}}><thead><tr>{['Company','Contact','Stage','Value','Follow-up'].map(h=><th key={h} style={{padding:10}}>{h}</th>)}</tr></thead><tbody>{filtered.filter(r=>view!=='followups'||(r.follow_up&&r.stage!=='Won'&&r.stage!=='Lost')).sort((a,b)=>view==='followups'?(a.follow_up||'').localeCompare(b.follow_up||''):0).map(r=><tr key={r.id} style={{borderTop:'1px solid '+colors.layout.divider}}><td style={{padding:10}}><button style={{...field,cursor:'pointer'}} onClick={()=>edit(r)}>{r.company}</button></td><td>{r.contact||r.email}</td><td>{r.stage}</td><td>{money(Number(r.value))}</td><td>{r.follow_up||'—'}{view==='followups'&&r.follow_up&&<div style={{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}}><span style={{color:r.follow_up<=today?colors.danger[600]:colors.content.secondary,fontSize:12}}>{r.follow_up<today?'Overdue':r.follow_up===today?'Due today':'Upcoming'}</span><button disabled={busy} style={{...field,cursor:'pointer',fontSize:12}} onClick={()=>void completeFollowup(r.id)}>Complete</button></div>}</td></tr>)}</tbody></table>{!filtered.some(r=>view!=='followups'||(r.follow_up&&r.stage!=='Won'&&r.stage!=='Lost'))&&<p>{view==='followups'?'No scheduled follow-ups.':'No matching leads. Add a lead to get started.'}</p>}</Card>}
  <p role="status">Workspace totals cover {rows.length} loaded leads, up to the latest 500 records; they are not database-wide totals.{rows.length>=500?' Additional records may exist.':''}</p>
 </div>
}
