import React, {useEffect, useState} from "react"
import type {SupabaseClient} from "@supabase/supabase-js"

type Entry = {subject:string, topic:string, question:string, answer:string}

export function Catalog({client}:{client:SupabaseClient}) {
  const [cards, setCards] = useState<Entry[]>([])
  const [status, setStatus] = useState("Loading questions…")
  const [subject, setSubject] = useState("")
  const [topic, setTopic] = useState("")
  const [query, setQuery] = useState("")
  useEffect(()=>{
    let active=true
    async function load(){
      const {data,error}=await client.from("recall_catalog").select("cards").single()
      if(!active) return
      if(error) {setStatus("The public library is unavailable. Try again later.");return}
      setCards(data.cards ?? [])
      setStatus(data.cards?.length ? "" : "No questions published yet.")
    }
    load()
    return ()=>{active=false}
  },[client])
  const entries=cards.map((card,id)=>({...card,id}))
  const selected=entries.filter(c=>!subject || subject===c.subject)
  const term=query.trim().toLowerCase()
  const matches=selected.filter(c=>(!topic || c.topic===topic) &&
    [c.question,c.subject,c.topic,c.answer].some(x=>x.toLowerCase().includes(term)))
  return <main className="catalog">
    <header><strong>↻ recall.</strong><button onClick={()=>document.querySelector<HTMLDialogElement>('#login')?.showModal()}>Sign in</button></header>
    <h1>Study library</h1>
    <p>Browse the questions and select one to reveal its answer.</p>
    {status ? <section role="status">{status}</section> : <>
      <section className="filters">
        <label>Subject<select value={subject} onChange={e=>{setSubject(e.target.value);setTopic("")}}>
          <option value="">All subjects</option>
          {[...new Set(cards.map(c=>c.subject))].map(s=><option key={s}>{s}</option>)}
        </select></label>
        <label>Topic<select value={topic} onChange={e=>setTopic(e.target.value)}>
          <option value="">All topics</option>
          {[...new Set(selected.map(c=>c.topic))].map(s=><option key={s}>{s}</option>)}
        </select></label>
        <label>Search<input type="search" placeholder="Questions or answers" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      </section>
      <p role="status">{matches.length} of {cards.length} questions</p>
      {matches.map(c=><details key={c.id}>
        <summary><small>{c.subject} · {c.topic}</small>{c.question}</summary>
        <div className="answer-text">{c.answer || "No answer yet."}</div>
      </details>)}
    </>}
  </main>
}
