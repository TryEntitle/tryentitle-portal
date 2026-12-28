export function filterLeads(rows, filter, query = '') {
 const q = query.trim().toLowerCase()
 return rows.filter(r => (filter === 'All' || (filter === 'Open' ? !['Won','Lost'].includes(r.stage) : r.stage === filter)) && [r.company,r.contact,r.email,r.source].join(' ').toLowerCase().includes(q))
}
export function leadMetrics(rows) {
 const open = filterLeads(rows,'Open')
 return {open:open.length, won:filterLeads(rows,'Won').length, lost:filterLeads(rows,'Lost').length, pipeline:open.reduce((n,r)=>n+Number(r.value),0)}
}
