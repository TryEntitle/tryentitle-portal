'use client'
import {useEffect,useMemo,useState} from 'react'
import Link from 'next/link'
import {colors} from '@/lib/theme'
import {buildSeries,currency,resolveWindow,sumInWindow,type OrderRow,type Range} from '@/lib/analytics'
import LineChart from '@/components/LineChart'
import DonutChart from '@/components/DonutChart'

type Lead={stage:string;value:number|string|null;source:string|null}
type Task={id:string;title:string;due_date:string|null}
type Props={orders:OrderRow[]|null;customers:number|null;leads:Lead[]|null;tasks:Task[]|null;limitedOrders:boolean;limitedLeads:boolean}
const stages=['New lead','Contacted','Discovery','Proposal','Negotiation','Won','Lost']
const panel={background:colors.layout.surface,border:'1px solid '+colors.layout.divider,borderRadius:8,minWidth:0}
const grid={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,300px),1fr))',gap:12}
const muted={fontSize:12,color:colors.content.secondary}
export default function DashboardOverview({orders,customers,leads,tasks,limitedOrders,limitedLeads}:Props){
 const [range,setRange]=useState<Range>('30d')
 // Date ranges follow the viewer's time zone, which the server doesn't know.
 const [ready,setReady]=useState(false)
 useEffect(()=>setReady(true),[])
 const {start,end}=useMemo(()=>resolveWindow(range),[range])
 const completed=useMemo(()=>sumInWindow(orders??[],start,end,r=>r.status==='completed'),[orders,start,end])
 const series=useMemo(()=>buildSeries(range,start,end,(orders??[]).filter(r=>r.status==='completed')),[range,start,end,orders])
 const open=(leads??[]).filter(l=>!['Won','Lost'].includes(l.stage))
 const pipeline=open.reduce((n,l)=>n+(Number(l.value)||0),0)
 const counts=stages.map(label=>({label,value:(leads??[]).filter(l=>l.stage===label).length}))
 const max=Math.max(1,...counts.map(c=>c.value))
 const sources=new Map<string,number>()
 for(const l of open){const key=l.source?.trim()||'Unspecified';sources.set(key,(sources.get(key)??0)+(Number(l.value)||0))}
 const sourceData=Array.from(sources,([label,value])=>({label,value})).filter(s=>s.value>0).sort((a,b)=>b.value-a.value)
 const top=sourceData.slice(0,5);if(sourceData.length>5)top.push({label:'Other sources',value:sourceData.slice(5).reduce((n,s)=>n+s.value,0)})
 const cards=[{label:'Completed order value',value:orders===null||limitedOrders?'Unavailable':ready?currency(completed.amount):'…',detail:'Selected period',href:'/admin/orders'},{label:'Customers',value:customers??'Unavailable',detail:'Registered customer accounts',href:'/admin/customers'},{label:'Open pipeline',value:leads===null||limitedLeads?'Unavailable':currency(pipeline),detail:leads===null||limitedLeads?'Incomplete data':open.length+' open leads',href:'/admin/crm'},{label:'Completed orders',value:orders===null||limitedOrders?'Unavailable':ready?completed.count:'…',detail:'Selected period',href:'/admin/orders'}]
 const header=(title:string,href:string,label:string)=><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,padding:'12px 14px',borderBottom:'1px solid '+colors.layout.divider}}><h2 style={{fontSize:14,fontWeight:600,margin:0}}>{title}</h2><Link href={href} style={{...muted,textDecoration:'none'}}>{label} →</Link></div>
 return <div style={{display:'grid',gap:12}}>
 <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:8,borderBottom:'1px solid '+colors.layout.divider,paddingBottom:10}}><strong style={{fontSize:14}}>Overview</strong><div style={{display:'flex',gap:4}}>{(['7d','30d','12m'] as Range[]).map(r=><button key={r} aria-pressed={range===r} onClick={()=>setRange(r)} style={{border:'1px solid '+colors.layout.divider,borderRadius:5,padding:'6px 10px',background:range===r?colors.primary[50]:colors.layout.surface,color:range===r?colors.primary[700]:colors.content.secondary,cursor:'pointer'}}>{r==='7d'?'7 days':r==='30d'?'30 days':'12 months'}</button>)}</div></div>
 {(orders===null||customers===null||leads===null||tasks===null||limitedOrders||limitedLeads)&&<div role="alert" style={{...panel,padding:12,color:colors.warning[700],fontSize:13}}>Some data is unavailable or exceeds the current reporting limit. Incomplete totals are withheld.</div>}
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,190px),1fr))',gap:12}}>{cards.map(c=><Link key={c.label} href={c.href} style={{...panel,padding:16,textDecoration:'none',color:colors.content.primary,display:'grid',gap:8}}><span style={muted}>{c.label}</span><strong style={{fontSize:24,fontWeight:600,overflowWrap:'anywhere'}}>{c.value}</strong><span style={muted}>{c.detail}</span></Link>)}</div>
 <div style={grid}><section style={panel}>{header('Completed order value','/admin/orders','Orders')}<div style={{padding:16}}>{orders===null||limitedOrders?<p style={muted}>Data unavailable.</p>:ready&&<LineChart key={range} data={series.map(s=>({label:s.label,value:s.sales}))} format={currency}/>}</div></section>
 <section style={panel}>{header('Pipeline by stage','/admin/crm','Leads')}<div style={{padding:16,display:'grid',gap:10}}>{leads===null||limitedLeads?<p style={muted}>Data unavailable.</p>:counts.map(c=><div key={c.label} style={{display:'grid',gridTemplateColumns:'90px 1fr 32px',alignItems:'center',gap:8,fontSize:12}}><span>{c.label}</span><div style={{height:10,background:colors.default[50],borderRadius:3}}><div style={{height:10,width:(c.value/max*100)+'%',background:c.label==='Won'?colors.success[500]:colors.primary[500],borderRadius:3}}/></div><span style={{textAlign:'right'}}>{c.value}</span></div>)}</div></section></div>
 <div style={grid}><section style={panel}>{header('Open pipeline by source','/admin/crm','Leads')}<div style={{padding:16}}>{leads===null||limitedLeads?<p style={muted}>Data unavailable.</p>:top.length?<DonutChart data={top} colors={[colors.primary[500],colors.secondary[500],colors.primary[300],colors.secondary[300],colors.default[500],colors.default[300]]} centerValue={currency(pipeline)} centerLabel="Open pipeline" legendAsPercent size={120}/>:<p style={muted}>No valued open leads yet.</p>}</div></section>
 <section style={panel}>{header('Upcoming and overdue tasks','/admin/crm','Tasks')}<div style={{padding:'0 14px'}}>{tasks===null?<p style={muted}>Tasks unavailable.</p>:tasks.length===0?<p style={muted}>No open tasks.</p>:tasks.map(t=><Link key={t.id} href="/admin/crm" style={{display:'flex',justifyContent:'space-between',gap:8,padding:'12px 0',borderBottom:'1px solid '+colors.layout.divider,textDecoration:'none',color:colors.content.primary,fontSize:13}}><span>{t.title}</span><span style={muted}>{t.due_date??'No deadline'}</span></Link>)}</div></section></div>
 </div>
}
