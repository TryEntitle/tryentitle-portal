export function searchCustomers<T extends {company:string|null;email:string|null}>(rows:T[],query:string):T[]
