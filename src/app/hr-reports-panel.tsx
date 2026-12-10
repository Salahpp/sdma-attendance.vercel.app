"use client";
import { useCallback,useEffect,useMemo,useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { RefreshCw,Users,Clock3,ClipboardCheck,Star,Download,FileDown,Search,AlertTriangle,CalendarCheck,CheckCircle2 } from "lucide-react";
type Row=Record<string,any>;
const indiaMonth=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit"}).format(new Date());
const MAX_SESSION_HOURS=16;
const fmtHours=(n:number)=>n.toFixed(1)+" h";
const csv=(v:any)=>'"'+String(v??"").replace(/"/g,'""')+'"';
export default function HrReportsPanel({role,userId}:{role:string;userId:string}){
 const db=useMemo(()=>createClient(),[]);
 const [staff,setStaff]=useState<Row[]>([]),[attendance,setAttendance]=useState<Row[]>([]),[reports,setReports]=useState<Row[]>([]),[tasks,setTasks]=useState<Row[]>([]),[reviews,setReviews]=useState<Row[]>([]);
 const [loading,setLoading]=useState(true),[month,setMonth]=useState(indiaMonth()),[error,setError]=useState(""),[search,setSearch]=useState(""),[filter,setFilter]=useState("all");
 const manager=["ceo","operations_manager","office_admin"].includes(role);
 const [savingReview,setSavingReview]=useState(""),[reviewDraft,setReviewDraft]=useState<Record<string,{rating:string;strengths:string;improvement_areas:string}>>({}),[notice,setNotice]=useState("");
 const start=month+"-01";const [year,monthNumber]=month.split("-").map(Number);const end=new Date(Date.UTC(year,monthNumber,1)).toISOString().slice(0,10);
 const load=useCallback(async()=>{
  if(!manager){setError("HR reports are restricted to CEO, Operations Manager and Office Admin.");setLoading(false);return;}
  setLoading(true);setError("");setNotice("");
  const [p,a,d,t,r]=await Promise.all([
   (db as any).from("profiles").select("id,full_name,role,is_active").eq("is_active",true).order("full_name"),
   (db as any).from("attendance").select("id,user_id,attendance_date,check_in,check_out,status,break_minutes").gte("attendance_date",start).lt("attendance_date",end),
   (db as any).from("daily_reports").select("user_id,report_type,report_date").gte("report_date",start).lt("report_date",end),
   (db as any).from("tasks").select("assigned_to,status,due_date,created_at,completed_at").gte("created_at",start).lt("created_at",end),
   (db as any).from("staff_performance_reviews").select("id,staff_id,review_month,rating,strengths,improvement_areas").eq("review_month",start)
  ]);
  const failed=[p,a,d,t,r].find(x=>x.error);
  if(failed){setError(failed.error.message);setLoading(false);return;}
  setStaff(p.data||[]);setAttendance(a.data||[]);setReports(d.data||[]);setTasks(t.data||[]);setReviews(r.data||[]);setLoading(false);
 },[db,manager,start,end]);
 useEffect(()=>{void load()},[load]);
 const rows=useMemo(()=>staff.map(person=>{
  const sessions=attendance.filter(x=>x.user_id===person.id);
  const attendanceDays=new Set(sessions.map(x=>x.attendance_date)).size;
  let minutes=0,openPunches=0,irregular=0;
  sessions.forEach(x=>{
   if(!x.check_in)return;
   if(!x.check_out){openPunches++;return;}
   const raw=(new Date(x.check_out).getTime()-new Date(x.check_in).getTime())/60000-Number(x.break_minutes||0);
   if(!Number.isFinite(raw)||raw<0||raw>MAX_SESSION_HOURS*60){irregular++;return;}
   minutes+=raw;
  });
  const staffReports=reports.filter(x=>x.user_id===person.id);
  const reportDays=new Set(staffReports.map(x=>x.report_date)).size;
  const assigned=tasks.filter(x=>x.assigned_to===person.id);
  const completed=assigned.filter(x=>x.status==="completed").length;
  const overdue=assigned.filter(x=>x.status!=="completed"&&x.due_date&&x.due_date<end).length;
  const review=reviews.find(x=>x.staff_id===person.id);
  const late=sessions.filter(x=>x.status==="late").length;
  const present=sessions.filter(x=>["present","late","half_day"].includes(x.status)).length;
  return {...person,sessions:sessions.length,attendanceDays,present,late,hours:minutes/60,openPunches,irregular,reportCount:staffReports.length,reportDays,assigned:assigned.length,completed,overdue,review};
 }),[staff,attendance,reports,tasks,reviews,end]);
 const visible=rows.filter(x=>(filter==="all"||(filter==="issues"&&(x.openPunches+x.irregular>0))||(filter==="review"&&!x.review))&&[x.full_name,x.role].join(" ").toLowerCase().includes(search.toLowerCase()));
 const totals=rows.reduce((a,x)=>({days:a.days+x.attendanceDays,hours:a.hours+x.hours,open:a.open+x.openPunches,irregular:a.irregular+x.irregular,completed:a.completed+x.completed,assigned:a.assigned+x.assigned,reportDays:a.reportDays+x.reportDays}),{days:0,hours:0,open:0,irregular:0,completed:0,assigned:0,reportDays:0});
 const exportCsv=()=>{const head=["Staff Member","Role","Attendance Days","Late Days","Working Hours","Open Punches","Irregular Sessions","Daily Reports","Report Days","Tasks Completed","Tasks Assigned","Overdue Tasks","Review Rating"];const lines=[head.map(csv).join(","),...visible.map(x=>[x.full_name,x.role,x.attendanceDays,x.late,fmtHours(x.hours),x.openPunches,x.irregular,x.reportCount,x.reportDays,x.completed,x.assigned,x.overdue,x.review?.rating??"Not reviewed"].map(csv).join(","))];const blob=new Blob(["\ufeff"+lines.join("\r\n")],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="SDMA-HR-Report-"+month+".csv";a.click();URL.revokeObjectURL(url);};
 const saveReview=async(person:Row)=>{const draft=reviewDraft[person.id]||{rating:String(person.review?.rating??""),strengths:person.review?.strengths||"",improvement_areas:person.review?.improvement_areas||""};const rating=Number(draft.rating);if(!rating||rating<1||rating>5){setError("Select a performance rating between 1 and 5.");return;}setSavingReview(person.id);setError("");const payload={staff_id:person.id,review_month:start,rating,strengths:draft.strengths.trim()||null,improvement_areas:draft.improvement_areas.trim()||null,reviewed_by:userId};const {error:e}=await (db as any).from("staff_performance_reviews").upsert(payload,{onConflict:"staff_id,review_month"});if(e)setError(e.message);else{setNotice("Performance review saved for "+person.full_name+".");setReviewDraft(p=>{const n={...p};delete n[person.id];return n});await load();}setSavingReview("");};
 return <section className="hr2">
  <div className="hr2-head"><div><span className="hr2-kicker">PEOPLE OPERATIONS</span><h2>HR & Staff Reports</h2><p>Monthly attendance, verified working hours, daily reporting, task delivery and staff reviews.</p></div><div className="hr2-actions"><button onClick={()=>void load()} disabled={loading}><RefreshCw size={15}/> Refresh</button><button onClick={exportCsv} disabled={loading}><Download size={15}/> Export CSV</button><button onClick={()=>window.print()}><FileDown size={15}/> Download PDF</button></div></div>
  <div className="hr2-filter"><label>Report month<input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label><span>{staff.length} active staff · {attendance.length} attendance records · {reports.length} reports · {tasks.length} tasks created</span></div>
  {error&&<p className="hr2-alert error" role="alert">{error}</p>}{notice&&<p className="hr2-alert success">{notice}</p>}
  <div className="hr2-kpis">
   <article><span><Users size={16}/> Active staff</span><b>{staff.length}</b><small>Currently active</small></article>
   <article><span><CalendarCheck size={16}/> Attendance days</span><b>{totals.days}</b><small>Staff attendance entries</small></article>
   <article><span><Clock3 size={16}/> Valid working hours</span><b>{fmtHours(totals.hours)}</b><small>Closed sessions up to {MAX_SESSION_HOURS}h</small></article>
   <article className={totals.open+totals.irregular?"attention":""}><span><AlertTriangle size={16}/> Punch issues</span><b>{totals.open+totals.irregular}</b><small>{totals.open} open · {totals.irregular} abnormal</small></article>
   <article><span><ClipboardCheck size={16}/> Task completion</span><b>{totals.assigned?Math.round(totals.completed/totals.assigned*100):0}%</b><small>{totals.completed}/{totals.assigned} tasks completed</small></article>
   <article><span><CheckCircle2 size={16}/> Daily report days</span><b>{totals.reportDays}</b><small>{reports.length} submitted reports</small></article>
  </div>
  <div className="hr2-table-head"><div><h3>Staff performance summary</h3><p>Review each staff member's monthly activity and flag attendance corrections.</p></div><div className="hr2-controls"><label><Search size={15}/><input placeholder="Search staff…" value={search} onChange={e=>setSearch(e.target.value)}/></label><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All staff</option><option value="issues">Attendance issues</option><option value="review">Review pending</option></select></div></div>
  {loading?<div className="hr2-empty">Loading monthly HR data…</div>:<div className="hr2-table-wrap"><table><thead><tr><th>Staff member</th><th>Attendance</th><th>Working hours</th><th>Daily reports</th><th>Tasks</th><th>Performance review</th></tr></thead><tbody>{visible.map(person=><tr key={person.id}>
   <td><b>{person.full_name}</b><small>{String(person.role).replaceAll("_"," ")}</small></td>
   <td><b>{person.attendanceDays} days</b><small>{person.late} late · {person.present} present</small>{person.openPunches>0&&<em className="issue"> {person.openPunches} open</em>}{person.irregular>0&&<em className="issue"> {person.irregular} abnormal</em>}</td>
   <td><b>{fmtHours(person.hours)}</b><small>Valid closed sessions only</small></td>
   <td><b>{person.reportCount}</b><small>{person.reportDays} reporting days</small></td>
   <td><b>{person.completed}/{person.assigned} completed</b><small>{person.overdue} overdue</small></td>
   <td>{person.review?.rating!=null?<span className="hr2-rating"><Star size={13}/>{person.review.rating}/5</span>:<span className="hr2-pending">Not reviewed</span>}
    <details className="hr2-review"><summary>{person.review?"Edit review":"Add review"}</summary><div className="hr2-review-form"><label>Rating<select value={reviewDraft[person.id]?.rating??String(person.review?.rating??"")} onChange={e=>setReviewDraft(p=>({...p,[person.id]:{rating:e.target.value,strengths:p[person.id]?.strengths??person.review?.strengths??"",improvement_areas:p[person.id]?.improvement_areas??person.review?.improvement_areas??""}}))}><option value="">Select</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}/5</option>)}</select></label><label>Strengths<textarea value={reviewDraft[person.id]?.strengths??person.review?.strengths??""} onChange={e=>setReviewDraft(p=>({...p,[person.id]:{rating:p[person.id]?.rating??String(person.review?.rating??""),strengths:e.target.value,improvement_areas:p[person.id]?.improvement_areas??person.review?.improvement_areas??""}}))}/></label><label>Improvement areas<textarea value={reviewDraft[person.id]?.improvement_areas??person.review?.improvement_areas??""} onChange={e=>setReviewDraft(p=>({...p,[person.id]:{rating:p[person.id]?.rating??String(person.review?.rating??""),strengths:p[person.id]?.strengths??person.review?.strengths??"",improvement_areas:e.target.value}}))}/></label><button onClick={()=>void saveReview(person)} disabled={savingReview===person.id}>{savingReview===person.id?"Saving…":"Save review"}</button></div></details>
   </td>
  </tr>)}</tbody></table>{visible.length===0&&<div className="hr2-empty">No staff match this filter.</div>}</div>}
  <p className="hr2-footnote"><AlertTriangle size={14}/> Sessions over {MAX_SESSION_HOURS} hours are excluded from working-hour totals and flagged for review. Open punches are not counted until checked out. Correct attendance records in the Attendance module.</p>
  <style jsx>{`
  .hr2{display:grid;gap:16px;color:var(--text,#17202b)}.hr2-head,.hr2-actions,.hr2-filter,.hr2-table-head,.hr2-controls{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.hr2-kicker{font-size:10px;letter-spacing:.16em;color:var(--muted,#89909a);font-weight:700}.hr2-head h2{font-size:24px;font-weight:750;margin:4px 0}.hr2-head p,.hr2-table-head p{font-size:13px;color:var(--muted,#7b8490);margin:0}.hr2-actions button{display:inline-flex;align-items:center;gap:7px;padding:9px 12px;border:1px solid var(--line,#e2e5e9);border-radius:9px;background:var(--panel,#fff);font-size:12px}.hr2-actions button:disabled{opacity:.5}.hr2-filter{background:var(--panel,#fff);border:1px solid var(--line,#e5e7eb);border-radius:12px;padding:12px 15px}.hr2-filter label{display:grid;gap:5px;font-size:11px;color:var(--muted,#7b8490)}.hr2-filter input{padding:8px 10px;border:1px solid var(--line,#ddd);border-radius:8px;color:var(--text,#222);background:var(--surface,#fff)}.hr2-filter span{font-size:11px;color:var(--muted,#7b8490)}.hr2-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.hr2-kpis article{border:1px solid var(--line,#e5e7eb);background:var(--panel,#fff);border-radius:12px;padding:13px;display:grid;gap:5px}.hr2-kpis article span{display:flex;align-items:center;gap:7px;color:var(--muted,#7b8490);font-size:11px}.hr2-kpis article b{font-size:23px;letter-spacing:-.03em}.hr2-kpis article small{font-size:10px;color:var(--muted,#8a919b)}.hr2-kpis article.attention{border-color:#f1c6c6;background:color-mix(in srgb,#ef4444 5%,var(--panel,#fff))}.hr2-table-head h3{font-size:16px;font-weight:700;margin:0 0 3px}.hr2-controls label{display:flex;align-items:center;gap:6px;border:1px solid var(--line,#ddd);border-radius:8px;padding:7px 9px}.hr2-controls input{border:0;outline:0;background:transparent;color:var(--text,#222);min-width:130px;font-size:12px}.hr2-controls select{border:1px solid var(--line,#ddd);border-radius:8px;padding:8px;background:var(--panel,#fff);color:var(--text,#222);font-size:12px}.hr2-table-wrap{overflow:auto;border:1px solid var(--line,#e5e7eb);border-radius:12px;background:var(--panel,#fff)}.hr2 table{border-collapse:collapse;width:100%;min-width:900px;font-size:12px}.hr2 th{text-align:left;background:var(--surface,#f8f9fb);color:var(--muted,#7b8490);font-size:10px;text-transform:uppercase;letter-spacing:.06em;padding:12px;border-bottom:1px solid var(--line,#e5e7eb);white-space:nowrap}.hr2 td{padding:12px;border-bottom:1px solid var(--line,#edf0f2);vertical-align:top}.hr2 td b{font-weight:650}.hr2 td small{display:block;color:var(--muted,#89909a);font-size:10px;margin-top:4px}.hr2 td em{display:inline-block;font-style:normal;font-size:10px;color:#b45309;margin-top:5px}.hr2 .issue{color:#b45309}.hr2-rating,.hr2-pending{display:inline-flex;align-items:center;gap:5px;font-size:11px}.hr2-rating{color:#b7791f}.hr2-pending{color:var(--muted,#89909a)}.hr2-review{margin-top:7px}.hr2-review summary{cursor:pointer;color:var(--accent,#dc2626);font-size:11px;font-weight:650}.hr2-review-form{display:grid;gap:7px;min-width:220px;padding:9px;border:1px solid var(--line,#e5e7eb);border-radius:9px;margin-top:7px}.hr2-review-form label{display:grid;gap:4px;font-size:10px;color:var(--muted,#7b8490)}.hr2-review-form select,.hr2-review-form textarea{padding:7px;border:1px solid var(--line,#ddd);border-radius:6px;background:var(--surface,#fff);color:var(--text,#222);font:inherit}.hr2-review-form textarea{min-height:50px;resize:vertical}.hr2-review-form button{padding:8px;border-radius:7px;background:#171717;color:white;font-size:11px}.hr2-filter,.hr2-kpis,.hr2-table-wrap{min-width:0}.hr2-alert{padding:10px 12px;border-radius:8px;font-size:12px}.hr2-alert.error{background:#fff0f0;color:#a12626}.hr2-alert.success{background:#effaf2;color:#176b36}.hr2-empty{padding:25px;text-align:center;color:var(--muted,#7b8490);font-size:13px}.hr2-footnote{display:flex;align-items:flex-start;gap:7px;color:var(--muted,#89909a);font-size:11px;margin:0}.hr2-footnote svg{flex-shrink:0}@media(max-width:760px){.hr2-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.hr2-head h2{font-size:20px}.hr2-actions{width:100%}.hr2-actions button{flex:1;justify-content:center}}@media print{.hr2-actions,.hr2-controls,.hr2-review{display:none!important}.hr2-table-wrap{overflow:visible;border:0}.hr2 table{min-width:0;font-size:8px}.hr2 th,.hr2 td{padding:5px}.hr2-kpis{grid-template-columns:repeat(3,1fr)}.hr2-kpis article{break-inside:avoid}.hr2{gap:8px}}
  `}</style>
 </section>
}
