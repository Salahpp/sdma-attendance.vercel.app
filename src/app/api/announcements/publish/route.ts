import { NextResponse } from "next/server";
import webpush from "web-push";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
export const runtime="nodejs";
export const maxDuration=60;
const managerRoles=["ceo","operations_manager","team_lead","office_admin"];
function admin(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw new Error("Push server configuration missing.");return createSupabaseClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})}
export async function POST(request:Request){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return NextResponse.json({error:"Authentication required."},{status:401});
 const {data:profile}=await supabase.from("profiles").select("role,is_active").eq("id",user.id).maybeSingle();if(!profile?.is_active||!managerRoles.includes(profile.role||""))return NextResponse.json({error:"Announcement manager access required."},{status:403});
 let body:any;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const title=typeof body?.title==="string"?body.title.trim():"",message=typeof body?.body==="string"?body.body.trim():"",priority=["normal","important","urgent"].includes(body?.priority)?body.priority:"normal",targetRoles=Array.isArray(body?.targetRoles)?body.targetRoles.filter((x:string)=>typeof x==="string"):[];
 if(!title||!message||title.length>160||message.length>5000)return NextResponse.json({error:"Enter a title and message within the allowed length."},{status:400});
 const {data:announcement,error}=await supabase.from("announcements").insert({title,body:message,priority,is_active:true,created_by:user.id,target_roles:targetRoles.length?targetRoles:null}).select("*").single();if(error)return NextResponse.json({error:error.message},{status:400});
 const db=admin();
 let recipientsQuery=db.from("profiles").select("id").eq("is_active",true);
 if(targetRoles.length)recipientsQuery=recipientsQuery.in("role",targetRoles);
 const {data:recipients,error:recipientError}=await recipientsQuery;
 if(recipientError)return NextResponse.json({success:true,announcement,pushSent:0,warning:"Announcement saved; audience lookup failed."});
 const ids=(recipients||[]).map(x=>x.id);
 if(!ids.length)return NextResponse.json({success:true,announcement,pushSent:0});
 const rows=ids.map(user_id=>({user_id,title:"New announcement: "+title,body:message,notification_type:"announcement",action_url:"/dashboard"}));
 const {error:notificationError}=await db.from("notifications").insert(rows);
 if(notificationError)return NextResponse.json({success:true,announcement,pushSent:0,warning:"Announcement saved; in-app notifications could not be created."});
 const publicKey=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,privateKey=process.env.VAPID_PRIVATE_KEY,subject=process.env.VAPID_SUBJECT||"mailto:admin@shahdigitalmarketing.com";
 if(!publicKey||!privateKey)return NextResponse.json({success:true,announcement,pushSent:0,warning:"Web Push keys are not configured yet."});
 webpush.setVapidDetails(subject,publicKey,privateKey);
 const {data:subs}=await db.from("web_push_subscriptions").select("user_id,endpoint,p256dh,auth").in("user_id",ids);
 let pushSent=0;const stale:string[]=[];
 await Promise.all((subs||[]).map(async s=>{try{await webpush.sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth}},JSON.stringify({title:"ഒരു അറിയിപ്പ് ഉണ്ട്",body:"Check your notification",url:"/dashboard?section=announcements",tag:"announcement-"+announcement.id}),{TTL:86400});pushSent++}catch(e:any){if(e?.statusCode===404||e?.statusCode===410)stale.push(s.endpoint);else console.error("[push] delivery failed",e?.statusCode||e?.message)}}));
 if(stale.length)await db.from("web_push_subscriptions").delete().in("endpoint",stale);
 return NextResponse.json({success:true,announcement,pushSent,devices:(subs||[]).length});
}
