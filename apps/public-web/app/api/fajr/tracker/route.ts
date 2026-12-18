import {academyDb} from "../../../../lib/academyStore";
import {walletPassHash as hash} from "../../../../lib/academyWalletTicket";
import {sameOrigin,potluckBody} from "../../../../lib/potluckStore";
import {fajrSeasonEnd} from "@hbic/shared";
import {localDay,validDay,mark} from "../../../../lib/fajrTracker";
const reply=(data:object,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req:Request){
 let b;
 try{sameOrigin(req);b=await potluckBody(req) as unknown as {token:string;key:string;child:number;day:string;index:number;on:boolean}}catch{return reply({},400)}
 if(!b||![b.token,b.key].every(t=>typeof t==="string"&&/^[a-f0-9]{64}$/.test(t)))return reply({},400);
 const today=localDay(),write=b.child!==undefined;
 if(write&&(today>fajrSeasonEnd||!Number.isInteger(b.child)||typeof b.day!=="string"||!validDay(b.day,today)||!Number.isInteger(b.index)||b.index<0||b.index>4||typeof b.on!=="boolean"))return reply({},400);
 try{
 const db=academyDb(),id=hash(b.token);
 return await db.runTransaction(async tx=>{
 const booking=(await tx.get(db.collection("fajrBookings").doc(id))).data();
 if(!booking||(write&&!booking.children[b.child]))return reply({},404);
 if(booking.owner&&booking.owner!==hash(b.key))return reply({},403);
 const ref=db.collection("fajrPrayerLogs").doc(id);
 const prev=(await tx.get(ref)).data();
 if(prev&&prev.owner!==hash(b.key))return reply({},403);
 const logs=prev?.logs||{};
 if(write){
 const log=logs[b.child]||{};
 log[b.day]=mark(log[b.day]||0,b.index,b.on);
 logs[b.child]=log;
 tx.set(ref,{owner:hash(b.key),logs,updatedAt:new Date().toISOString()});
 }
 return reply({today,logs,names:booking.children.map((c:{name:string})=>c.name.split(" ")[0])})
 })
 }catch{return reply({},503)}
}
