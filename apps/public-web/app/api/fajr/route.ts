import {fajrSeasonEnd} from "@hbic/shared";
import {shift,totals,start,localDay,type Log} from "../../../lib/fajrTracker";
import { randomBytes } from "node:crypto";
import { academyDb, academyAdmin, AcademyError } from "../../../lib/academyStore";
import { saturday, parseFamily } from "../../../lib/fajr";
import { walletPassHash as hash } from "../../../lib/academyWalletTicket";
import { jsonResponse, optionsResponse } from "../../../lib/api";
import { sameOrigin, potluckBody } from "../../../lib/potluckStore";

export const dynamic="force-dynamic";
export function OPTIONS(){return optionsResponse()}
const reply=(data:object,status=200)=>jsonResponse(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
  try{
    await academyAdmin(req);
    const date=new URL(req.url).searchParams.get("date")||saturday();
    if(!/^\d{4}-\d\d-\d\d$/.test(date))return reply({error:"Invalid date"},400);
    const docs=await academyDb().collection("fajrBookings").where("date","==",date).get();
    const rows=docs.docs.map(d=>{const {phone,email,reference,children}=d.data();return {phone,email,reference,children}});
    const db=academyDb();
    const records=await db.collection("fajrPrayerLogs").get();
    const families=records.empty?[]:await db.getAll(...records.docs.map(d=>db.collection("fajrBookings").doc(d.id)));
    const merged=new Map<string,{name:string;reference:string;log:Log}>();
    records.docs.forEach((record,i)=>{
      const family=families[i]?.data();
      family?.children.forEach((child:{name:string},index:number)=>{
        const entries=record.data().logs[index];
        if(!entries)return;
        const key=JSON.stringify([family.phone,child.name.toLowerCase()]);
        const row=merged.get(key)||{name:child.name,reference:family.reference,log:{} as Log};
        for(const day of Object.keys(entries))row.log[day]=(row.log[day]||0)|entries[day];
        merged.set(key,row);
      })
    });
    const weekStart=shift(date,-7);
    const scores=Array.from(merged.values(),({name,reference,log})=>({name,reference,week:totals(log,weekStart,shift(date,-1)),overall:totals(log,start,localDay())}));
    return reply({date,rows,scores,total:rows.reduce((n,r)=>n+r.children.length,0)});
  }catch(e){return reply({error:e instanceof AcademyError?e.message:"Unable to load registrations."},e instanceof AcademyError?e.status:503)}
}
export async function POST(req:Request){
  let body;
  try{sameOrigin(req); body=await potluckBody(req) as unknown as {date:string;token:string;owner?:string}}
  catch{return reply({error:"Please reopen registration."},400)}
  const family=parseFamily(body);
  if(!family||typeof body.token!=="string"||!/^([a-f0-9]{64})$/.test(body.token))return reply({error:"Check your phone, email and each child’s full name and age. Use a different name for each child."},400);
  const date=saturday();
  if(date>fajrSeasonEnd)return reply({error:"Registration has ended for this season."},409);
  if(body.date!==date)return reply({error:"The Saturday has changed. Refresh before registering."},409);
  try{
    const db=academyDb(), ref=db.collection("fajrBookings").doc(hash(body.token));
    const locks=family.children.flatMap(c=>[family.phone,family.email].map(contact=>db.collection("fajrSeats").doc(hash(JSON.stringify([date,contact,c.name.toLowerCase()])))));
    const hour=Math.floor(Date.now()/3600000);
    const rate=db.collection("fajrRate").doc(hash(hour+":"+(req.headers.get("x-vercel-forwarded-for")||req.headers.get("x-forwarded-for")||"local")));
    const result=await db.runTransaction(async tx=>{
      const prior=(await tx.get(ref)).data();
      if(prior&&(prior.date!==date||prior.email!==family.email||prior.phone!==family.phone||prior.children.length!==family.children.length||family.children.some((c,i)=>prior.children[i]?.name!==c.name||prior.children[i]?.age!==c.age)))throw new AcademyError("Your earlier submission was saved. Please contact Masjid Bilal before making changes.",409);
      if(prior)return {reference:prior.reference,date:prior.date,count:prior.children.length};
      const cms=(await tx.get(db.doc("cmsContent/published"))).data();
      if(!cms?.content?.events?.some((e:{id:string;status:string;lifecycle:string;archived?:boolean})=>e.id==="event-rijal-al-fajr"&&e.status==="published"&&e.lifecycle==="active"&&!e.archived))throw new AcademyError("Registration is closed.",409);
      const n=Number((await tx.get(rate)).data()?.count||0);
      if(n>=30)throw new AcademyError("Please try again later.",429);
      const taken=(await tx.getAll(...locks)).some(l=>l.exists);
      tx.set(rate,{count:n+1,expiresAt:new Date((hour+2)*3600000)});
      if(taken)return null;
      const reference="RF-"+randomBytes(6).toString("hex").toUpperCase();
      tx.create(ref,{...family,date,reference,...(body.owner&&/^[a-f0-9]{64}$/.test(body.owner)?{owner:hash(body.owner)}:{}),createdAt:new Date().toISOString()});
      for(const lock of locks)tx.create(lock,{reference});
      return {reference,date,count:family.children.length};
    });
    return result?reply(result):reply({error:"A child may already be registered. Add only new children or contact Masjid Bilal."},409);
  }catch(e){return reply({error:e instanceof AcademyError?e.message:"We couldn’t confirm your booking. Please retry."},e instanceof AcademyError?e.status:503)}
}
