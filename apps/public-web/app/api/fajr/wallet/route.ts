import { academyDb } from "../../../../lib/academyStore";
import { walletPassHash } from "../../../../lib/academyWalletTicket";
import { googleFajrPass } from "../../../../lib/academyGoogleWallet";
import { appleFajrPass } from "../../../../lib/academyWallet";

export const dynamic="force-dynamic";
export async function GET(req:Request){
  const params=new URL(req.url).searchParams, token=params.get("token")||"", kind=params.get("kind");
  const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};
  try{
    if(!/^[a-f0-9]{64}$/.test(token)||!["apple","google"].includes(kind||""))return new Response(null,{status:400,headers});
    const data=(await academyDb().collection("fajrBookings").doc(walletPassHash(token)).get()).data();
    if(!data||Date.parse(data.date+"T20:00Z")<=Date.now())return new Response("Booking unavailable.",{status:410,headers});
    const pass={date:data.date,count:data.children.length,reference:data.reference};
    if(kind==="google")return new Response(null,{status:303,headers:{...headers,Location:await googleFajrPass(pass)}});
    return new Response(new Uint8Array(await appleFajrPass(pass)),{headers:{...headers,"Content-Type":"application/vnd.apple.pkpass","Content-Disposition":"attachment; filename=Rijal-al-Fajr.pkpass"}});
  }catch{return new Response("Wallet is temporarily unavailable. Your registration is unchanged. Keep your confirmation number.",{status:503,headers})}
}
