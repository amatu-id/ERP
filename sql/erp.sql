-- ERP Kontraktor — skema dan fungsi server (Supabase project ahg-produksi, awalan erp_)
-- Pemakaian: supabase db query --linked --project-ref herltzublcqpbgyxbbyp -f sql/erp.sql
begin;
create extension if not exists pgcrypto with schema extensions;

create table if not exists erp_users(
  id serial primary key,
  uname text not null unique,
  nama text not null default '',
  jabatan text not null default '',
  divisi text not null default '',
  role text not null default 'staff' check (role in ('admin', 'direktur', 'manager', 'staff', 'viewer')),
  pass text not null,
  aktif boolean not null default true,
  created timestamptz not null default now(),
  seen timestamptz
);
create table if not exists erp_sessions(
  token text primary key,
  uid int not null references erp_users(id) on delete cascade,
  created timestamptz not null default now(),
  seen timestamptz not null default now()
);
create sequence if not exists erp_seq;
create table if not exists erp_docs(
  id text primary key,
  kind text not null,
  data jsonb not null default '{}',
  by text not null default '',
  at timestamptz not null default now(),
  created timestamptz not null default now(),
  del boolean not null default false,
  seq bigint not null default nextval('erp_seq')
);
create index if not exists erp_docs_seq on erp_docs(seq);
create index if not exists erp_docs_kind on erp_docs(kind);
create table if not exists erp_cfg(k text primary key, v text not null);
create table if not exists erp_fail(k text primary key, n int not null default 0, at timestamptz not null default now());
create table if not exists erp_counter(k text primary key, n int not null default 0);
insert into erp_cfg(k, v) values ('reg_ref', 'ERP25') on conflict (k) do nothing;
-- riwayat update (lonceng notifikasi + pembatalan oleh admin). old = isi dokumen sebelum update (null = dokumen baru)
create table if not exists erp_hist(
  id bigserial primary key,
  doc_id text not null,
  kind text not null,
  act text not null check (act in ('new', 'edit', 'st', 'del', 'revert')),
  by text not null,
  at timestamptz not null default now(),
  old jsonb,
  old_st text,
  new_st text,
  no text,
  ref bigint,
  rev_by text,
  rev_at timestamptz
);
create index if not exists erp_hist_at on erp_hist(at);
create index if not exists erp_hist_doc on erp_hist(doc_id, id);

alter table erp_users enable row level security;
alter table erp_sessions enable row level security;
alter table erp_docs enable row level security;
alter table erp_cfg enable row level security;
alter table erp_fail enable row level security;
alter table erp_counter enable row level security;
alter table erp_hist enable row level security;
revoke all on erp_users, erp_sessions, erp_docs, erp_cfg, erp_fail, erp_counter, erp_hist from anon, authenticated;

create or replace function erp_ujson(u erp_users) returns jsonb language sql stable as $$
  select jsonb_build_object('id', u.id, 'uname', u.uname, 'nama', u.nama, 'jabatan', u.jabatan, 'divisi', u.divisi,
    'role', u.role, 'aktif', u.aktif, 'created', u.created, 'seen', u.seen)
$$;

create or replace function erp_fail_check(p_k text) returns void language plpgsql security definer set search_path = public as $$
declare f erp_fail;
begin
  select * into f from erp_fail where k = p_k;
  if found and f.n >= 6 and f.at > now() - interval '15 minutes' then raise exception 'locked'; end if;
  if found and f.at <= now() - interval '15 minutes' then delete from erp_fail where k = p_k; end if;
end $$;

create or replace function erp_fail_hit(p_k text) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into erp_fail(k, n, at) values (p_k, 1, now())
  on conflict (k) do update set n = erp_fail.n + 1, at = now();
end $$;

create or replace function erp_new_session(p_uid int) returns text language plpgsql security definer set search_path = public as $$
declare t text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  delete from erp_sessions where uid = p_uid and seen < now() - interval '60 days';
  insert into erp_sessions(token, uid) values (t, p_uid);
  return t;
end $$;

create or replace function erp_who(p_token text) returns erp_users language plpgsql security definer set search_path = public as $$
declare u erp_users;
begin
  select usr.* into u from erp_sessions s join erp_users usr on usr.id = s.uid
   where s.token = p_token and usr.aktif and s.seen > now() - interval '60 days';
  if not found then raise exception 'auth'; end if;
  update erp_sessions set seen = now() where token = p_token and seen < now() - interval '5 minutes';
  return u;
end $$;

create or replace function erp_register(p_name text, p_pass text, p_ref text, p_nama text default '', p_divisi text default '', p_jabatan text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare n text := lower(btrim(coalesce(p_name, ''))); u erp_users; first boolean; r text;
begin
  select v into r from erp_cfg where k = 'reg_ref';
  if r is null or btrim(coalesce(p_ref, '')) <> r then return jsonb_build_object('err', 'ref'); end if;
  if n !~ '^[a-z0-9._-]{3,32}$' then return jsonb_build_object('err', 'name'); end if;
  if length(coalesce(p_pass, '')) < 6 then return jsonb_build_object('err', 'pass'); end if;
  if exists (select 1 from erp_users where uname = n) then return jsonb_build_object('err', 'taken'); end if;
  perform pg_advisory_xact_lock(55120251);
  first := not exists (select 1 from erp_users);
  insert into erp_users(uname, nama, divisi, jabatan, pass, role)
    values (n, coalesce(nullif(btrim(p_nama), ''), n), btrim(coalesce(p_divisi, '')), btrim(coalesce(p_jabatan, '')),
            extensions.crypt(p_pass, extensions.gen_salt('bf', 8)), case when first then 'admin' else 'staff' end)
    returning * into u;
  return jsonb_build_object('token', erp_new_session(u.id), 'user', erp_ujson(u));
end $$;

create or replace function erp_login(p_name text, p_pass text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users; fk text;
begin
  select * into u from erp_users where uname = lower(btrim(coalesce(p_name, '')));
  if not found then return jsonb_build_object('err', 'noreg'); end if;
  fk := 'login:' || u.id;
  begin perform erp_fail_check(fk); exception when others then return jsonb_build_object('err', 'locked'); end;
  if u.pass <> extensions.crypt(coalesce(p_pass, ''), u.pass) then
    perform erp_fail_hit(fk);
    return jsonb_build_object('err', 'wrong');
  end if;
  if not u.aktif then return jsonb_build_object('err', 'off'); end if;
  delete from erp_fail where k = fk;
  update erp_users set seen = now() where id = u.id;
  return jsonb_build_object('token', erp_new_session(u.id), 'user', erp_ujson(u));
end $$;

create or replace function erp_me(p_token text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  update erp_users set seen = now() where id = u.id;
  return jsonb_build_object('user', erp_ujson(u));
end $$;

create or replace function erp_logout(p_token text) returns jsonb language sql security definer set search_path = public as $$
  delete from erp_sessions where token = p_token returning jsonb_build_object('ok', true)
$$;

-- sinkron dokumen: semua perubahan sesudah seq tertentu (maks 4000 per panggilan)
create or replace function erp_sync(p_token text, p_since bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users; d jsonb; mx bigint; more boolean;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'data', data, 'by', by, 'at', at,
           'created', created, 'del', del, 'seq', seq) order by seq), '[]'), max(seq), count(*) >= 4000
    into d, mx, more
    from (select * from erp_docs where seq > coalesce(p_since, 0) order by seq limit 4000) t;
  return jsonb_build_object('docs', d, 'seq', coalesce(mx, p_since), 'more', more);
end $$;

-- simpan dokumen. Aturan: viewer tidak bisa menulis; status disetujui hanya manager/direktur/admin;
-- dokumen yang sudah Posting hanya bisa dibatalkan (st=batal) oleh manager/direktur/admin.
create or replace function erp_put(p_token text, p_docs jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users; x jsonb; o erp_docs; ost text; nst text; boss boolean; had boolean; ndel boolean; ndata jsonb; out jsonb := '[]';
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  if u.role = 'viewer' then return jsonb_build_object('err', 'role'); end if;
  boss := u.role in ('admin', 'direktur', 'manager');
  begin
  for x in select * from jsonb_array_elements(p_docs) loop
    if coalesce(x->>'id', '') = '' or coalesce(x->>'kind', '') = '' then continue; end if;
    select * into o from erp_docs where id = x->>'id' for update;
    had := found;
    ost := case when had then o.data->>'st' else null end;
    nst := x->'data'->>'st';
    if nst = 'disetujui' and ost is distinct from 'disetujui' and not boss then
      raise exception 'role|%', x->>'id';
    end if;
    if ost = 'posted' and (nst is distinct from 'posted' or coalesce((x->>'del')::boolean, false)) then
      if not boss or nst not in ('batal') then raise exception 'locked|%', x->>'id'; end if;
    end if;
    if ost = 'posted' and nst = 'posted' and o.data - 'log' - 'att' - 'pay' <> (x->'data') - 'log' - 'att' - 'pay' and u.role <> 'admin' then
      raise exception 'locked|%', x->>'id';
    end if;
    if x->>'kind' in ('coa', 'cfg') and u.role not in ('admin', 'direktur') then
      raise exception 'role|%', x->>'id';
    end if;
    ndel := coalesce((x->>'del')::boolean, false); ndata := coalesce(x->'data', '{}');
    if not had or o.data is distinct from ndata or o.del is distinct from ndel then
      insert into erp_hist(doc_id, kind, act, by, old, old_st, new_st, no)
      values (x->>'id', x->>'kind',
        case when not had then 'new' when ndel and not o.del then 'del' when ost is distinct from nst then 'st' else 'edit' end,
        u.uname, case when had then jsonb_build_object('kind', o.kind, 'data', o.data, 'by', o.by, 'at', o.at, 'del', o.del) end,
        ost, nst, coalesce(ndata->>'no', ndata->>'kode', ndata->>'nama'));
    end if;
    insert into erp_docs(id, kind, data, by, at, del)
      values (x->>'id', x->>'kind', ndata, u.uname, now(), ndel)
    on conflict (id) do update set data = excluded.data, kind = excluded.kind, by = excluded.by, at = now(),
      del = excluded.del, seq = nextval('erp_seq');
    out := out || jsonb_build_object('id', x->>'id', 'seq', (select seq from erp_docs where id = x->>'id'));
  end loop;
  exception when others then
    return jsonb_build_object('err', split_part(sqlerrm, '|', 1), 'id', split_part(sqlerrm, '|', 2));
  end;
  return jsonb_build_object('ok', true, 'docs', out);
end $$;

-- nomor dokumen berurutan per kunci (mis. SO/AMP/2612)
create or replace function erp_no(p_token text, p_key text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users; n int;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  insert into erp_counter(k, n) values (p_key, 1) on conflict (k) do update set n = erp_counter.n + 1 returning erp_counter.n into n;
  return jsonb_build_object('n', n);
end $$;

create or replace function erp_users_list(p_token text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  return jsonb_build_object('users', (select coalesce(jsonb_agg(erp_ujson(x) order by x.id), '[]') from erp_users x));
end $$;

create or replace function erp_user_set(p_token text, p_uid int, p_role text, p_divisi text, p_aktif boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  if u.role <> 'admin' then return jsonb_build_object('err', 'role'); end if;
  if p_uid = u.id and (p_role <> 'admin' or not p_aktif) then return jsonb_build_object('err', 'self'); end if;
  if p_role not in ('admin', 'direktur', 'manager', 'staff', 'viewer') then return jsonb_build_object('err', 'role'); end if;
  update erp_users set role = p_role, divisi = coalesce(p_divisi, divisi), aktif = p_aktif where id = p_uid;
  if not p_aktif then delete from erp_sessions where uid = p_uid; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function erp_user_reset(p_token text, p_uid int, p_new text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  if u.role <> 'admin' then return jsonb_build_object('err', 'role'); end if;
  if length(coalesce(p_new, '')) < 6 then return jsonb_build_object('err', 'pass'); end if;
  update erp_users set pass = extensions.crypt(p_new, extensions.gen_salt('bf', 8)) where id = p_uid;
  delete from erp_sessions where uid = p_uid;
  return jsonb_build_object('ok', true);
end $$;

create or replace function erp_profile(p_token text, p_nama text, p_jabatan text, p_old text, p_new text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  if coalesce(p_new, '') <> '' then
    if u.pass <> extensions.crypt(coalesce(p_old, ''), u.pass) then return jsonb_build_object('err', 'wrong'); end if;
    if length(p_new) < 6 then return jsonb_build_object('err', 'pass'); end if;
    update erp_users set pass = extensions.crypt(p_new, extensions.gen_salt('bf', 8)) where id = u.id;
    delete from erp_sessions where uid = u.id and token <> p_token;
  end if;
  update erp_users set nama = coalesce(nullif(btrim(p_nama), ''), nama), jabatan = btrim(coalesce(p_jabatan, jabatan)) where id = u.id returning * into u;
  return jsonb_build_object('user', erp_ujson(u));
end $$;

create or replace function erp_ref_get(p_token text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  if u.role <> 'admin' then return jsonb_build_object('err', 'role'); end if;
  return jsonb_build_object('ref', (select v from erp_cfg where k = 'reg_ref'));
end $$;

create or replace function erp_ref_set(p_token text, p_ref text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  if u.role <> 'admin' then return jsonb_build_object('err', 'role'); end if;
  if length(btrim(coalesce(p_ref, ''))) < 4 then return jsonb_build_object('err', 'short'); end if;
  update erp_cfg set v = btrim(p_ref) where k = 'reg_ref';
  return jsonb_build_object('ok', true);
end $$;

-- 🔔 notifikasi: semua update 14 hari terakhir (tanpa isi lama). p_ver = versi terakhir di klien → {same:true} bila tidak berubah
create or replace function erp_notif(p_token text, p_ver text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users; v text; l jsonb;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  select coalesce(max(id), 0) || '|' || coalesce(max(rev_at)::text, '') || '|' || count(*) into v from erp_hist where at > now() - interval '14 days';
  if v = p_ver then return jsonb_build_object('same', true); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'doc', doc_id, 'kind', kind, 'act', act, 'by', by, 'at', at, 'old_st', old_st,
           'new_st', new_st, 'no', no, 'ref', ref, 'rev_by', rev_by, 'rev_at', rev_at) order by id desc), '[]') into l
    from (select * from erp_hist where at > now() - interval '14 days' order by id desc limit 400) t;
  return jsonb_build_object('ver', v, 'list', l);
end $$;

-- isi dokumen sebelum update tertentu (admin, untuk pratinjau pembatalan)
create or replace function erp_hist_get(p_token text, p_id bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users; h erp_hist;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  if u.role <> 'admin' then return jsonb_build_object('err', 'role'); end if;
  select * into h from erp_hist where id = p_id;
  if not found then return jsonb_build_object('err', 'none'); end if;
  return jsonb_build_object('old', h.old, 'later', exists (select 1 from erp_hist where doc_id = h.doc_id and id > h.id and act <> 'revert' and rev_at is null));
end $$;

-- admin membatalkan (menghapus) satu update: dokumen dikembalikan ke isi sebelum update itu; dokumen baru dihapus.
-- Hanya update terakhir yang belum dibatalkan pada dokumen tsb; update sesudahnya harus dibatalkan dulu.
create or replace function erp_revert(p_token text, p_id bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare u erp_users; h erp_hist; o erp_docs; had boolean;
begin
  begin u := erp_who(p_token); exception when others then return jsonb_build_object('err', 'auth'); end;
  if u.role <> 'admin' then return jsonb_build_object('err', 'role'); end if;
  select * into h from erp_hist where id = p_id for update;
  if not found or h.act = 'revert' then return jsonb_build_object('err', 'none'); end if;
  if h.rev_at is not null then return jsonb_build_object('err', 'done'); end if;
  if exists (select 1 from erp_hist where doc_id = h.doc_id and id > h.id and act <> 'revert' and rev_at is null) then return jsonb_build_object('err', 'later'); end if;
  select * into o from erp_docs where id = h.doc_id for update;
  had := found;
  if h.old is null then
    update erp_docs set del = true, by = u.uname, at = now(), seq = nextval('erp_seq') where id = h.doc_id;
  else
    insert into erp_docs(id, kind, data, by, at, del)
      values (h.doc_id, h.old->>'kind', h.old->'data', h.old->>'by', (h.old->>'at')::timestamptz, coalesce((h.old->>'del')::boolean, false))
    on conflict (id) do update set kind = excluded.kind, data = excluded.data, by = excluded.by, at = excluded.at, del = excluded.del, seq = nextval('erp_seq');
  end if;
  update erp_hist set rev_by = u.uname, rev_at = now() where id = h.id;
  insert into erp_hist(doc_id, kind, act, by, old, old_st, new_st, no, ref)
    values (h.doc_id, h.kind, 'revert', u.uname, case when had then jsonb_build_object('kind', o.kind, 'data', o.data, 'by', o.by, 'at', o.at, 'del', o.del) end,
      h.new_st, h.old_st, h.no, h.id);
  return jsonb_build_object('ok', true);
end $$;

revoke all on function erp_ujson(erp_users), erp_fail_check(text), erp_fail_hit(text), erp_new_session(int), erp_who(text) from public, anon, authenticated;
grant execute on function erp_register(text, text, text, text, text, text), erp_login(text, text), erp_me(text), erp_logout(text),
  erp_sync(text, bigint), erp_put(text, jsonb), erp_no(text, text), erp_users_list(text), erp_user_set(text, int, text, text, boolean),
  erp_user_reset(text, int, text), erp_profile(text, text, text, text, text), erp_ref_get(text), erp_ref_set(text, text),
  erp_notif(text, text), erp_hist_get(text, bigint), erp_revert(text, bigint) to anon, authenticated;
commit;
