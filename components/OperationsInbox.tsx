'use client'
import {useMemo,useState} from 'react'
import Link from 'next/link'
import {colors} from '@/lib/theme'
export type InboxItem={id:string;category:'Tasks'|'Leads'|'Activity'|'Messages';title:string;detail:string;date:string;urgent:boolean;href:string}
const tabs=['All','Needs attention','Messages','Leads','Tasks','Activity'] as const
export default function OperationsInbox({items,incomplete}:{items:InboxItem[];incomplete:boolean}){
 const [tab,setTab]=useState<typeof tabs[number]>('All')
 const [query,setQuery]=useState('')
 const filtered=useMemo(()=>items.filter(i=>(tab==='All'||(tab==='Needs attention'?i.urgent:i.category===tab))&&[i.title,i.detail].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>Number(b.urgent)-Number(a.urgent)||Date.parse(b.date)-Date.parse(a.date)),[items,tab,query])
 const groups=[{label:'Needs attention',rows:filtered.filter(i=>i.urgent)},{label:'Recent updates',rows:filtered.filter(i=>!i.urgent)}]
 return <section style={{background:colors.layout.surface,border:'1px solid '+colors.layout.divider,borderRadius:14,overflow:'hidden'}}>
 <div style={{padding:16,display:'flex',flexWrap:'wrap',gap:8,borderBottom:'1px solid '+colors.layout.divider}}>
 {tabs.map(t=><button key={t} onClick={()=>setTab(t)} aria-pressed={tab===t} style={{border:0,borderRadius:7,padding:'8px 12px',cursor:'pointer',background:tab===t?colors.primary[50]:'transparent',color:tab===t?colors.primary[700]:colors.content.secondary,fontWeight:tab===t?600:400}}>{t} <small>{items.filter(i=>t==='All'||(t==='Needs attention'?i.urgent:i.category===t)).length}</small></button>)}
 <input aria-label="Search inbox" placeholder="Search inbox..." value={query} onChange={e=>setQuery(e.target.value)} style={{flex:'1 1 180px',minWidth:0,padding:8,border:'1px solid '+colors.layout.divider,borderRadius:8}}/>
 </div>
 {incomplete&&<p role="alert" style={{padding:'0 16px',color:colors.danger[600]}}>Some sources are unavailable. Refresh to retry.</p>}
 {filtered.length===0&&<p style={{padding:32,textAlign:'center',color:colors.content.secondary}}>You're all caught up in this view.</p>}
 {groups.map(g=>g.rows.length>0&&<div key={g.label}><h3 style={{fontSize:12,padding:'10px 18px',margin:0,background:colors.layout.background,color:colors.content.secondary}}>{g.label}</h3>{g.rows.map(i=><Link key={i.id} href={i.href} style={{display:'flex',gap:12,alignItems:'center',padding:'14px 18px',borderBottom:'1px solid '+colors.layout.divider,textDecoration:'none',color:colors.content.primary}}><span style={{width:34,height:34,flexShrink:0,display:'grid',placeItems:'center',borderRadius:9,background:i.urgent?colors.secondary[50]:colors.primary[50],color:i.urgent?colors.secondary[700]:colors.primary[700],fontWeight:700}}>{i.category.slice(0,1)}</span><span style={{flex:1,minWidth:0}}><strong style={{fontSize:14}}>{i.title}</strong><span style={{display:'block',fontSize:13,color:colors.content.secondary,overflowWrap:'anywhere'}}>{i.detail}</span></span><span style={{fontSize:11,color:colors.content.muted,flexShrink:0}}>{i.category}</span></Link>)}</div>)}
 </section>
}
