import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import {
  ratings,
  add,
  diff,
  normalize,
  schedule,
  review,
  queue,
  editCards,
  first,
} from "./review.js";
const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
function promptText(text: string) {
  return text.replace(/^\s*\d+[.)]\s+(?=\S)/, "");
}
function Answer({card, persist}: any) {
  const [shown, show] = useState(false);
  const [editing, edit] = useState(false);
  const [draft, setDraft] = useState("");
  if (editing) return <div className="solution">
    <label>Answer<textarea rows={5} autoFocus value={draft} onChange={e=>setDraft(e.target.value)}/></label>
    <div className="question-actions">
      <button className="primary" onClick={async ()=>{
        const value = draft.trim();
        if (!value && card.answer && !confirm("Remove this answer?")) return;
        if (await persist(value)) { edit(false); show(!!value); }
      }}>Save answer</button>
      <button onClick={()=>edit(false)}>Cancel</button>
    </div>
  </div>;
  return <div className="solution">
    <div className="question-actions">
      {card.answer && <button className="primary" aria-expanded={shown} onClick={()=>show(!shown)}>
        {shown ? "Hide answer" : "Show answer"}
      </button>}
      {(!card.answer || shown) && <button onClick={()=>{setDraft(card.answer || ""); edit(true)}}>
        {card.answer ? "Edit answer" : "Add answer"}
      </button>}
    </div>
    {shown && card.answer && <div className="answer-text">{card.answer}</div>}
  </div>
}
import {db, Gate, SignOut} from "./cloud"
function App({user}: {user:string}) {
  const [revision, setRevision] = useState("")
  const [stale, setStale] = useState(false)
  const [reviewTopic, chooseTopic] = useState("");
  const [reviewSubject, chooseSubject] = useState("");
  const [picked, pick] = useState("");
  const [editingQuestion, setEditingQuestion] = useState("");
  const [questionDraft, setQuestionDraft] = useState("");
  const [data, S] = useState<any>(null),
    [tab, T] = useState("Today"),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [rows, R] = useState<any[]>([]),
    [sub, U] = useState(4),
    [name, N] = useState(""),
    [qs, Q] = useState(""),
    [date, D] = useState(today()),
    [edit, I] = useState<any>(null),
    [bulk, K] = useState("");
  useEffect(() => {
    let active = true
    async function read(){
      try {
        const {data:row,error}=await db!.from("recall_state").select("payload,revision").eq("owner_id",user).single()
        if(!active) return
        if(error) throw Error("Cannot load your deck. Check your connection and the owner UID in setup.sql.")
        if(row.payload) S(normalize(row.payload))
        setRevision(row.revision)
      }catch(e){if(active) E(String(e))}
    }
    read()
    return ()=>{active=false}
  }, [user]);
  useEffect(()=>{
    if(!revision) return
    let active=true
    async function check(){
      if(document.hidden || busy) return
      const {data:row}=await db!.from("recall_state").select("revision").eq("owner_id",user).single()
      if(active && row && row.revision!==revision) setStale(true)
    }
    window.addEventListener("focus",check)
    return ()=>{active=false;window.removeEventListener("focus",check)}
  },[revision,user,busy])
  async function save(s: any) {
    if(busy || stale || !revision) return false
    B(true);
    E("");
    try {
      s = normalize(s);
      delete s.revision
      const next=crypto.randomUUID()
      const {data:row,error}=await db!.from("recall_state")
        .update({payload:s,revision:next}).eq("owner_id",user)
        .eq("revision",revision).select("revision").maybeSingle()
      if(error) throw Error("Save failed. Check your connection and reload to verify the last change.")
      if(!row){setStale(true);return false}
      setRevision(row.revision)
      S(s)
      return true;
    } catch (e) {
      E(String(e));
      return false;
    } finally {
      B(false);
    }
  }
  async function saveQuestion(t: any, c: any) {
    const text = questionDraft.trim();
    if (!text) {
      E("Question cannot be empty");
      return;
    }
    const topics = data.topics.map((topic: any) =>
      topic.id === t.id
        ? {
            ...topic,
            cards: topic.cards.map((card: any) =>
              card.id === c.id ? { ...card, text } : card,
            ),
          }
        : topic,
    );
    if (await save({ ...data, topics })) {
      setEditingQuestion("");
      pick(c.id);
    }
  }
  async function deleteQuestion(t: any, c: any) {
    if (
      !confirm(
        "Remove this question from Reviews? Its past reviews will remain in Progress.",
      )
    )
      return;
    const updatedTopic = editCards(
      t,
      t.cards.filter((card: any) => card.id !== c.id),
      d,
      current.exam,
    );
    const topics = data.topics.map((topic: any) =>
      topic.id === t.id ? updatedTopic : topic,
    );
    if (await save({ ...data, topics })) {
      setEditingQuestion("");
      pick("");
    }
  }
  const warning=stale && <section role="alert">Your deck changed elsewhere. Unsaved changes will be lost on reload. <button onClick={()=>location.reload()}>Reload deck</button></section>
  if (!data) return <main><header><strong>↻ recall.</strong><SignOut/></header>
    {warning}{err && <p role="alert">{err}</p>}
    {revision ? <section><h1>Import your Recall backup</h1>
      <p>In the original app, open Progress → Export backup. Select that JSON here to sync your cards and history.</p>
      <input type="file" accept=".json" disabled={busy || stale} onChange={async e=>{
        const f=e.target.files?.[0]
        e.target.value=""
        if(!f) return
        try{
          const state=normalize(JSON.parse(await f.text()))
          const count=state.topics.reduce((sum,t)=>sum+t.cards.length,0)
          if(confirm("Import "+count+" cards into this account?")) await save(state)
        }catch{E("Invalid backup. Choose a Recall JSON export.")}
      }}/>
    </section> : !err ? "Loading Recall…" : <button onClick={()=>location.reload()}>Retry</button>}</main>;
  // Pause WebTech in the view. Keep all original subject IDs and saved data.
  const subjectActive = ([name]) => !/^webtech(nologie(n)?|nology|nologies)?$/i.test(name.replace(/[ _-]/g, ""));
  const subjects = data.subjects;
  const topics = data.topics.filter(t => subjectActive(subjects[t.s]));
  let d = today(),
    due = queue({ ...data, topics }, d),
    label = (s, c) =>
      (subjects[s][0] === "Information Security" ? "GISH" : subjects[s][0]) +
      " #" +
      c.number,
    subjectTopics = topics.filter(t => String(t.s) === reviewSubject),
    inSubject = ({ t }) => !reviewSubject || (String(t.s) === reviewSubject && (!reviewTopic || String(t.id) === reviewTopic)),
    reviewDue = due.filter(inSubject),
    allQuestions = subjects.flatMap((subject, s) =>
      topics
        .filter((t) => t.s === s)
        .flatMap((t) => t.cards.map((c) => ({ t, c, exam: subject[1] })))
        .sort((a, b) => a.c.number - b.c.number),
    ),
    options = allQuestions.filter(inSubject),
    current = options.find((x) => x.c.id === picked) || reviewDue[0],
    isDue = current && due.some((x) => x.c.id === current.c.id),
    t = current?.t,
    c = current?.c,
    history = topics
      .flatMap((t: any) => [
        ...t.history.map((h: any) => ({
          ...h,
          name: t.name + " · Topic review",
        })),
        ...[...t.cards, ...t.archived].flatMap((c) =>
          c.history.map((h) => ({
            ...h,
            name:
              label(t.s, c) +
              " · " +
              t.name +
              " · " +
              promptText(h.text || c.text || "Topic prompt"),
          })),
        ),
      ])
      .sort((a, b) => b.date.localeCompare(a.date)),
    next = subjects.filter(subjectActive).find((s: any) => s[1] >= d);
  function openEdit(t: any) {
    I(t.id);
    U(t.s);
    N(t.name);
    Q("");
    R(t.cards.filter((c) => c.text));
    D(t.studied);
    T("Add");
  }
  async function register(names: string[]) {
    let list = [...data.topics],
      last = add(subjects[sub][1], -1);
    if (!date || date > d || date > last) {
      E("Invalid study date");
      return;
    }
    for (let n of names.map((x) => x.trim()).filter(Boolean)) {
      if (
        list.some(
          (x) =>
            x.s === sub &&
            x.name.toLowerCase() === n.toLowerCase() &&
            x.id !== edit,
        )
      ) {
        if (edit) {
          E("Duplicate topic");
          return;
        }
        continue;
      }
      const pairs = new Map<string,string>();
      let questions = [
        ...new Set(
          qs
            .split("\n")
            .map((x) => {
              const [q,...rest] = x.split(" :: ");
              if (rest.length) pairs.set(q.trim(),rest.join(" :: ").trim());
              return q.trim();
            })
            .filter(Boolean),
        ),
      ];
      if (edit) {
        if (
          rows.some((c) => c.id && !c.text.trim()) &&
          !confirm(
            "Archive the cleared questions? Past reviews will stay in Progress.",
          )
        )
          return;
        list = list.map((x) =>
          x.id === edit
            ? editCards({ ...x, name: n }, rows, d, subjects[sub][1])
            : x,
        );
      } else
        {const topic = normalize(
            {
              subjects,
              topics: [
                {
                  id: Math.max(0, ...list.map((x) => x.id)) + 1,
                  s: sub,
                  name: n,
                  questions: names.length === 1 ? questions : [],
                  studied: date,
                  due: first(date, subjects[sub][1]),
                  interval: 1,
                  initial: null,
                  history: [],
                },
              ],
            },
            false,
          ).topics[0];
          list.push({...topic,cards:topic.cards.map((c:any)=>pairs.has(c.text) ? {...c,answer:pairs.get(c.text)} : c)});
        }
    }
    if (await save({ ...data, topics: list })) {
      N("");
      Q("");
      K("");
      I(null);
      T("Topics");
    }
  }
  return (
    <main>
      <header>
        <strong>↻ recall.</strong>
        <span>{busy ? "Saving…" : "Cloud deck"}</span><SignOut/>
      </header>
      {warning}
      <nav>
        {["Today", "Review", "Topics", "Add", "Calendar", "Progress"].map(
          (n) => (
            <button
              key={n}
              className={tab === n ? "active" : ""}
              onClick={() => {
                T(n);
                E("");
                if (n === "Add") {
                  I(null);
                  N("");
                  Q("");
                  D(d);
                }
              }}
            >
              {n}
            </button>
          ),
        )}
      </nav>
      {err && <p role="alert">{err}</p>}
      <fieldset disabled={busy}>
        {tab === "Today" && (
          <>
            <h1>Your study space.</h1>
            <section className="hero">
              NEXT EXAM<h1>{next ? diff(next[1], d) + " days" : "Finished"}</h1>
              {next?.[0]}
            </section>
            <div className="stats">
              {[
                [topics.length, "Topics"],
                [due.length, "Due prompts"],
                [history.length, "Reviews"],
              ].map(([n, l]) => (
                <section key={l}>
                  <h2>{n}</h2>
                  {l}
                </section>
              ))}
            </div>
            <button className="primary" onClick={() => T("Review")}>
              Start daily review
            </button>
            <h2>Subject priorities</h2>
            <section>
              {subjects.map((s: any, i: number) => {
                if (!subjectActive(s)) return null;
                let left = diff(s[1], d),
                  ts = topics.filter((t: any) => t.s === i),
                  totalPrompts = ts.reduce(
                    (total: number, topic: any) => total + topic.cards.length,
                    0,
                  ),
                  duePrompts = due.filter((a) => a.t.s === i).length,
                  duePercent = totalPrompts
                    ? Math.round((duePrompts / totalPrompts) * 100)
                    : 0;
                return (
                  <article key={i}>
                    <b>{s[0]}</b>
                    <small>
                      {left} days · {ts.length} topics
                    </small>
                    <small>
                      {totalPrompts
                        ? `Due today · ${duePrompts} of ${totalPrompts} prompts`
                        : "No prompts added"}
                    </small>
                    <progress
                      aria-label={`${duePrompts} of ${totalPrompts} prompts due today`}
                      max="100"
                      value={duePercent}
                    />
                  </article>
                );
              })}
            </section>
          </>
        )}
        {tab === "Review" && (
          <>
            <h1>Active recall</h1>
            <label>Subject
              <select data-recall-subject="review" value={reviewSubject} disabled={busy}
                onChange={(e) => { setEditingQuestion(""); pick(""); chooseTopic(""); chooseSubject(e.target.value); }}>
                <option value="">All subjects ({due.length} due)</option>
                {subjects.map(([name, exam], i) => d < exam && topics.some(t => t.s === i) ? (
                  <option key={i} value={String(i)}>{name} ({due.filter(x => x.t.s === i).length} due)</option>
                ) : null)}
              </select>
            </label>
            {reviewSubject && <label>Topic
              <select data-recall-topic="review" value={reviewTopic} disabled={busy}
                onChange={e => { setEditingQuestion(""); pick(""); chooseTopic(e.target.value); }}>
                <option value="">All topics ({due.filter(x => String(x.t.s) === reviewSubject).length} due)</option>
                {subjectTopics.map(topic => (
                  <option key={topic.id} value={String(topic.id)}>{topic.name} ({due.filter(x => x.t.id === topic.id).length} due)</option>
                ))}
              </select>
            </label>}
            <p>
              {reviewDue.length} {reviewDue.length === 1 ? "prompt" : "prompts"} due
            </p>
            <label>
              Find a question
              <select value={picked} onChange={(e) => { setEditingQuestion(""); pick(e.target.value); }}>
                <option value="">Next due question</option>
                {options.map(({ t, c, exam }) => (
                  <option key={c.id} value={c.id}>
                    {label(t.s, c)} ·{" "}
                    {d >= exam
                      ? "Exam ended"
                      : !c.due
                        ? "Complete"
                        : c.due <= d
                          ? "Due"
                          : c.due}{" "}
                    · {promptText(c.text || t.name)}
                  </option>
                ))}
              </select>
            </label>
            {t ? (
              <section key={c.id} className="review">
                <small>
                  {subjects[t.s][0]} · {t.name}
                </small>
                <small>
                  {c.history.length
                    ? "Last rating: " +
                      ratings[c.history.at(-1).rating] +
                      " · " +
                      c.history.at(-1).date
                    : "No individual ratings yet"}{" "}
                  ·{" "}
                  {d >= current.exam
                    ? "Exam ended"
                    : !c.due
                      ? "Complete"
                      : isDue
                        ? "Due now"
                        : "Next: " + c.due}
                </small>
                {editingQuestion === c.id ? (
                  <>
                    <label>
                      Edit question
                      <textarea
                        rows={3}
                        autoFocus
                        value={questionDraft}
                        onChange={(e) => setQuestionDraft(e.target.value)}
                      />
                    </label>
                    <div className="question-actions">
                      <button
                        className="primary"
                        disabled={!questionDraft.trim()}
                        onClick={() => saveQuestion(t, c)}
                      >
                        Save question
                      </button>
                      <button onClick={() => setEditingQuestion("")}>
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <h2 style={{ display: "flex", alignItems: "baseline", gap: "0.32em" }}>
                      <span className="inline-question-number" style={{ color: "#1949a6", flexShrink: 0 }}>{c.number}.</span>
                      <span style={{ minWidth: 0 }}>{promptText(c.text || t.name)}</span>
                    </h2>
                    <div className="question-actions">
                      <button
                        onClick={() => {
                          setQuestionDraft(promptText(c.text || t.name));
                          setEditingQuestion(c.id);
                        }}
                      >
                        Edit question
                      </button>
                      <button
                        className="danger"
                        onClick={() => deleteQuestion(t, c)}
                      >
                        Delete question
                      </button>
                    </div>
                    <Answer key={c.id + ":" + c.history.length} card={c} persist={(answer:string) =>
                      save({...data, topics:data.topics.map((topic:any)=>topic.id !== t.id ? topic :
                        {...topic, cards:topic.cards.map((item:any)=>item.id===c.id ? {...item,answer}:item)})})}/>
                    {!isDue ? (
                      <button onClick={() => pick("")}>Back to queue</button>
                    ) : (
                      <>
                        <p>
                          Recall first, then check and rate this{" "}
                          {c.text ? "question" : "topic"}.
                        </p>
                        <div className="stats">
                          {ratings.map((r, i) => (
                            <button
                              key={r}
                              onClick={async () => {
                                if (await save(review(data, current, i, d)))
                                  pick("");
                              }}
                            >
                              {r}
                              <small>
                                {i === 0
                                  ? "Later today"
                                  : schedule(c, i, d, current.exam).next ||
                                    "Complete"}
                              </small>
                            </button>
                          ))}
                        </div>
                        {c.retry > 0 && (
                          <small>
                            Retry · Choose Again to keep this prompt in today’s
                            queue.
                          </small>
                        )}
                      </>
                    )}
                  </>
                )}
              </section>
            ) : (
              <section>{reviewTopic ? <><p>No more reviews due for this topic today.</p>
                <button onClick={() => { pick(""); chooseTopic(""); }}>All topics in this subject</button></> : reviewSubject ? <><p>No more reviews due for this subject today.</p>
                <button onClick={() => { pick(""); chooseTopic(""); chooseSubject(""); }}>All subjects ({due.length} due)</button></> : "No reviews due today."}</section>
            )}
          </>
        )}
        {(tab === "Topics" || tab === "Calendar") && (
          <>
            <h1>{tab}</h1>
            {tab === "Calendar" && (
              <section className="exam-list">
                {subjects
                  .map((s: any, i: number) => ({ s, i }))
                  .filter(({ s }) => subjectActive(s))
                  .sort((a: any, b: any) => a.s[1].localeCompare(b.s[1]))
                  .map(({ s, i }: any) => {
                    const left = diff(s[1], d);
                    const passed = left < 0;
                    return (
                      <article
                        className={`exam-card${passed ? " exam-card-passed" : ""}`}
                        key={s[0]}
                      >
                        <div className="exam-card-accent" />
                        <div className="exam-card-main">
                          <small>{s[0]}</small>
                          <time dateTime={s[1]}>
                            {new Date(s[1] + "T12:00:00").toLocaleDateString(
                              "en-GB",
                              { day: "numeric", month: "short", year: "numeric" },
                            )}
                          </time>
                        </div>
                        <div className="exam-countdown">
                          <strong>{passed ? "Passed" : left}</strong>
                          {!passed && <span>{left === 1 ? "day" : "days"}</span>}
                        </div>
                      </article>
                    );
                  })}
              </section>
            )}
            <section>
              {[...topics]
                .sort((a, b) =>
                  (a.due || "9999").localeCompare(b.due || "9999"),
                )
                .map((t) => (
                  <details key={t.id}>
                    <summary>
                      {t.name}
                      <small>
                        {subjects[t.s][0]} · Next: {t.due || "Complete"} ·{" "}
                        {t.cards.length} prompts
                      </small>
                    </summary>
                    {t.initial && (
                      <p>
                        Initial: {t.initial.rating} ({t.initial.score})
                      </p>
                    )}
                    <ol style={{ listStyle: "none", paddingLeft: 0 }}>
                      {t.cards.map((c) => (
                        <li key={c.id}>
                          <b className="number">{label(t.s, c)}</b>{" "}
                          {promptText(c.text || t.name)}
                          <small>
                            Next: {c.due || "Complete"} · {c.history.length}{" "}
                            reviews{" "}
                            {c.history.length > 0 &&
                              " · " + ratings[c.history.at(-1).rating]}
                          </small>
                        </li>
                      ))}
                    </ol>
                    <button onClick={() => openEdit(t)}>Edit questions</button>
                  </details>
                ))}
            </section>
          </>
        )}
        {tab === "Add" && (
          <>
            <h1>{edit ? "Edit topic" : "Register studied topic"}</h1>
            <section>
              <label>
                Subject
                <select
                  disabled={!!edit}
                  value={sub}
                  onChange={(e) => U(+e.target.value)}
                >
                  {subjects.map((s: any, i: number) => !subjectActive(s) ? null : (
                    <option key={i} value={i}>
                      {s[0]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Study date
                <input
                  disabled={!!edit}
                  type="date"
                  value={date}
                  onChange={(e) => D(e.target.value)}
                />
              </label>
              <label>
                Topic
                <input value={name} onChange={(e) => N(e.target.value)} />
              </label>{" "}
              {edit ? (
                <>
                  <p>
                    Each question keeps its own history. Clear a field to
                    archive it.
                  </p>
                  {rows.map((c, i) => (
                    <div key={c.id || i}><label>
                      {c.number
                        ? label(sub, c)
                        : "New question · numbered on save"}
                      <textarea
                        rows={2}
                        value={promptText(c.text)}
                        onChange={(e) =>
                          R(
                            rows.map((x, j) =>
                              i === j ? { ...x, text: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>Answer (optional)
                      <textarea rows={3} value={c.answer ?? ""} onChange={e=>
                        R(rows.map((x,j)=>i===j ? {...x,answer:e.target.value} : x))}/>
                    </label></div>
                  ))}
                  <button onClick={() => R([...rows, { text: "" }])}>
                    + Add question
                  </button>
                </>
              ) : (
                <label>
                  Questions (one per line, optionally Question :: Answer)
                  <textarea value={qs} onChange={(e) => Q(e.target.value)} />
                </label>
              )}
              <button
                className="primary"
                disabled={!name.trim()}
                onClick={() => register([name])}
              >
                Save topic
              </button>
            </section>
            {!edit && (
              <section>
                <h2>Bulk import</h2>
                <p>
                  Choose subject and date above. Paste one topic per line;
                  duplicates are skipped.
                </p>
                <textarea value={bulk} onChange={(e) => K(e.target.value)} />
                <button onClick={() => register(bulk.split("\n"))}>
                  Import topics
                </button>
              </section>
            )}
          </>
        )}
        {tab === "Progress" && (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 12 }}>
              <h1 style={{ margin: 0 }}>Progress & backup</h1>
              <button type="button" className="primary" data-recall-export="top"
                onClick={() => {
                  let u = URL.createObjectURL(
                    new Blob([JSON.stringify(data, null, 2)], {
                      type: "application/json",
                    }),
                  );
                  let a = document.createElement("a");
                  a.href = u;
                  a.download = "recall-backup.json";
                  a.click();
                  URL.revokeObjectURL(u);
                }}
              >
                Export backup
              </button>
            </div>
            <section>
              {history.length} completed reviews
              {history.map((h: any, i: number) => (
                <article key={i}>
                  {h.name}
                  <small>
                    {h.date} · {ratings[h.rating]} · Next:{" "}
                    {h.next || "Complete"}
                  </small>
                </article>
              ))}
            </section>
            <section>
              <p>Restore replaces current data. Export a backup first.</p>
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  try {
                    let f = e.target.files?.[0];
                    if (f && confirm("Replace current data with this backup?"))
                      await save(normalize(JSON.parse(await f.text())));
                  } catch (e) {
                    E(String(e));
                  }
                }}
              />
            </section>
          </>
        )}
      </fieldset>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Gate app={App} />);
