-- MSG-02 fix (final review): the first body check used btrim(), which strips only spaces.
-- A message of just newlines or tabs got through, and so did 'x' followed by megabytes of spaces
-- (it trims to 1 character but is stored, and sent over Realtime, in full).
-- Now: the stored text is 1..1000 characters and has at least one non-whitespace character.
-- The app already trims before sending, so normal messages are unaffected.

alter table public.messages drop constraint messages_body_check;
alter table public.messages add constraint messages_body_check
  check (char_length(body) between 1 and 1000 and body ~ '\S');
