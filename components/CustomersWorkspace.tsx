'use client'
import {useState} from 'react'
import Link from 'next/link'
import {colors} from '@/lib/theme'
import {currency} from '@/lib/analytics'
import {labelFor} from '@/lib/customers'
import StatusBadge from '@/components/StatusBadge'
import {searchCustomers} from '@/lib/customer-search.mjs'
type Row={id:string;company:string|null;email:string|null;created_at:string|null;orderCount:number;spent:number;status:'new'|'active'|'inactive'}
export default function CustomersWorkspace({rows,ordersComplete,customersComplete}:{rows:Row[];ordersComplete:boolean;customersComplete:boolean}){
 const [query,setQuery]=useState('')
 const listed=searchCustomers(rows,query)
 return <section style={{minWidth:0,display:'grid',gap:16}}>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(180px,100%),1fr))',gap:12}}>
 {([['Loaded customers',rows.length],['Customers with orders',ordersComplete?rows.filter(r=>r.orderCount>0).length:'Unavailable'],['Non-cancelled order value',ordersComplete?currency(rows.reduce((n,r)=>n+r.spent,0)):'Unavailable']] as const).map(([label,value])=><div key={label} style={{background:colors.layout.surface,border:'1px solid '+colors.layout.divider,borderRadius:8,padding:16}}><div style={{fontSize:13,color:colors.content.secondary}}>{label}</div><strong style={{fontSize:24}}>{value}</strong></div>)}
 </div>
 <p style={{fontSize:13,margin:0}}>Metrics cover loaded customer records only (maximum 1,000). Order value is not necessarily collected revenue.</p>
 {!customersComplete&&<p role="alert">Customer results may be incomplete.</p>}
 {!ordersComplete&&<p role="alert">Order data is incomplete or unavailable. Order totals and derived statuses are hidden.</p>}
 <div style={{background:colors.layout.surface,border:'1px solid '+colors.layout.divider,borderRadius:8,padding:16,minWidth:0}}>
 <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12}}><h2 style={{fontSize:18,margin:0}}>All customers</h2><label style={{display:'grid',gap:4,fontSize:13}}>Search company or email<input type="search" value={query} onChange={e=>setQuery(e.target.value)} style={{padding:9,border:'1px solid '+colors.layout.divider,borderRadius:6,maxWidth:'100%'}}/></label></div>
 <p role="status">{listed.length} matching loaded customers</p>
 <div role="region" aria-label="Scrollable customer table" tabIndex={0} style={{overflowX:'auto',maxWidth:'100%'}}>
 <table style={{width:'100%',minWidth:650,borderCollapse:'collapse',textAlign:'left',fontSize:13}}><caption style={{textAlign:'left',padding:8}}>Open a customer to view their existing record and order history.</caption><thead><tr>{['Customer','Email','Orders','Order value','Joined','Derived status'].map(h=><th key={h} scope="col" style={{padding:10}}>{h}</th>)}</tr></thead><tbody>{listed.map(c=><tr key={c.id} style={{borderTop:'1px solid '+colors.layout.divider}}><td style={{padding:10}}><Link href={'/admin/customers/'+c.id} style={{color:colors.primary[600],fontWeight:600}}>{labelFor(c.company,c.email)}</Link></td><td>{c.email||'—'}</td><td>{ordersComplete?c.orderCount:'—'}</td><td>{ordersComplete?currency(c.spent):'—'}</td><td suppressHydrationWarning>{c.created_at?new Date(c.created_at).toLocaleDateString():'—'}</td><td>{ordersComplete?<StatusBadge status={c.status}/>:'—'}</td></tr>)}</tbody></table>
 </div>{!listed.length&&<p>{rows.length?'No matching customers.':customersComplete?'No customers yet.':'No customer records available.'}</p>}
 <p style={{fontSize:12,color:colors.content.secondary}}>Status is derived from order count and join date, not a stored customer lifecycle field.</p>
 </div></section>
}
