-- Photo publication consent ("אישור פרסום תמונות במדיה").
-- Additive only: existing events default to 'participation'.
-- For media events the parent's answer (approve / not approve) is stored in
-- submissions.photo_consent_checked, and general_consent_checked is set to true
-- to mark that the parent completed the form.
alter table public.events
  add column if not exists consent_type text not null default 'participation',
  add column if not exists media_outlets text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'events_consent_type_check') then
    alter table public.events add constraint events_consent_type_check
      check (consent_type in ('participation','media'));
  end if;
end $$;
