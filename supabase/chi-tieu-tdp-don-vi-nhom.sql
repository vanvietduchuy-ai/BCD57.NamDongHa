-- Chỉ tiêu ĐA06: đơn vị phụ trách theo 3 nhóm (Văn bản giao chỉ tiêu của UBND phường).
-- Mỗi công dân trong danh sách do 1 đơn vị chịu trách nhiệm. Người nhập chọn đơn vị của mình + họ tên rồi tích chọn.
-- Kết quả tính cho đơn vị phụ trách công dân (A nhóm 1 làm cho công dân X của nhóm 2 → nhóm 2 được tính).
-- Công dân ngoài danh sách do người nhập thêm vào → thuộc đơn vị của người nhập, tính hoàn thành cho đơn vị đó.

create table if not exists public.ct_tdp_dv (
  id          bigint generated always as identity primary key,
  ten         text not null,
  nhom        int not null check (nhom in (1, 2, 3)),
  loai        text,                -- mttq | ubnd | dang | truong | to
  to_dan_pho  text references public.ct_tdp_to_dan_pho(ma),
  thu_tu      int not null default 0,
  hoat_dong   boolean not null default true,
  tao         timestamptz not null default now()
);
create unique index if not exists ct_tdp_dv_ten on public.ct_tdp_dv (lower(ten));
alter table public.ct_tdp_dv enable row level security;
drop policy if exists ct_tdp_dv_doc on public.ct_tdp_dv;
create policy ct_tdp_dv_doc on public.ct_tdp_dv for select to authenticated using (true);

alter table public.ct_tdp_dan add column if not exists don_vi_id bigint references public.ct_tdp_dv(id);
alter table public.ct_tdp_dan add column if not exists nguon_ds text not null default 'file';   -- file | bo_sung
alter table public.ct_tdp_dan add column if not exists them_boi text;
alter table public.ct_tdp_dan add column if not exists them_luc timestamptz;
create index if not exists ct_tdp_dan_dv on public.ct_tdp_dan (don_vi_id);
alter table public.ct_tdp_dan_dau add column if not exists don_vi_nhap bigint references public.ct_tdp_dv(id);

-- Danh mục đơn vị
insert into public.ct_tdp_dv (ten, nhom, loai, thu_tu) values
 ('Văn phòng UBMT', 1, 'mttq', 101), ('Hội CCB', 1, 'mttq', 102), ('Hội nông dân', 1, 'mttq', 103), ('Hội phụ nữ', 1, 'mttq', 104),
 ('Đoàn TN', 1, 'mttq', 105), ('Liên đoàn lao động', 1, 'mttq', 106),
 ('Lãnh đạo HĐND và UBND phường', 1, 'ubnd', 201), ('Văn phòng HĐND và UBND phường', 1, 'ubnd', 202), ('Phòng Kinh tế, Hạ tầng và Đô thị', 1, 'ubnd', 203),
 ('Phòng Văn hóa – Xã hội', 1, 'ubnd', 204), ('Trung tâm Phục vụ hành chính công', 1, 'ubnd', 205), ('Trung tâm Dịch vụ tổng hợp', 1, 'ubnd', 206),
 ('Ban Quản lý dự án đầu tư xây dựng', 1, 'ubnd', 207), ('Trạm Y tế', 1, 'ubnd', 208),
 ('Văn phòng Đảng ủy', 1, 'dang', 301), ('Ban Xây dựng Đảng', 1, 'dang', 302), ('Ủy ban Kiểm tra Đảng ủy', 1, 'dang', 303),
 ('Mầm non Sao Mai', 2, 'truong', 401), ('Mầm non Sen Hồng', 2, 'truong', 402), ('Tiểu học Hàm Nghi', 2, 'truong', 403), ('Tiểu học Võ Thị Sáu', 2, 'truong', 404),
 ('Tiểu học Lê Hồng Phong', 2, 'truong', 405), ('THCS Nguyễn Huệ', 2, 'truong', 406), ('THCS Phan Đình Phùng', 2, 'truong', 407)
on conflict do nothing;
insert into public.ct_tdp_dv (ten, nhom, loai, to_dan_pho, thu_tu)
select 'Tổ CNSCĐ&ĐA06 - ' || regexp_replace(regexp_replace(t.ten, '^Tổ dân phố (\d+)$', 'TDP \1'), '^Tổ dân phố ', ''), 3, 'to', t.ma, 500 + t.thu_tu
from public.ct_tdp_to_dan_pho t
on conflict do nothing;

-- Tìm (hoặc tạo) đơn vị theo tên trong file
create or replace function public.ct_tdp_dv_theo_ten(p_ten text)
returns bigint language plpgsql security definer set search_path = public as $$
declare d bigint; x text := lower(trim(regexp_replace(coalesce(p_ten, ''), '\s+', ' ', 'g')));
begin
  if x = '' then return null; end if;
  select id into d from public.ct_tdp_dv where lower(ten) = x;
  if d is null then
    insert into public.ct_tdp_dv (ten, nhom, loai, thu_tu)
    values (trim(p_ten), case when x like 'tổ cnscđ%' then 3 when x ~ '(trường|mầm non|tiểu học|thcs|thpt)' then 2 else 1 end, null, 900)
    returning id into d;
  end if;
  return d;
end $$;
revoke all on function public.ct_tdp_dv_theo_ten(text) from public;

-- Khoá liên kết nhập chung cho các đơn vị
insert into public.ct_tdp_cai_dat (khoa, gia_tri) values ('khoa_nhap_chung', 'da06-' || (select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + floor(random()*31)::int, 1), '') from generate_series(1,4)))
on conflict (khoa) do nothing;

-- Xác thực khoá: khoá chung → '*', khoá tổ → mã tổ
create or replace function public.ct_tdp_khoa(p_khoa text)
returns text language plpgsql stable security definer set search_path = public as $$
declare m text;
begin
  if exists (select 1 from public.ct_tdp_cai_dat where khoa = 'khoa_nhap_chung' and gia_tri = p_khoa) then return '*'; end if;
  select ma into m from public.ct_tdp_to_dan_pho where khoa_nhap = p_khoa and hoat_dong;
  if m is null then raise exception 'Liên kết không hợp lệ hoặc đã được đổi'; end if;
  return m;
end $$;
revoke all on function public.ct_tdp_khoa(text) from public;

-- Thông tin trang nhập: đơn vị (3 nhóm), tổ, chỉ tiêu, hạn
create or replace function public.ct_tdp_nhap_mo(p_khoa text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k text := public.ct_tdp_khoa(p_khoa);
begin
  return jsonb_build_object(
    'to_khoa', case when k = '*' then null else k end,
    'hom_nay', (now() at time zone 'Asia/Ho_Chi_Minh')::date,
    'han', coalesce((select gia_tri from public.ct_tdp_cai_dat where khoa = 'han_to'), '15:00'),
    'don_vi', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'ten', d.ten, 'nhom', d.nhom, 'loai', d.loai, 'to', d.to_dan_pho,
                 'so', (select count(*) from public.ct_tdp_dan x where x.don_vi_id = d.id and x.hoat_dong)) order by d.nhom, d.thu_tu, d.ten)
               from public.ct_tdp_dv d where d.hoat_dong), '[]'::jsonb),
    'to', coalesce((select jsonb_agg(jsonb_build_object('ma', t.ma, 'ten', t.ten) order by t.thu_tu) from public.ct_tdp_to_dan_pho t where t.hoat_dong), '[]'::jsonb),
    'chi_tieu', coalesce((select jsonb_agg(jsonb_build_object('ma', c.ma, 'ten', c.ten, 'hoi_so_nha', c.hoi_so_nha) order by c.thu_tu) from public.ct_tdp_chi_tieu c where c.hoat_dong), '[]'::jsonb)
  );
end $$;
revoke all on function public.ct_tdp_nhap_mo(text) from public;
grant execute on function public.ct_tdp_nhap_mo(text) to anon, authenticated;

-- Danh sách công dân do một đơn vị phụ trách (không trả số điện thoại)
create or replace function public.ct_tdp_nhap_ds(p_khoa text, p_dv bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k text := public.ct_tdp_khoa(p_khoa);
begin
  return jsonb_build_object(
    'dan', coalesce((select jsonb_agg(jsonb_build_array(x.id, x.ho_ten, x.nam_sinh, x.dia_chi, x.so_nha, x.to_dan_pho, x.nguon_ds) order by x.to_dan_pho, x.stt nulls last, x.id)
             from public.ct_tdp_dan x where x.don_vi_id = p_dv and x.hoat_dong), '[]'::jsonb),
    'dau', coalesce((select jsonb_agg(jsonb_build_array(d.dan_id, d.chi_tieu, d.nguon, d.ngay, d.nguoi, d.so_nha, d.luc, d.don_vi_nhap))
             from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id where x.don_vi_id = p_dv and x.hoat_dong), '[]'::jsonb)
  );
end $$;
revoke all on function public.ct_tdp_nhap_ds(text, bigint) from public;
grant execute on function public.ct_tdp_nhap_ds(text, bigint) to anon, authenticated;

-- Tìm công dân toàn phường (tối đa 40 kết quả, cần ít nhất 2 ký tự)
create or replace function public.ct_tdp_nhap_tim(p_khoa text, p_q text, p_to text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k text := public.ct_tdp_khoa(p_khoa); q text := lower(trim(coalesce(p_q, '')));
begin
  if length(q) < 2 then return jsonb_build_object('dan', '[]'::jsonb, 'dau', '[]'::jsonb); end if;
  return (with kq as (
      select x.* from public.ct_tdp_dan x
      where x.hoat_dong and (p_to is null or x.to_dan_pho = p_to)
        and (lower(x.ho_ten) like '%' || q || '%' or lower(coalesce(x.dia_chi, '')) like '%' || q || '%' or coalesce(x.nam_sinh::text, '') = q)
      order by (lower(x.ho_ten) like q || '%') desc, x.ho_ten limit 40)
    select jsonb_build_object(
      'dan', coalesce((select jsonb_agg(jsonb_build_array(kq.id, kq.ho_ten, kq.nam_sinh, kq.dia_chi, kq.so_nha, kq.to_dan_pho, kq.nguon_ds, kq.don_vi_id)) from kq), '[]'::jsonb),
      'dau', coalesce((select jsonb_agg(jsonb_build_array(d.dan_id, d.chi_tieu, d.nguon, d.ngay, d.nguoi, d.so_nha, d.luc, d.don_vi_nhap)) from public.ct_tdp_dan_dau d join kq on kq.id = d.dan_id), '[]'::jsonb)));
end $$;
revoke all on function public.ct_tdp_nhap_tim(text, text, text) from public;
grant execute on function public.ct_tdp_nhap_tim(text, text, text) to anon, authenticated;

-- Tích / bỏ tích (ghi đơn vị người nhập; kết quả tính cho đơn vị phụ trách công dân)
create or replace function public.ct_tdp_nhap_tich(p_khoa text, p_dv bigint, p_nguoi text, p_dan bigint, p_ct text, p_bat boolean, p_so_nha text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k text := public.ct_tdp_khoa(p_khoa); x record; d record; c record; homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if coalesce(trim(p_nguoi), '') = '' then raise exception 'Nhập họ tên người nhập trước'; end if;
  if not exists (select 1 from public.ct_tdp_dv where id = p_dv and hoat_dong) then raise exception 'Chọn đơn vị của người nhập'; end if;
  select * into c from public.ct_tdp_chi_tieu where ma = p_ct and hoat_dong;
  if not found then raise exception 'Chỉ tiêu không hợp lệ'; end if;
  select * into x from public.ct_tdp_dan where id = p_dan and hoat_dong;
  if not found then raise exception 'Không tìm thấy công dân'; end if;
  perform public.ct_tdp_dan_dam_bao_goc(x.to_dan_pho, p_ct);
  select * into d from public.ct_tdp_dan_dau where dan_id = p_dan and chi_tieu = p_ct;
  if p_bat then
    if found then raise exception 'Công dân này đã được đánh dấu'; end if;
    if c.hoi_so_nha and coalesce(trim(p_so_nha), '') = '' then raise exception 'Ghi rõ số nhà'; end if;
    insert into public.ct_tdp_dan_dau (dan_id, chi_tieu, nguon, ngay, nguoi, so_nha, don_vi_nhap)
    values (p_dan, p_ct, 'to', homnay, left(trim(p_nguoi), 80), nullif(left(trim(coalesce(p_so_nha, '')), 40), ''), p_dv);
  else
    if not found then return jsonb_build_object('ok', true); end if;
    if d.nguon <> 'to' or d.ngay <> homnay then raise exception 'Chỉ bỏ tích được trong ngày đã tích. Cần sửa, liên hệ Phòng Văn hoá – Xã hội'; end if;
    delete from public.ct_tdp_dan_dau where dan_id = p_dan and chi_tieu = p_ct;
  end if;
  perform public.ct_tdp_dan_ghi_so(x.to_dan_pho, p_ct);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ct_tdp_nhap_tich(text, bigint, text, bigint, text, boolean, text) from public;
grant execute on function public.ct_tdp_nhap_tich(text, bigint, text, bigint, text, boolean, text) to anon, authenticated;

-- Thêm công dân ngoài danh sách: thuộc đơn vị người nhập, tính hoàn thành các nội dung đã làm
create or replace function public.ct_tdp_nhap_them(p_khoa text, p_dv bigint, p_nguoi text, p_to text, p_ho_ten text, p_nam_sinh int, p_dia_chi text, p_cts text[], p_so_nha text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k text := public.ct_tdp_khoa(p_khoa); did bigint; ct text; homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if coalesce(trim(p_nguoi), '') = '' then raise exception 'Nhập họ tên người nhập trước'; end if;
  if not exists (select 1 from public.ct_tdp_dv where id = p_dv and hoat_dong) then raise exception 'Chọn đơn vị của người nhập'; end if;
  if coalesce(trim(p_ho_ten), '') = '' then raise exception 'Nhập họ tên công dân'; end if;
  if p_nam_sinh is null or p_nam_sinh < 1900 or p_nam_sinh > extract(year from now()) then raise exception 'Năm sinh không hợp lệ'; end if;
  if not exists (select 1 from public.ct_tdp_to_dan_pho where ma = p_to) then raise exception 'Chọn tổ dân phố của công dân'; end if;
  if coalesce(array_length(p_cts, 1), 0) = 0 then raise exception 'Chọn ít nhất một nội dung đã thực hiện'; end if;
  if exists (select 1 from public.ct_tdp_dan where to_dan_pho = p_to and lower(ho_ten) = lower(trim(p_ho_ten)) and nam_sinh = p_nam_sinh and hoat_dong) then
    raise exception 'Công dân này đã có trong danh sách tổ — tìm tên để tích chọn';
  end if;
  insert into public.ct_tdp_dan (to_dan_pho, ho_ten, nam_sinh, dia_chi, so_nha, don_vi_id, nguon_ds, them_boi, them_luc)
  values (p_to, trim(p_ho_ten), p_nam_sinh, nullif(trim(coalesce(p_dia_chi, '')), ''), nullif(trim(coalesce(p_so_nha, '')), ''), p_dv, 'bo_sung', left(trim(p_nguoi), 80), now())
  returning id into did;
  foreach ct in array p_cts loop
    continue when not exists (select 1 from public.ct_tdp_chi_tieu where ma = ct and hoat_dong);
    perform public.ct_tdp_dan_dam_bao_goc(p_to, ct);
    insert into public.ct_tdp_dan_dau (dan_id, chi_tieu, nguon, ngay, nguoi, so_nha, don_vi_nhap)
    values (did, ct, 'to', homnay, left(trim(p_nguoi), 80), case when ct = 'DDSN' then nullif(trim(coalesce(p_so_nha, '')), '') end, p_dv);
    perform public.ct_tdp_dan_ghi_so(p_to, ct);
  end loop;
  return jsonb_build_object('id', did);
end $$;
revoke all on function public.ct_tdp_nhap_them(text, bigint, text, text, text, int, text, text[], text) from public;
grant execute on function public.ct_tdp_nhap_them(text, bigint, text, text, text, int, text, text[], text) to anon, authenticated;

-- Tổng hợp theo đơn vị (3 nhóm) cho Phòng VH-XH
create or replace function public.ct_tdp_dv_tong_hop()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong) then raise exception 'Chưa đăng nhập'; end if;
  return jsonb_build_object(
    'khoa_chung', (select gia_tri from public.ct_tdp_cai_dat where khoa = 'khoa_nhap_chung'),
    'don_vi', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'ten', d.ten, 'nhom', d.nhom, 'loai', d.loai, 'to', d.to_dan_pho, 'hoat_dong', d.hoat_dong,
        'phai', (select count(*) from public.ct_tdp_dan x where x.don_vi_id = d.id and x.hoat_dong and x.nguon_ds = 'file'),
        'bo_sung', (select count(*) from public.ct_tdp_dan x where x.don_vi_id = d.id and x.hoat_dong and x.nguon_ds = 'bo_sung'),
        'to_ds', (select coalesce(jsonb_agg(distinct x.to_dan_pho), '[]'::jsonb) from public.ct_tdp_dan x where x.don_vi_id = d.id and x.hoat_dong)) order by d.nhom, d.thu_tu, d.ten)
      from public.ct_tdp_dv d), '[]'::jsonb),
    'ket_qua', coalesce((select jsonb_agg(jsonb_build_object('dv', s.don_vi_id, 'ct', s.chi_tieu, 'da', s.da, 'he_thong', s.ht, 'tich', s.tt, 'hom_nay', s.hn)) from (
        select x.don_vi_id, d.chi_tieu, count(*) da, count(*) filter (where d.nguon = 'he_thong') ht, count(*) filter (where d.nguon = 'to') tt,
               count(*) filter (where d.nguon = 'to' and d.ngay = homnay) hn
        from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id where x.hoat_dong and x.don_vi_id is not null group by 1, 2) s), '[]'::jsonb),
    'ho_tro', coalesce((select jsonb_agg(jsonb_build_object('dv', s.don_vi_nhap, 'so', s.n, 'hom_nay', s.hn)) from (
        select d.don_vi_nhap, count(*) n, count(*) filter (where d.ngay = homnay) hn from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id
        where d.nguon = 'to' and d.don_vi_nhap is not null and d.don_vi_nhap is distinct from x.don_vi_id group by 1) s), '[]'::jsonb),
    'nguoi_nhap', coalesce((select jsonb_agg(jsonb_build_object('dv', s.don_vi_nhap, 'nguoi', s.nguoi, 'so', s.n, 'cuoi', s.cuoi)) from (
        select d.don_vi_nhap, d.nguoi, count(*) n, max(d.luc) cuoi from public.ct_tdp_dan_dau d where d.nguon = 'to' and d.don_vi_nhap is not null group by 1, 2) s), '[]'::jsonb)
  );
end $$;
grant execute on function public.ct_tdp_dv_tong_hop() to authenticated;

-- Quản lý đơn vị (Thường trực / cơ quan chủ trì): thêm, đổi nhóm, đổi tên, ẩn; đổi khoá nhập chung
create or replace function public.ct_tdp_dv_luu(p_id bigint, p_ten text, p_nhom int, p_hoat_dong boolean default true)
returns bigint language plpgsql security definer set search_path = public as $$
declare d bigint := p_id;
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong and (n.vai_tro in ('admin','quan_tri')
      or exists (select 1 from public.ct_tdp_chi_tieu c where c.hoat_dong and c.chu_tri_id = n.don_vi_id))) then
    raise exception 'Chỉ Cơ quan Thường trực và cơ quan chủ trì quản lý đơn vị';
  end if;
  if coalesce(trim(p_ten), '') = '' or p_nhom not in (1, 2, 3) then raise exception 'Nhập tên đơn vị và nhóm'; end if;
  if d is null then
    insert into public.ct_tdp_dv (ten, nhom, loai, thu_tu) values (trim(p_ten), p_nhom, case p_nhom when 2 then 'truong' when 3 then 'to' else null end, 800) returning id into d;
  else
    update public.ct_tdp_dv set ten = trim(p_ten), nhom = p_nhom, hoat_dong = coalesce(p_hoat_dong, true) where id = d;
  end if;
  return d;
end $$;
revoke all on function public.ct_tdp_dv_luu(bigint, text, int, boolean) from public;
grant execute on function public.ct_tdp_dv_luu(bigint, text, int, boolean) to authenticated;

create or replace function public.ct_tdp_doi_khoa_chung()
returns text language plpgsql security definer set search_path = public as $$
declare k text := 'da06-' || (select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + floor(random()*31)::int, 1), '') from generate_series(1,4));
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong and (n.vai_tro in ('admin','quan_tri')
      or exists (select 1 from public.ct_tdp_chi_tieu c where c.hoat_dong and c.chu_tri_id = n.don_vi_id))) then
    raise exception 'Không có quyền';
  end if;
  update public.ct_tdp_cai_dat set gia_tri = k where khoa = 'khoa_nhap_chung';
  return k;
end $$;
revoke all on function public.ct_tdp_doi_khoa_chung() from public;
grant execute on function public.ct_tdp_doi_khoa_chung() to authenticated;

-- Nạp danh sách: nhận cột "Đơn vị chịu trách nhiệm" (o->>'don_vi')
do $x$ begin execute replace(pg_get_functiondef('public.ct_tdp_dan_nap(text,text[],jsonb)'::regprocedure),
  'ids := ids || did;',
  'ids := ids || did; if coalesce(trim(o->>''don_vi''), '''') <> '''' then update public.ct_tdp_dan set don_vi_id = public.ct_tdp_dv_theo_ten(o->>''don_vi'') where id = did; end if;'); end $x$;
notify pgrst, 'reload schema';
select (select count(*) from public.ct_tdp_dv) so_dv, (select gia_tri from public.ct_tdp_cai_dat where khoa = 'khoa_nhap_chung') khoa;

-- (17/12/2026, văn bản V3) Chia 4 khối: 1 = UBMTTQ, CT-XH, cơ quan tham mưu giúp việc Đảng ủy; 2 = cơ quan UBND; 3 = trường học; 4 = Tổ CNSCĐ&ĐA06
alter table public.ct_tdp_dv drop constraint if exists ct_tdp_dv_nhom_check;
update public.ct_tdp_dv set nhom = case when loai in ('mttq','dang') then 1 when loai = 'ubnd' then 2 when loai = 'truong' then 3 when loai = 'to' then 4 else nhom end;
alter table public.ct_tdp_dv add constraint ct_tdp_dv_nhom_check check (nhom in (1, 2, 3, 4));
-- ct_tdp_dv_theo_ten / ct_tdp_dv_luu sửa tương ứng (replace trên định nghĩa hàm)

-- (17/12/2026) Bỏ liên kết riêng từng tổ, chỉ dùng link nhập chung /nhap/<khoa_nhap_chung>
update public.ct_tdp_to_dan_pho set khoa_nhap = null;
