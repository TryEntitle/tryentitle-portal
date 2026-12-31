'use client'
import {useMemo,useState} from 'react'
import Link from 'next/link'
import {createClient} from '@/lib/supabase/client'
import {colors} from '@/lib/theme'
export type InboxItem={id:string;category:'Tasks'|'Leads'|'Activity'|'Messages';title:string;detail:string;date:string;urgent:boolean;href:string}
const tabs=['All','Unread','Needs attention','Messages','Leads','Tasks','Activity'] as const
export default function OperationsInbox({items,incomplete,userId,initialRead,readUnavailable}:{items:InboxItem[];incomplete:boolean;userId:string;initialRead:string[];readUnavailable:boolean}){
 const [tab,setTab]=useState<typeof tabs[number]>('All')
 const [read,setRead]=useState(new Set(initialRead))
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 async function mark(ids:string[],seen:boolean){if(busy||readUnavailable||!ids.length)return;setBusy(true);setError('');try{const db=createClient();const result=seen?await db.from('inbox_reads').upsert(ids.map(item_id=>({user_id:userId,item_id})),{onConflict:'user_id,item_id'}):await db.from('inbox_reads').delete().eq('user_id',userId).in('item_id',ids);if(result.error)throw result.error;setRead(old=>{const next=new Set(old);ids.forEach(id=>seen?next.add(id):next.delete(id));return next})}catch{setError('Unable to save read status. Retry.')}finally{setBusy(false)}}
 const [query,setQuery]=useState('')
 const filtered=useMemo(()=>items.filter(i=>(tab==='All'||(tab==='Unread'?!read.has(i.id):tab==='Needs attention'?i.urgent:i.category===tab))&&[i.title,i.detail].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>Number(b.urgent)-Number(a.urgent)||Date.parse(b.date)-Date.parse(a.date)),[items,tab,query,read])
 const groups=[{label:'Needs attention',rows:filtered.filter(i=>i.urgent)},{label:'Recent updates',rows:filtered.filter(i=>!i.urgent)}]
 return <section style={{background:colors.layout.surface,border:'1px solid '+colors.layout.divider,borderRadius:8,overflow:'hidden'}}>
 <div style={{padding:16,display:'flex',flexWrap:'wrap',gap:8,borderBottom:'1px solid '+colors.layout.divider}}>
 {tabs.map(t=><button key={t} onClick={()=>setTab(t)} aria-pressed={tab===t} style={{border:0,borderRadius:7,padding:'8px 12px',cursor:'pointer',background:tab===t?colors.primary[50]:'transparent',color:tab===t?colors.primary[700]:colors.content.secondary,fontWeight:tab===t?600:400}}>{t} <small>{items.filter(i=>t==='All'||(t==='Unread'?!read.has(i.id):t==='Needs attention'?i.urgent:i.category===t)).length}</small></button>)}
 <input aria-label="Search inbox" placeholder="Search inbox..." value={query} onChange={e=>setQuery(e.target.value)} style={{flex:'1 1 180px',minWidth:0,padding:8,border:'1px solid '+colors.layout.divider,borderRadius:8}}/>
 <button disabled={busy||readUnavailable} style={{border:'1px solid '+colors.layout.divider,borderRadius:6,background:'transparent',color:colors.content.secondary,padding:'6px 10px',cursor:'pointer'}} onClick={()=>void mark(filtered.filter(i=>!read.has(i.id)).map(i=>i.id),true)}>Mark view as read</button>
 </div>
 {(readUnavailable||error)&&<p role="alert" style={{padding:'0 16px',color:colors.danger[600]}}>{error||'Read status is unavailable right now.'}</p>}
 {incomplete&&<p role="alert" style={{padding:'0 16px',color:colors.danger[600]}}>Some sources are unavailable. Refresh to retry.</p>}
 {filtered.length===0&&<p style={{padding:32,textAlign:'center',color:colors.content.secondary}}>You&rsquo;re all caught up in this view.</p>}
 {groups.map(g=>g.rows.length>0&&<div key={g.label}><h3 style={{fontSize:12,padding:'10px 18px',margin:0,background:colors.layout.background,color:colors.content.secondary}}>{g.label}</h3>{g.rows.map(i=><div key={i.id} style={{display:'flex',alignItems:'center',borderBottom:'1px solid '+colors.layout.divider}}><Link href={i.href} style={{display:'flex',flex:1,minWidth:0,gap:12,alignItems:'center',padding:'14px 18px',textDecoration:'none',color:colors.content.primary}}><span style={{width:34,height:34,flexShrink:0,display:'grid',placeItems:'center',borderRadius:9,background:i.urgent?colors.secondary[50]:colors.primary[50],color:i.urgent?colors.secondary[700]:colors.primary[700],fontWeight:700}}>{i.category.slice(0,1)}</span><span style={{flex:1,minWidth:0}}><strong style={{fontSize:14,fontWeight:read.has(i.id)?400:700}}>{i.title}</strong><span style={{display:'block',fontSize:13,color:colors.content.secondary,overflowWrap:'anywhere'}}>{i.detail}</span></span><span style={{fontSize:11,color:colors.content.muted,flexShrink:0}}>{i.category}</span></Link><button disabled={busy||readUnavailable} aria-label={(read.has(i.id)?'Mark unread: ':'Mark read: ')+i.title} onClick={()=>void mark([i.id],!read.has(i.id))} style={{border:'1px solid '+colors.layout.divider,borderRadius:6,background:'transparent',color:colors.content.secondary,padding:'6px 10px',cursor:'pointer',fontSize:12,marginRight:12,flexShrink:0}}>{read.has(i.id)?'Mark unread':'Mark read'}</button></div>)}</div>)}
 </section>
}
