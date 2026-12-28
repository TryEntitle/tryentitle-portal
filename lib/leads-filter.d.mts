type Row = {company:string;contact:string;email:string;source:string;stage:string;value:number}
export function filterLeads<T extends Row>(rows:T[],filter:'Open'|'Won'|'Lost'|'All',query?:string):T[]
export function leadMetrics(rows:Row[]):{open:number;won:number;lost:number;pipeline:number}
