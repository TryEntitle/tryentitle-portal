export function searchCustomers(rows, query) {
 const q=query.trim().toLowerCase()
 return rows.filter(r=>[r.company,r.email].join(' ').toLowerCase().includes(q))
}
