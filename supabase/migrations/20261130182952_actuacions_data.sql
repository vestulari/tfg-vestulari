-- De les actuacions només ens interessa el dia (no l'hora), i sempre n'han de tenir un.

-- Les actuacions que ja hi hagués sense data agafen la d'avui
update public.actuacions set data = now() where data is null;

alter table public.actuacions
  alter column data type date using data::date,
  alter column data set not null;
