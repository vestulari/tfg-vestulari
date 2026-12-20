-- Una persona només pot sortir un cop a l'escenari de cada escena d'una actuació (actua_a).
-- La resta de regles de l'escenari (les posicions de 0 a 1000 i que ningú se solapi) les controla l'API.

-- Si n'hi hagués algun de repetit, es queda el primer
delete from public.actua_a a
using public.actua_a b
where a.representacio_id = b.representacio_id
  and a.interpret_id = b.interpret_id
  and a.id > b.id;

alter table public.actua_a
  add constraint actua_a_una_per_escena unique (representacio_id, interpret_id);
