"use client";
import {useEffect,useState} from "react";
import {fajrSeasonEnd} from "@hbic/shared";
import {prayers,start,shift,totals,type Log} from "../../lib/fajrTracker";
import s from "./form.module.css";
type Result={today:string;names:string[];logs:Record<number,Log>};
export default function Tracker({refresh}:{refresh:number}){
 const [profiles,setProfiles]=useState<{token:string;reference:string;date:string}[]>([]);
 const [profile,pick]=useState(0),[child,choose]=useState(0),[day,date]=useState("");
 const [data,show]=useState<Result>(),[busy,wait]=useState(false),[error,fail]=useState(false);
 useEffect(()=>{
 try{
 const saved=Object.keys(localStorage).filter(k=>/^fajr:202[67]-/.test(k)).sort().flatMap(k=>[JSON.parse(localStorage[k])].flat());
 setProfiles(saved.filter(b=>b?.token&&b.reference))
 }catch{fail(true)}
 },[refresh]);
 const token=profiles[profile]?.token;
 async function load(change?:object){
 wait(true);fail(false);
 try{
 const key=localStorage.fajrOwner||Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
 localStorage.fajrOwner=key;
 const res=await fetch("/api/fajr/tracker",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,key,...change})});
 if(!res.ok)throw Error();
 const next:Result=await res.json();
 show(next);date(d=>d||next.today)
 }catch{fail(true)}finally{wait(false)}
 }
 useEffect(()=>{if(token){show(undefined);choose(0);void load()}},[token]);
 if(!token)return null;
 const log=data?.logs[child]||{},mask=log[day]||0;
 const from=day?shift(day,-((new Date(day+"T12:00Z").getUTCDay()+1)%7)):start;
 const count=totals(log,from,shift(from,6));
 return <article className={s.track} id="prayer-log">
 <h2>Masjid prayer tracker</h2>
 {profiles.length>1&&<label>Registration<select disabled={busy} value={profile} onChange={e=>pick(+e.target.value)}>{profiles.map((p,i)=><option key={p.reference} value={i}>{p.date} · {p.reference}</option>)}</select></label>}
 {error&&<p role="alert">Couldn’t sync. Check your connection and <button disabled={busy} onClick={()=>load()}>Reload saved prayers</button></p>}
 {data&&data.today>fajrSeasonEnd?<p>This season has ended. JazakumAllahu khairan for joining us.</p>:data&&data.today<start?<p>Tracking opens Saturday, December 19. Come back on this device after Fajr.</p>:data&&<>
 <p>Parents, tap each prayer your child prayed at the masjid. Tap again to undo. HBIC staff can see your entries for prizes.</p>
 <div className={s.switcher}>{data.names.map((name,i)=><button disabled={busy} key={i} aria-pressed={i===child} onClick={()=>choose(i)}>{name}</button>)}</div>
 <label>Prayer date<input type="date" min={start} max={data.today} value={day} disabled={busy} onChange={e=>date(e.target.value)}/></label>
 {prayers.map((name,index)=><button key={name} disabled={busy||error||day<start||day>data.today} aria-pressed={!!(mask&(1<<index))} onClick={()=>load({child,day,index,on:!(mask&(1<<index))})}>{index===0?"Fajr at the masjid":name} <span>{mask&(1<<index)?"✓":"○"}</span></button>)}
 <p aria-live="polite">{busy?"Saving…":error?"Check saved entries": "Week of "+from+" · "+count.total+" prayers, including "+count.fajr+" Fajr"}</p>
 <strong>Program total · {totals(log,start,data.today).total}</strong>
 <small>Use this device and the original booking each week. Keep registering separately for Saturday breakfast.</small>
 </>}
 </article>
}
