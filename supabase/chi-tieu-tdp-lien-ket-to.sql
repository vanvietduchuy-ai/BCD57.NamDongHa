-- Chỉ tiêu ĐA06: mỗi tổ dân phố một liên kết riêng để tự nhập số liệu (không cần đăng nhập)

alter table public.ct_tdp_to_dan_pho add column if not exists khoa_nhap text;
update public.ct_tdp_to_dan_pho set khoa_nhap = substr(md5(random()::text || ma || clock_timestamp()::text), 1, 20) where khoa_nhap is null;
create unique index if not exists ct_tdp_to_khoa_nhap on public.ct_tdp_to_dan_pho (khoa_nhap);
insert into public.ct_tdp_cai_dat (khoa, gia_tri) values ('han_to', '15:00') on conflict (khoa) do nothing;

-- Nhật ký tổ gửi số liệu
create table if not exists public.ct_tdp_to_gui (
  id          bigint generated always as identity primary key,
  to_dan_pho  text not null references public.ct_tdp_to_dan_pho(ma) on delete cascade,
  ngay        date not null,
  nguoi       text,
  so_lieu     jsonb not null default '{}'::jsonb,  -- {chi_tieu: so_luong}
  ghi_chu     text,
  luc         timestamptz not null default now()
);
create index if not exists ct_tdp_to_gui_ngay on public.ct_tdp_to_gui (ngay, to_dan_pho);
alter table public.ct_tdp_to_gui enable row level security;
drop policy if exists ct_tdp_to_gui_doc on public.ct_tdp_to_gui;
create policy ct_tdp_to_gui_doc on public.ct_tdp_to_gui for select to authenticated
  using (exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong));

-- Trang nhập của tổ: thông tin tổ, các chỉ tiêu, số đã có
create or replace function public.ct_tdp_to_xem(p_khoa text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t record; homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  select * into t from public.ct_tdp_to_dan_pho where khoa_nhap = p_khoa and hoat_dong;
  if not found then raise exception 'Liên kết không hợp lệ hoặc đã được đổi'; end if;
  return jsonb_build_object(
    'to', jsonb_build_object('ma', t.ma, 'ten', t.ten, 'so_ho', t.so_ho),
    'hom_nay', homnay,
    'han', coalesce((select gia_tri from public.ct_tdp_cai_dat where khoa = 'han_to'), '15:00'),
    'chi_tieu', coalesce((select jsonb_agg(jsonb_build_object('ma', c.ma, 'ten', c.ten) order by c.thu_tu) from public.ct_tdp_chi_tieu c where c.hoat_dong), '[]'::jsonb),
    'so_lieu', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', v.chi_tieu, 'ngay', v.ngay, 'so_luong', v.so_luong))
                 from public.ct_tdp_van_dong v where v.to_dan_pho = t.ma and v.ngay >= homnay - 30), '[]'::jsonb),
    'ghi_chu', coalesce((select jsonb_agg(jsonb_build_object('ngay', g.ngay, 'ghi_chu', g.ghi_chu)) from public.ct_tdp_ghi_chu g where g.to_dan_pho = t.ma and g.ngay >= homnay - 30), '[]'::jsonb),
    'da_gui', coalesce((select jsonb_agg(jsonb_build_object('ngay', x.ngay, 'nguoi', x.nguoi, 'luc', x.luc) order by x.luc desc)
                 from (select * from public.ct_tdp_to_gui where to_dan_pho = t.ma and ngay >= homnay - 14 order by luc desc limit 20) x), '[]'::jsonb)
  );
end $$;
revoke all on function public.ct_tdp_to_xem(text) from public;
grant execute on function public.ct_tdp_to_xem(text) to anon, authenticated;

-- Tổ gửi số liệu: p_dong = [{chi_tieu, so_luong}] (so_luong '' = bỏ qua)
create or replace function public.ct_tdp_to_gui_so(p_khoa text, p_ngay date, p_nguoi text, p_dong jsonb, p_ghi_chu text)
returns void language plpgsql security definer set search_path = public as $$
declare t record; o jsonb; homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; sl jsonb := '{}'::jsonb;
begin
  select * into t from public.ct_tdp_to_dan_pho where khoa_nhap = p_khoa and hoat_dong;
  if not found then raise exception 'Liên kết không hợp lệ hoặc đã được đổi'; end if;
  if p_ngay is null or p_ngay > homnay or p_ngay < homnay - 2 then raise exception 'Chỉ nhập được số liệu hôm nay hoặc 2 ngày trước'; end if;
  if coalesce(trim(p_nguoi), '') = '' then raise exception 'Nhập họ tên người báo cáo'; end if;
  for o in select * from jsonb_array_elements(coalesce(p_dong, '[]'::jsonb)) loop
    continue when coalesce(o->>'so_luong', '') = '';
    if not exists (select 1 from public.ct_tdp_chi_tieu c where c.ma = o->>'chi_tieu' and c.hoat_dong) then raise exception 'Chỉ tiêu không hợp lệ'; end if;
    if (o->>'so_luong')::int < 0 or (o->>'so_luong')::int > 100000 then raise exception 'Số liệu không hợp lệ'; end if;
    insert into public.ct_tdp_van_dong (chi_tieu, ngay, to_dan_pho, so_luong, boi, cap_nhat)
    values (o->>'chi_tieu', p_ngay, t.ma, (o->>'so_luong')::int, null, now())
    on conflict (chi_tieu, ngay, to_dan_pho) do update set so_luong = excluded.so_luong, boi = null, cap_nhat = now();
    sl := sl || jsonb_build_object(o->>'chi_tieu', (o->>'so_luong')::int);
  end loop;
  if sl = '{}'::jsonb and coalesce(trim(p_ghi_chu), '') = '' then raise exception 'Chưa nhập số liệu nào'; end if;
  if coalesce(trim(p_ghi_chu), '') <> '' then
    insert into public.ct_tdp_ghi_chu (ngay, to_dan_pho, ghi_chu) values (p_ngay, t.ma, left(trim(p_ghi_chu), 500))
    on conflict (ngay, to_dan_pho) do update set ghi_chu = excluded.ghi_chu;
  end if;
  insert into public.ct_tdp_to_gui (to_dan_pho, ngay, nguoi, so_lieu, ghi_chu) values (t.ma, p_ngay, left(trim(p_nguoi), 80), sl, nullif(left(trim(coalesce(p_ghi_chu, '')), 500), ''));
end $$;
revoke all on function public.ct_tdp_to_gui_so(text, date, text, jsonb, text) from public;
grant execute on function public.ct_tdp_to_gui_so(text, date, text, jsonb, text) to anon, authenticated;

-- Quản lý liên kết của tổ (Thường trực và cơ quan chủ trì): 'xem' | 'doi' (đổi liên kết một tổ) | 'han' (đổi hạn gửi của tổ)
create or replace function public.ct_tdp_to_lien_ket(p_hanh_dong text, p_to text default null, p_gia_tri text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong and (n.vai_tro in ('admin','quan_tri')
      or exists (select 1 from public.ct_tdp_chi_tieu c where c.hoat_dong and c.chu_tri_id = n.don_vi_id))) then
    raise exception 'Chỉ Cơ quan Thường trực và cơ quan chủ trì quản lý liên kết của tổ';
  end if;
  if p_hanh_dong = 'doi' then
    update public.ct_tdp_to_dan_pho set khoa_nhap = substr(md5(random()::text || ma || clock_timestamp()::text), 1, 20) where ma = p_to;
  elsif p_hanh_dong = 'han' then
    if p_gia_tri !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Giờ không hợp lệ (dạng 15:00)'; end if;
    insert into public.ct_tdp_cai_dat (khoa, gia_tri) values ('han_to', p_gia_tri) on conflict (khoa) do update set gia_tri = excluded.gia_tri;
  end if;
  return jsonb_build_object(
    'han', coalesce((select gia_tri from public.ct_tdp_cai_dat where khoa = 'han_to'), '15:00'),
    'to', coalesce((select jsonb_agg(jsonb_build_object('ma', ma, 'ten', ten, 'khoa', khoa_nhap) order by thu_tu) from public.ct_tdp_to_dan_pho where hoat_dong), '[]'::jsonb));
end $$;
grant execute on function public.ct_tdp_to_lien_ket(text, text, text) to authenticated;

notify pgrst, 'reload schema';
select ma, ten, khoa_nhap from public.ct_tdp_to_dan_pho order by thu_tu;
