import {datePartsInTimeZone,fajrSeasonEnd} from "@hbic/shared";
export const prayers=["Fajr","Dhuhr","Asr","Maghrib","Isha"];
export const start="2026-12-19";
export function localDay(now=new Date()){
 const {year,month,day}=datePartsInTimeZone(now);
 return new Date(Date.UTC(year,month-1,day)).toISOString().slice(0,10);
}
export function shift(date:string,days:number){
 return new Date(Date.parse(date+"T12:00Z")+days*86400000).toISOString().slice(0,10)
}
export function validDay(day:string,today:string){
 return /^202[67]-\d\d-\d\d$/.test(day)&&day>=start&&day<=today&&day<=fajrSeasonEnd&&Number.isFinite(Date.parse(day+"T12:00Z"))&&shift(day,0)===day
}
export type Log=Record<string,number>;
export function totals(log:Log,from:string,to:string){
 let total=0,fajr=0;
 for(const [date,mask] of Object.entries(log)){
 if(date<from||date>to)continue;
 fajr+=mask&1;
 prayers.forEach((_,i)=>{if(mask&(1<<i))total++})
 }
 return {total,fajr}
}
export function mark(old:number,index:number,on:boolean){
 if(!Number.isInteger(index)||index<0||index>=5||typeof on!=="boolean")throw Error("Invalid prayer");
 return on?old|(1<<index):old&~(1<<index)
}
