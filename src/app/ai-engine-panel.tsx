"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { Sparkles, Loader2, Copy, RotateCcw, WandSparkles, PenLine, ListTodo, ChartNoAxesCombined, Megaphone, Bot, ArrowUpRight, ShieldCheck, CalendarDays } from "lucide-react";

const modes = [
  { id: "content", label: "Content Studio", hint: "Captions, reels & calendars", icon: PenLine },
  { id: "calendar", label: "Monthly AI Calendar", hint: "Plan a full month of content", icon: CalendarDays },
  { id: "task", label: "Smart Tasks", hint: "Plan and prioritize work", icon: ListTodo },
  { id: "report", label: "Report Analyst", hint: "Understand performance", icon: ChartNoAxesCombined },
  { id: "campaign", label: "Campaign Insights", hint: "Optimize ad campaigns", icon: Megaphone },
  { id: "general", label: "AI Assistant", hint: "Ask your agency copilot", icon: Bot }
] as const;

const suggestions: Record<(typeof modes)[number]["id"], string> = {
  content: "Create 5 Instagram content ideas for a premium interior design brand. Include hooks, captions and CTAs.",
  calendar: "Create a complete 30-day monthly content calendar for a premium interior design brand. Include date/day, content pillar, reel/carousel/static/story format, hook, caption, creative direction and CTA for every day. Balance awareness, education, trust, engagement and lead generation.",
  task: "Create a practical daily task checklist for a digital marketing team managing 5 client accounts.",
  report: "Analyze this month's campaign performance: Spend ₹25,000, leads 120, sales 8, revenue ₹1,20,000. Give CPL, ROAS and recommendations.",
  campaign: "Suggest a Meta Ads optimization plan for a local interior design lead generation campaign.",
  general: "Help me plan today's priorities as the founder of a digital marketing agency."
};

export default function AiEnginePanel({ userId }: { userId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [clients, setClients] = useState<{id:string;name:string}[]>([]);
  const [clientId, setClientId] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  useEffect(() => { void supabase.rpc("sdma_list_content_clients").then(({data,error}) => { if (!error) setClients(data || []); }); }, [supabase]);
  const [mode, setMode] = useState<(typeof modes)[number]["id"]>("content");
  const [provider, setProvider] = useState<"auto"|"gemini"|"groq"|"cohere">("auto");
  const [usedProvider, setUsedProvider] = useState("");
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);\n  const resultRef = useRef<HTMLElement | null>(null);\n  useEffect(() => { if (result) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [result]);

  async function generate() {
    if (!prompt.trim() || busy) return;
    setBusy(true); setError(""); setResult(""); setSavedMessage("");
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      let response;
      try {
        response = await fetch("/api/ai", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, prompt, provider }), signal: controller.signal
        });
      } finally { clearTimeout(timeout); }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error([data.error || "AI request failed.", ...(Array.isArray(data.diagnostics) ? data.diagnostics : [])].join(" — "));
      setResult(data.text || ""); setUsedProvider(data.provider || data.model || "Provider response");
    } catch (e) { setError(e instanceof Error && e.name === "AbortError" ? "AI request timed out after 30 seconds. Please check provider configuration and try again." : e instanceof Error ? e.message : "Unable to reach AI engine."); }
    finally { setBusy(false); }
  }

  const activeMode = modes.find(item => item.id === mode)!;
  return <div className="ai-engine">
    <section className="ai-hero">
      <div className="ai-hero-orb ai-orb-one"/><div className="ai-hero-orb ai-orb-two"/>
      <div className="ai-hero-content">
        <div className="ai-eyebrow"><span className="ai-live-dot"/> SHAH DIGITAL · INTELLIGENCE WORKSPACE</div>
        <div className="ai-hero-title"><div><h2>Meet your agency copilot.</h2><p>Think faster. Create better. Grow smarter.</p></div><span className="ai-hero-icon"><Sparkles size={28}/></span></div>
        <div className="ai-hero-bottom"><span><WandSparkles size={14}/> Cohere priority · Gemini + Groq fallback</span><span><ShieldCheck size={14}/> Private server-side API</span><span className="ai-free-pill">MULTI-PROVIDER</span></div>
      </div>
    </section>

    <div className="ai-workspace-grid">
      <section className="ai-main-card">
        <div className="ai-section-heading"><div><span className="ai-step">01 / CHOOSE A WORKSPACE</span><h3>What are we working on?</h3><p>Select an AI tool to get started.</p></div><Sparkles size={20}/></div>
        <div className="ai-mode-grid">{modes.map(({id,label,hint,icon:Icon})=><button type="button" key={id} onClick={()=>{setMode(id);setPrompt("");setResult("");setError("");}} className={mode===id?"ai-mode active":"ai-mode"}><span className="ai-mode-icon"><Icon size={19}/></span><span className="ai-mode-copy"><b>{label}</b><small>{hint}</small></span><ArrowUpRight size={15} className="ai-mode-arrow"/></button>)}</div>
        <div className="ai-divider"/>
        <div className="ai-section-heading ai-prompt-heading"><div><span className="ai-step">02 / YOUR BRIEF</span><h3>Give your copilot a direction</h3><p>Share the context. Get a useful first draft.</p></div><span className="ai-selected-label">{activeMode.label}</span></div>
        <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap",margin:"0 0 14px"}}><label htmlFor="ai-provider-select" style={{fontWeight:600}}>AI Provider</label><select id="ai-provider-select" value={provider} onChange={e=>setProvider(e.target.value as "auto"|"gemini"|"groq"|"cohere")} style={{padding:"10px 14px",border:"1px solid #d1d5db",borderRadius:10,background:"var(--background,white)",color:"inherit"}}><option value="auto">Auto (Cohere → Gemini → Groq fallback)</option><option value="gemini">Google Gemini only</option><option value="groq">Groq · Llama only</option><option value="cohere">Cohere only</option></select></div><textarea className="ai-prompt" value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={6000} rows={7} placeholder="Tell us what you want to create, analyze or plan..."/>
        <div className="ai-prompt-footer"><button type="button" className="ai-suggestion" onClick={()=>setPrompt(suggestions[mode])}><WandSparkles size={14}/> Try a sample prompt</button><span>{prompt.length.toLocaleString()}/6,000</span></div>
        {error && <div className="ai-error">{error}</div>}{usedProvider && <div className="ai-saved-message">Generated using: {usedProvider}</div>}
        <button type="button" disabled={!prompt.trim()||busy} onClick={generate} className="ai-generate">{busy?<Loader2 size={17} className="ai-spin"/>:<Sparkles size={17}/>} {busy?"Thinking...":"Generate with AI"} <ArrowUpRight size={16}/></button>
      </section>
      <aside className="ai-side-column">
        <section className="ai-side-card ai-side-feature"><span className="ai-side-icon"><Sparkles size={19}/></span><h3>Your ideas, upgraded.</h3><p>From campaign planning to daily operations, get a practical starting point in seconds.</p><div className="ai-feature-line"><span/> Ready for your next big idea</div></section>
        <section className="ai-side-card"><h4>QUICK START</h4><p>Not sure what to ask?</p>{["Build a monthly content calendar","Review campaign performance","Plan my team's daily tasks"].map((item,i)=><button key={item} type="button" className="ai-quick-link" onClick={()=>{setMode(i===0?"content":i===1?"report":"task");setPrompt(i===0?suggestions.content:i===1?suggestions.report:suggestions.task);setResult("");setError("");}}>{item}<ArrowUpRight size={14}/></button>)}</section>
        <div className="ai-safety-note"><ShieldCheck size={16}/><span><b>Human-approved by design</b><small>AI outputs are drafts. Nothing is sent, published or assigned automatically.</small></span></div>
      </aside>
    </div>
    {result && <section ref={resultRef} className="ai-result-card"><div className="ai-result-head"><div><span className="ai-step">YOUR GENERATED OUTPUT</span><h3>{activeMode.label} result</h3></div><div className="ai-result-actions"><button type="button" onClick={()=>navigator.clipboard.writeText(result)}><Copy size={14}/> Copy</button><button type="button" onClick={()=>{setResult("");setSavedMessage("");}}><RotateCcw size={14}/> Clear</button></div></div><pre>{result}</pre>{(mode === "content" || mode === "calendar" || mode === "task") && <div className="ai-save-row">{(mode === "content" || mode === "calendar") && <select value={clientId} onChange={e=>setClientId(e.target.value)}><option value="">No client selected</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}<button type="button" onClick={async()=>{setError("");setSavedMessage("");const isContent=mode==="content"||mode==="calendar";const title=(mode==="calendar"?"AI monthly calendar: ":mode==="content"?"AI content draft: ":"AI task suggestion: ")+prompt.trim().slice(0,75);const resultInsert=isContent?await supabase.from("content_items").insert({title,caption:result,client_id:clientId||null,content_type:mode==="calendar"?"Monthly plan":"AI plan",platform:mode==="calendar"?"Multi-platform":"Instagram",status:"idea",created_by:userId}):await supabase.from("tasks").insert({title:"AI suggestion: "+prompt.trim().slice(0,75),description:result,priority:"medium",status:"todo",created_by:userId});if(resultInsert.error)setError(resultInsert.error.message);else setSavedMessage(isContent?"Saved to Content Calendar as an idea draft.":"Saved to Tasks as a to-do suggestion.");}} className="ai-save-button"> {(mode==="content"||mode==="calendar")?"Save to Content Calendar":"Save as Task Draft"} </button></div>}{savedMessage && <p className="ai-saved-message">{savedMessage}</p>}</section>}
    <div className="ai-footer-note"><ShieldCheck size={14}/> Do not enter passwords, API keys or sensitive personal client data.</div>
  </div>;
}
