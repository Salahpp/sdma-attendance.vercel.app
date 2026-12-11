"use client";
import {useEffect,useState} from "react";
import {BellRing,CheckCircle2,Loader2} from "lucide-react";
function decodeKey(value:string){const pad="=".repeat((4-value.length%4)%4);const raw=atob((value+pad).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
export function PwaRegister(){
 const [state,setState]=useState<"idle"|"loading"|"enabled"|"unsupported"|"error">("idle");
 const [message,setMessage]=useState("");
 useEffect(()=>{if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>undefined)},[]);
 async function enable(){
  setState("loading");setMessage("");
  try{
   if(!("serviceWorker"in navigator)||!("PushManager"in window)||!("Notification"in window)){setState("unsupported");setMessage("This browser does not support web push.");return}
   const keyRes=await fetch("/api/push/key",{cache:"no-store"});const keyData=await keyRes.json();if(!keyRes.ok||!keyData.configured||!keyData.publicKey)throw new Error("Push keys are not configured on the Preview environment.");
   const permission=await Notification.requestPermission();if(permission!=="granted")throw new Error("Please allow notifications in your browser settings.");
   const registration=await navigator.serviceWorker.ready;
   let subscription=await registration.pushManager.getSubscription();
   if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(keyData.publicKey)});
   const saved=await fetch("/api/push/subscribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({subscription:subscription.toJSON()})});
   const result=await saved.json();if(!saved.ok)throw new Error(result.error||"Could not save this device.");
   setState("enabled");setMessage("This device will receive announcement push alerts.");
  }catch(e){setState("error");setMessage(e instanceof Error?e.message:"Unable to enable push notifications.");}
 }
 return <div className="push-setup-widget"><button type="button" onClick={()=>void enable()} disabled={state==="loading"||state==="enabled"} className={state==="enabled"?"push-setup-button enabled":"push-setup-button"}>{state==="loading"?<Loader2 size={16} className="spin"/>:state==="enabled"?<CheckCircle2 size={16}/>:<BellRing size={16}/>}<span>{state==="loading"?"Setting up…":state==="enabled"?"Push enabled":"Enable phone alerts"}</span></button>{message&&<small role="status">{message}</small>}</div>;
}
