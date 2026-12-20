import { useEffect, useState, useRef } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { View, Pressable, Keyboard, KeyboardAvoidingView, Platform, Linking } from "react-native";
import { receiptProblem, methodsForReceipt, receiptMethodLabel, receiptText, type ReceiptMethod, type TaxRequest } from "@hbic/shared";
import { AppScreen } from "../src/components/AppScreen";
import { AppButton } from "../src/components/AppButton";
import { SectionHeader } from "../src/components/SectionHeader";
import { Text, TextInput } from "../src/i18n/LocalizedText";
import { useAppTheme } from "../src/theme/ThemeProvider";

/** Android (edge-to-edge) leaves a navigation-bar-sized gap if KeyboardAvoidingView stays enabled after the keyboard hides. */
function useAndroidKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const shown = Keyboard.addListener("keyboardDidShow", () => setOpen(true));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setOpen(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);
  return open;
}

export default function TaxReceipt() {
  const androidKeyboardOpen = useAndroidKeyboardOpen();
  const router = useRouter();
  const { theme: { colors: c, ...theme } } = useAppTheme();
  const [d,set] = useState<TaxRequest>({name:"",address:"",phone:"",email:"",amount:"",methods:[],digits:"",other:"",year:"2026"});
  const lock = useRef(false);
  const [busy,wait] = useState(false), [done,finish] = useState(false), [error,warn] = useState("");
  const back = () => router.canGoBack() ? router.back() : router.replace("/" as never);
  const red = theme.mode === "dark" ? "#ffabab" : "#b42332";
  function toggle(method: ReceiptMethod) {
    set(current => {
      const methods = current.methods.includes(method)
        ? current.methods.filter(m => m !== method)
        : [...current.methods, method];
      return {...current, methods, digits: methods.includes("Card") ? current.digits : "",
        other: methods.includes("Other") ? current.other : ""};
    });
    warn("");
  }
  function field(k:Exclude<keyof TaxRequest,"methods">,label:string,placeholder="",hint="") {
    return <View style={{gap:6}}>
      <Text style={{color:c.text,fontWeight:"600",fontSize:16}}>{label}</Text>
      {/* A visible hint, not a long placeholder: Android clips a placeholder that wraps in a single-line field. */}
      {hint?<Text style={{color:c.muted}}>{hint}</Text>:null}
      <TextInput accessibilityLabel={label} accessibilityHint={hint||undefined} value={d[k]} editable={!busy} placeholder={placeholder}
        placeholderTextColor={c.muted} maxLength={k==="year"?4:250}
        autoCapitalize={k==="email"?"none":"words"} autoCorrect={false}
        keyboardType={k==="phone"?"phone-pad":k==="amount"?"decimal-pad":k==="year"?"number-pad":k==="email"?"email-address":
          k==="digits"&&Platform.OS==="ios"?"numbers-and-punctuation":"default"}
        onChangeText={v=>{set({...d,[k]:v});warn("")}}
        style={{fontSize:17,minHeight:52,padding:13,color:c.text,backgroundColor:c.cardStrong,borderRadius:14,borderColor:c.border,borderWidth:1}}/>
    </View>
  }
  async function submit(){
    if(lock.current)return;
    const data={...d,name:d.name.trim(),address:d.address.trim(),email:d.email.trim(),digits:d.digits.trim()};
    const problem=receiptProblem(data);
    if(problem){warn(problem);return}
    lock.current=true;wait(true);warn("");
    const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),15000);
    try {
      const origin=(process.env.EXPO_PUBLIC_API_URL || "https://hbic.ca").replace(/\/$/,"");
      const r=await fetch(origin+"/api/tax-receipt",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),signal:abort.signal});
      if(r.status===503 && (await r.json()).ok===false){
        const body = receiptText(data);
        warn("Tap Send in your email app to finish. If you already sent the email, you can close this form.");
        await Linking.openURL("mailto:donation@hbic.ca?subject=Donation%20tax%20receipt%20request&body="+encodeURIComponent(body))
          .catch(()=>warn("No email app opened. Please email your details to donation@hbic.ca."));
      } else if(r.ok && (await r.json()).ok) finish(true);
      else warn(r.status===429?"Please wait 10 minutes before trying again.":"We couldn’t confirm submission. Please try again later.");
    }catch{warn("We couldn’t confirm submission. Check your connection and try again.")}
    finally{clearTimeout(timer);lock.current=false;wait(false)}
  }
  return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==="ios"?"padding":"height"} enabled={Platform.OS==="ios"||androidKeyboardOpen}><AppScreen>
    <AppButton variant="ghost" label={done?"Done":"Back"} onPress={back} disabled={busy}/>
    {done?<SectionHeader title="Request sent" subtitle="Thank you. Our team will review your donation details and email your receipt in January or February."/>:
    <View style={{gap:18,width:"100%",maxWidth:620,alignSelf:"center",paddingBottom:40}}>
      <SectionHeader title="Donation tax receipt" subtitle="Use the name and mailing address you want on your receipt. This request won’t charge you."/>
      {field("name","Full legal name")}
      {field("address","Full mailing address","","Street, city, province, postal code and country")}
      {field("email","Email address")}
      {field("phone","Phone number")}
      <SectionHeader title="Your donations" subtitle="Enter the total for all payment methods combined."/>
      {field("year","Donation year")}
      {field("amount","Total donated (CAD)","0.00")}
      <View style={{gap:6}}>
        <Text style={{color:c.text,fontWeight:"600",fontSize:16}}>How did you donate?</Text>
        <Text style={{color:c.muted}}>Select all that apply.</Text>
      </View>
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
        {methodsForReceipt.map(method => {
          const checked = d.methods.includes(method);
          const label = receiptMethodLabel(method);
          const color = checked ? "#fff" : c.text;
          return <Pressable key={method} accessibilityRole="checkbox" accessibilityLabel={label}
            accessibilityState={{checked,disabled:busy}} disabled={busy} onPress={()=>toggle(method)}
            style={({pressed})=>({flexDirection:"row",alignItems:"center",gap:8,maxWidth:"100%",
              backgroundColor:checked?"#00656b":c.tintSoft,padding:14,borderRadius:18,minHeight:48,opacity:pressed?0.8:1})}>
            <Ionicons name={checked?"checkbox":"square-outline"} size={21} color={color} accessible={false}/>
            <Text style={{color,flexShrink:1,fontWeight:"600",fontSize:16}}>{label}</Text>
          </Pressable>;
        })}
      </View>
      {d.methods.includes("Card") && field("digits","Last four digits of each card","1234, 5678")}
      {d.methods.includes("Other") && field("other","Other payment method")}
      <Text style={{color:c.muted}}>Your details go to donation@hbic.ca. If your email app opens, tap Send to finish. Never include a full card number or security code.</Text>
      <Text style={{color:red,fontWeight:"700",fontSize:16}}>Donation receipts will be issued in January or February.</Text>
      {!!error && <Text accessibilityRole="alert" style={{color:red}}>{error}</Text>}
      <AppButton label={busy?"Sending…":"Submit request"} disabled={busy} onPress={submit}/>
    </View>}
  </AppScreen></KeyboardAvoidingView>
}
