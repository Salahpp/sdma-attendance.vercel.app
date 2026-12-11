import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:"Authentication required."},{status:401});
 const key=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
 if(!key)return NextResponse.json({configured:false},{status:200});
 return NextResponse.json({configured:true,publicKey:key});
}
