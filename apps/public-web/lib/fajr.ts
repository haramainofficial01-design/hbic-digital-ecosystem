export function saturday(now = new Date()) {
  const local = new Intl.DateTimeFormat("sv-SE", {timeZone:"America/Edmonton",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}).format(now);
  const day = new Date(local.slice(0,10)+"T12:00Z");
  day.setUTCDate(day.getUTCDate() + ((6-day.getUTCDay()) || (Number(local.slice(11,13))>=12 ? 7 : 0)));
  const date = day.toISOString().slice(0,10);
  return date < "2026-12-19" ? "2026-12-19" : date;
}
export function formatDay(date:string) {
  return new Date(date+"T12:00Z").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric",timeZone:"UTC"});
}
export type FajrPass = {date:string; count:number; reference:string};
export function parseFamily(value:unknown) {
  const b = value as Record<string,unknown>;
  if (!b || typeof b.phone !== "string" || typeof b.email !== "string" || !Array.isArray(b.children) || !b.children.length || b.children.length>20) return;
  const phone=b.phone.replace(/[ ().+-]/g,"").replace(/^1(?=\d{10}$)/,"");
  const email=b.email.trim().toLowerCase();
  if (!/^\d{10}$/.test(phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254) return;
  const names=new Set<string>(), children:{name:string;age:number}[]=[];
  for(const child of b.children){
    const name=typeof child?.name==="string"?child.name.normalize("NFKC").trim().replace(/\s+/g," "):"";
    if(!/^[\p{L}\p{M} .’'‐-]{1,90}$/u.test(name)||!/[\p{L}]/u.test(name)||names.has(name.toLowerCase())||typeof child.age!=="string"||!/^([0-9]|1[0-9])$/.test(child.age)) return;
    names.add(name.toLowerCase());
    children.push({name,age:Number(child.age)});
  }
  return {phone,email,children};
}
