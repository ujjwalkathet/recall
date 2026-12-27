-- Run AFTER setup.sql. Publishes all active questions and answers, including future edits.
-- The view deliberately reads as its creator. Its only output is a safe field list.
begin;
create or replace view public.recall_catalog with (security_barrier = true) as
select jsonb_agg(jsonb_build_object(
    'subject', s.name, 'topic', t.item->>'name',
    'question', c.item->>'text', 'answer', coalesce(c.item->>'answer','')
  ) order by t.pos, c.pos) as cards
from public.recall_state r
cross join lateral jsonb_array_elements(r.payload->'topics') with ordinality t(item,pos)
cross join lateral jsonb_array_elements(t.item->'cards') with ordinality c(item,pos)
cross join lateral (select r.payload->'subjects'->((t.item->>'s')::int)->>0 as name) s
where (select count(*) from public.recall_state) = 1
  and jsonb_typeof(r.payload->'subjects'->((t.item->>'s')::int)->0) = 'string'
  and jsonb_typeof(t.item->'name') = 'string'
  and jsonb_typeof(c.item->'text') = 'string'
  and coalesce(jsonb_typeof(c.item->'answer'),'string') = 'string'
  and btrim(c.item->>'text') <> '';
revoke all on public.recall_catalog from public, anon, authenticated;
grant select on public.recall_catalog to anon, authenticated;
commit;
-- To stop public access, run separately:
-- drop view public.recall_catalog;
