"use client";
import Tracker from "./Tracker";
import {useState,useRef,useEffect} from "react";
import {formatDay,type FajrPass} from "../../lib/fajr";
import s from "./form.module.css";
type Booking=FajrPass & {token:string};
export default function Form({date}:{date:string}){
 const [ids,setIds]=useState([0]),seq=useRef(1),key=useRef("");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[booking,setBooking]=useState<Booking>();
 const [hasLog,setHasLog]=useState(false);
 const [previous,setPrevious]=useState<Booking[]>([]);
 const [family,remember]=useState<{email:string;phone:string;children:{name:string;age:string}[]}>();
 useEffect(()=>{try{const saved=JSON.parse(localStorage.fajrFamily||"null");if(saved?.children?.length&&!localStorage.getItem("fajr:"+date)){remember(saved);setIds(saved.children.map((_:unknown,i:number)=>i));seq.current=saved.children.length}}catch{}},[date]);
 const storage="fajr:"+date;
 useEffect(()=>{try{setHasLog(Object.keys(localStorage).some(k=>/^fajr:202[67]-/.test(k)));const saved=localStorage.getItem(storage);if(saved){const list:Booking[]=[JSON.parse(saved)].flat();setBooking(list[0]);setPrevious(list.slice(1))}}catch{}},[storage]);
 return <main className={s.page}><section className={s.panel}>
 <header><strong>MASJID BILAL　·　CALGARY</strong><h1>Rijal al Fajr</h1>
 <b>{formatDay(booking?.date||date)}</b><div>After Fajr · 20 Saddlestone Dr NE</div></header>
 {booking&&error&&<p role="alert">{error}</p>}
 {(hasLog||booking)&&<button className={s.jump} onClick={()=>document.getElementById("prayer-log")?.scrollIntoView({block:"start"})}>Open prayer tracker ↓</button>}
 {booking?<article role="status"><strong>BOOKING CONFIRMED</strong><h2>{booking.count} {booking.count===1?"child":"children"} registered</h2>
 <p>Keep this number for Saturday’s breakfast and activities.</p><h2>{booking.reference}</h2>
 {["Apple","Google"].map(kind=><a key={kind} href={"/api/fajr/wallet?kind="+kind.toLowerCase()+"&token="+booking.token}>Add to {kind} Wallet</a>)}
 <button onClick={()=>{key.current="";setPrevious([booking,...previous]);setBooking(undefined);remember(undefined);setIds([0])}}>Register another child</button></article>:
 <form key={family?"saved":"new"} onSubmit={async e=>{
   e.preventDefault();if(busy)return;
   const f=new FormData(e.currentTarget);
   setBusy(true);setError("");
   try{
    if(!key.current)key.current=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
    const details={email:f.get("email"),phone:f.get("phone"),children:ids.map(i=>({name:f.get("name"+i),age:f.get("age"+i)}))};
    const owner=localStorage.fajrOwner||Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
    localStorage.fajrOwner=owner;
    const res=await fetch("/api/fajr",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({date,token:key.current,owner,...details})});
    const data=await res.json();
    if(!res.ok||!data.reference){setError(data.error||"Please retry.");return}
    const booked={...data,token:key.current};setBooking(booked);
    try{localStorage.setItem(storage,JSON.stringify([booked,...previous]));if(f.get("remember"))localStorage.fajrFamily=JSON.stringify(details);else localStorage.removeItem("fajrFamily")}catch{setError("Keep your booking number. This device could not save your details.")}
    window.scrollTo(0,0);
   }catch{setError("Couldn’t confirm your registration. Please retry here.")}finally{setBusy(false)}
 }}>
 <h2>Register for event</h2><p>Every child must be registered for Saturday’s breakfast and activities. Please register separately each week.</p>
 <label>Parent’s phone<input required type="tel" name="phone" defaultValue={family?.phone} autoComplete="tel" placeholder="403 555 0123"/></label>
 <label>Email address<input required type="email" name="email" defaultValue={family?.email} autoComplete="email"/></label>
 {ids.map((id,i)=><fieldset key={id}><legend>Child {i+1}</legend><div>
 <label>Full name<input required name={"name"+id} defaultValue={family?.children[id]?.name} maxLength={90} autoComplete="off"/></label>
 <label>Age<input required name={"age"+id} defaultValue={family?.children[id]?.age} inputMode="numeric" pattern="[0-9]{1,2}" maxLength={2}/></label></div>
 {ids.length>1&&<button type="button" onClick={()=>setIds(ids.filter(n=>n!==id))}>Remove child {i+1}</button>}</fieldset>)}
 {ids.length<20&&<button type="button" onClick={()=>setIds([...ids,seq.current++])}>＋ Add another child</button>}
 <label><input type="checkbox" name="remember" style={{display:"inline",width:"auto"}} defaultChecked={!!family}/> Remember these details on my private device for next Saturday</label>
 <small>HBIC staff use these details to plan attendance and contact you about this event.</small>
 {error&&<p role="alert">{error}</p>}
 <button disabled={busy} type="submit">{busy?"Confirming…":"Confirm registration · "+ids.length+(ids.length===1?" child":" children")}</button>
 </form>}
 {previous.length>0&&<article><strong>OTHER BOOKINGS FOR THIS SATURDAY</strong>
 {previous.map(p=><button key={p.reference} onClick={()=>{setPrevious([...previous.filter(x=>x!==p),...(booking?[booking]:[])]);setBooking(p)}}>{p.reference} · {p.count} {p.count===1?"child":"children"}</button>)}</article>}
 <Tracker refresh={previous.length+(booking?1:0)}/>
 </section></main>
}
