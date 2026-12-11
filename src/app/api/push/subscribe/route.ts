import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
export const runtime="nodejs";
function admin(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw new Error("Push server configuration missing.");return createSupabaseClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})}
export async function POST(request:Request){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return NextResponse.json({error:"Authentication required."},{status:401});
 let body:any;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid subscription."},{status:400})}
 const sub=body?.subscription;if(!sub?.endpoint||!sub?.keys?.p256dh||!sub?.keys?.auth)return NextResponse.json({error:"Invalid push subscription."},{status:400});
 try{const db=admin();const {error}=await db.from("web_push_subscriptions").upsert({user_id:user.id,endpoint:sub.endpoint,p256dh:sub.keys.p256dh,auth:sub.keys.auth,updated_at:new Date().toISOString()},{onConflict:"endpoint"});if(error)throw error;return NextResponse.json({success:true})}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to save subscription."},{status:500})}
}
export async function DELETE(request:Request){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return NextResponse.json({error:"Authentication required."},{status:401});
 let body:any;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 if(typeof body?.endpoint!=="string")return NextResponse.json({error:"Missing endpoint."},{status:400});
 try{const db=admin();const {error}=await db.from("web_push_subscriptions").delete().eq("user_id",user.id).eq("endpoint",body.endpoint);if(error)throw error;return NextResponse.json({success:true})}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to remove subscription."},{status:500})}
}
