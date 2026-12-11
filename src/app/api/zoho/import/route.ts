import { NextRequest,NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth/profile";
const allowed=["ceo","operations_manager","accounts"];
const supabaseUrl=()=>process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL||"";
async function connection(){
 const url=supabaseUrl(),key=process.env.SUPABASE_SERVICE_ROLE_KEY||"";if(!url||!key)throw Error("Server-side Supabase configuration is missing.");
 const r=await fetch(url+"/rest/v1/zoho_connections?id=eq.primary&select=*",{headers:{apikey:key,authorization:"Bearer "+key},cache:"no-store"});if(!r.ok)throw Error("Unable to read Zoho connection.");
 const rows=await r.json(),row=rows?.[0];if(!row?.refresh_token)throw Error("Zoho Books is not connected.");
 const tr=await fetch(row.accounts_domain+"/oauth/v2/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"refresh_token",client_id:process.env.ZOHO_CLIENT_ID||"",client_secret:process.env.ZOHO_CLIENT_SECRET||"",refresh_token:row.refresh_token}),cache:"no-store"});
 const td=await tr.json();if(!tr.ok||!td.access_token)throw Error(td.error||"Zoho token refresh failed.");
 const orgR=await fetch(row.api_domain+"/books/v3/organizations",{headers:{Authorization:"Zoho-oauthtoken "+td.access_token},cache:"no-store"}),orgD=await orgR.json();if(!orgR.ok||orgD.code!==0)throw Error(orgD.message||"Zoho organization lookup failed.");
 return {url,key,api:row.api_domain,token:td.access_token,org:orgD.organizations?.[0]};
}
async function fetchAll(api:string,token:string,path:string,orgId:string){
 let page=1;const all:any[]=[];for(let i=0;i<50;i++){const r=await fetch(api+"/books/v3/"+path+"?organization_id="+encodeURIComponent(orgId)+"&page="+page+"&per_page=200",{headers:{Authorization:"Zoho-oauthtoken "+token},cache:"no-store"});const d=await r.json();if(!r.ok||d.code!==0)throw Error(d.message||("Zoho "+path+" import failed."));all.push(...(d[path]||[]));if(!d.page_context?.has_more_page)break;page++;}return all;
}
export async function POST(req:NextRequest){
 try{
  const {profile}=await requireProfile();if(!allowed.includes(profile.role))return NextResponse.json({error:"Access denied."},{status:403});
  const body=await req.json(),entities=Array.isArray(body.entities)?body.entities:[],supported=["contacts","invoices","bills","expenses","customerpayments","vendorpayments","chartofaccounts"];
  if(!entities.length||entities.some((x:string)=>!supported.includes(x)))return NextResponse.json({error:"Invalid Zoho entity list."},{status:400});
  const z=await connection();if(!z.org?.organization_id)throw Error("Zoho organization is missing.");
  const baseHeaders={apikey:z.key,authorization:"Bearer "+z.key,"content-type":"application/json"};
  const batchR=await fetch(z.url+"/rest/v1/accounting_import_batches",{method:"POST",headers:{...baseHeaders,Prefer:"return=representation"},body:JSON.stringify({source_system:"zoho_books",organization_name:z.org.name,status:"running",imported_by:profile.id,metadata:{organization_id:z.org.organization_id,entities}}),cache:"no-store"});
  const batchData=await batchR.json();if(!batchR.ok||!batchData?.[0]?.id)throw Error("Could not create migration batch.");
  const batchId=batchData[0].id;let total=0;const counts:Record<string,number>={};
  for(const entity of entities){const rows=await fetchAll(z.api,z.token,entity,z.org.organization_id);counts[entity]=rows.length;total+=rows.length;
   const payload=rows.map((raw:any)=>({batch_id:batchId,source_entity:entity,external_id:String(raw.contact_id||raw.invoice_id||raw.bill_id||raw.expense_id||raw.payment_id||raw.account_id||raw.id||""),raw_data:raw,row_status:"staged"}));
   for(let i=0;i<payload.length;i+=100){const r=await fetch(z.url+"/rest/v1/accounting_import_rows",{method:"POST",headers:{...baseHeaders,Prefer:"return=minimal"},body:JSON.stringify(payload.slice(i,i+100)),cache:"no-store"});if(!r.ok)throw Error("Could not stage "+entity+" rows: "+(await r.text()).slice(0,250));}
  }
  const update=await fetch(z.url+"/rest/v1/accounting_import_batches?id=eq."+batchId,{method:"PATCH",headers:{...baseHeaders,Prefer:"return=minimal"},body:JSON.stringify({status:"staged",row_count:total,metadata:{organization_id:z.org.organization_id,entities,counts},completed_at:new Date().toISOString()}),cache:"no-store"});
  if(!update.ok)throw Error("Rows were staged but the batch could not be finalized.");
  return NextResponse.json({batchId,total,counts,summary:Object.entries(counts).map(([k,v])=>k+": "+v).join(" · ")+" · Total staged: "+total});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Zoho import failed."},{status:400});}
}
