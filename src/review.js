export const ratings = ["Again", "Hard", "Good", "Easy"];
export const add = (d, n) =>
  new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
export const diff = (a, b) =>
  Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
const valid = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  add(d, 0) === d;
const check = (b) => {
  if (!b) throw Error("Invalid or incompatible Recall backup");
};
export function first(date, exam) {
  let last = add(exam, -1);
  return add(date, 1) > last ? last : add(date, 1);
}
export const card = (text, due, interval = 1) => ({
  id: crypto.randomUUID(),
  text,
  due,
  interval,
  history: [],
});
export function sync(t) {
  const due =
    t.cards
      .map((c) => c.due)
      .filter(Boolean)
      .sort()[0] || null;
  return { ...t, due, questions: t.cards.map((c) => c.text).filter(Boolean) };
}
export function normalize(data, assignNumbers = true) {
  check(
    [undefined, 3, 4].includes(data.version) &&
      Array.isArray(data.subjects) &&
      data.subjects.length &&
      data.subjects.every((s) => typeof s[0] === "string" && valid(s[1])) &&
      Array.isArray(data.topics),
  );
  const ids = new Set(),
    keys = new Set();
  const topics = data.topics.map((t) => {
    check(
      Number.isSafeInteger(t.id) &&
        !ids.has(t.id) &&
        typeof t.name === "string" &&
        Array.isArray(t.questions) &&
        t.questions.every((q) => typeof q === "string") &&
        Array.isArray(t.history) &&
        valid(t.studied) &&
        Number.isInteger(t.s) &&
        data.subjects[t.s],
    );
    ids.add(t.id);
    const cards =
      data.version === 4
        ? t.cards
        : (t.questions.length ? t.questions : [""]).map((q) =>
            card(q, t.due, t.interval || 1),
          );
    check(
      Array.isArray(cards) && cards.length && Array.isArray(t.archived || []),
    );
    for (const c of [...cards, ...(t.archived || [])]) {
      check(
        typeof c.id === "string" &&
          !keys.has(c.id) &&
          typeof c.text === "string" &&
          (c.answer === undefined || typeof c.answer === "string") &&
          Array.isArray(c.history) &&
          Number.isFinite(c.interval) &&
          c.interval >= 1 &&
          (c.due === null || (valid(c.due) && c.due < data.subjects[t.s][1])),
      );
      keys.add(c.id);
    }
    return sync({ ...t, cards, archived: t.archived || [] });
  });
  if (assignNumbers) {
    // Allocate within each subject once, retaining numbers even after archiving.
    const max = data.subjects.map(() => 0),
      seen = new Set();
    for (const t of topics)
      for (const c of [...t.cards, ...t.archived]) {
        if (c.number == null) continue;
        const k = t.s + "-" + c.number;
        check(Number.isSafeInteger(c.number) && c.number > 0 && !seen.has(k));
        seen.add(k);
        max[t.s] = Math.max(max[t.s], c.number);
      }
    for (const t of topics) {
      const assign = (c) =>
        c.number != null ? c : { ...c, number: ++max[t.s] };
      t.cards = t.cards.map(assign);
      t.archived = t.archived.map(assign);
    }
  }
  return { ...data, version: 4, topics };
}
export function schedule(c, r, d, exam) {
  let last = add(exam, -1);
  if (d > last || (d === last && r > 0)) return { next: null, gap: 0 };
  const gap = Math.min(
    diff(last, d),
    Math.max([0, 1, 3, 5][r], Math.round(c.interval * [0, 1.2, 2.5, 3.5][r])),
  );
  return { next: add(d, gap), gap };
}
export function queue(data, d) {
  return data.topics
    .flatMap((t) => t.cards.map((c) => ({ t, c, exam: data.subjects[t.s][1] })))
    .filter((x) => x.c.due && x.c.due <= d && d < x.exam)
    .sort(
      (a, b) =>
        (a.c.retry || 0) - (b.c.retry || 0) ||
        a.exam.localeCompare(b.exam) ||
        a.c.due.localeCompare(b.c.due),
    );
}
export function review(data, { t, c, exam }, r, d) {
  const { next, gap } = schedule(c, r, d, exam);
  const changed = {
    ...c,
    due: next,
    interval: Math.max(1, gap),
    retry: r === 0 ? Date.now() : 0,
    history: [
      ...c.history,
      { date: d, rating: r, next, interval: gap, text: c.text },
    ],
  };
  return {
    ...data,
    topics: data.topics.map((x) =>
      x.id === t.id
        ? sync({
            ...x,
            cards: x.cards.map((a) => (a.id === c.id ? changed : a)),
          })
        : x,
    ),
  };
}
export function editCards(t, rows, d, exam) {
  const keep = rows
    .filter((c) => c.text.trim())
    .map((c) => ({ ...c, text: c.text.trim() }));
  if (!keep.length) keep.push(t.cards.find((c) => !c.text) || { text: "" });
  const cards = keep.map((c) => (c.id ? c : {...card(c.text, first(d, exam)), answer:c.answer}));
  return sync({
    ...t,
    cards,
    archived: [
      ...t.archived,
      ...t.cards.filter((c) => !cards.some((a) => a.id === c.id)),
    ],
  });
}
