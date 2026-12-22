-- Tìm công dân không phân biệt dấu, không cần đúng thứ tự từ; tra cứu & sửa công dân (kể cả chưa tích)
create or replace function public.ct_tdp_bo_dau(s text)
returns text language sql immutable parallel safe as $$
  select regexp_replace(translate(lower(normalize(coalesce(s, ''), NFC)), 'àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ', 'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'), '\s+', ' ', 'g');
$$;

-- Điều kiện khớp: mọi từ trong ô tìm đều có trong (họ tên + địa chỉ + năm sinh), bỏ dấu
create or replace function public.ct_tdp_dan_khop(x public.ct_tdp_dan, q text)
returns boolean language sql immutable as $$
  select not exists (select 1 from unnest(string_to_array(public.ct_tdp_bo_dau(q), ' ')) w
    where w <> '' and position(w in public.ct_tdp_bo_dau(x.ho_ten || ' ' || coalesce(x.dia_chi, '') || ' ' || coalesce(x.so_nha, '') || ' ' || coalesce(x.nam_sinh::text, ''))) = 0);
$$;


-- Tra cứu công dân cho Cơ quan Thường trực (đã đăng nhập): theo tên/địa chỉ/năm sinh, lọc đơn vị, tổ
notify pgrst, 'reload schema';
-- Tăng tốc: cột chuỗi tìm kiếm bỏ dấu tính sẵn
alter table public.ct_tdp_dan add column if not exists tim text generated always as (public.ct_tdp_bo_dau(ho_ten || ' ' || coalesce(dia_chi, '') || ' ' || coalesce(so_nha, '') || ' ' || coalesce(nam_sinh::text, ''))) stored;
create or replace function public.ct_tdp_dan_khop(x public.ct_tdp_dan, q text)
returns boolean language sql immutable as $$
  select not exists (select 1 from unnest(string_to_array(public.ct_tdp_bo_dau(q), ' ')) w where w <> '' and position(w in x.tim) = 0);
$$;
notify pgrst, 'reload schema';
explain analyze select public.ct_tdp_nhap_tim((select gia_tri from ct_tdp_cai_dat where khoa='khoa_nhap_chung'), 'tran van hung');

-- Mẫu tìm: mỗi từ (bỏ dấu) thành '%từ%'
create or replace function public.ct_tdp_mau_tim(q text)
returns text[] language sql immutable as $$
  select coalesce(array_agg('%' || w || '%'), '{}') from unnest(string_to_array(public.ct_tdp_bo_dau(trim(coalesce(q, ''))), ' ')) w where w <> '';
$$;
create extension if not exists pg_trgm with schema extensions;
create index if not exists ct_tdp_dan_tim_trgm on public.ct_tdp_dan using gin (tim extensions.gin_trgm_ops);
-- Xếp hạng: khớp nguyên từ trong họ tên lên trước, rồi khớp trong họ tên, rồi địa chỉ
create or replace function public.ct_tdp_hang_tim(ho_ten text, q text)
returns int language sql immutable as $$
  with w as (select w from unnest(string_to_array(public.ct_tdp_bo_dau(trim(coalesce(q, ''))), ' ')) w where w <> ''),
       t as (select ' ' || public.ct_tdp_bo_dau(ho_ten) || ' ' h)
  select case when (select h from t) = ' ' || public.ct_tdp_bo_dau(trim(q)) || ' ' then 0
              when not exists (select 1 from w, t where position(' ' || w || ' ' in h) = 0 and w !~ '^[0-9]+$') then 1
              when not exists (select 1 from w, t where position(w in h) = 0 and w !~ '^[0-9]+$') then 2
              else 3 end;
$$;

create or replace function public.ct_tdp_nhap_tim(p_khoa text, p_q text, p_to text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k text := public.ct_tdp_khoa(p_khoa); q text := trim(coalesce(p_q, '')); qb text := public.ct_tdp_bo_dau(trim(coalesce(p_q, ''))); m text[] := public.ct_tdp_mau_tim(p_q);
begin
  if length(q) < 2 then return jsonb_build_object('dan', '[]'::jsonb, 'dau', '[]'::jsonb); end if;
  return (with kq as (
      select x.* from public.ct_tdp_dan x
      where x.hoat_dong and (p_to is null or x.to_dan_pho = p_to) and x.tim like all (m)
      order by public.ct_tdp_hang_tim(x.ho_ten, q), x.ho_ten limit 40)
    select jsonb_build_object(
      'dan', coalesce((select jsonb_agg(jsonb_build_array(kq.id, kq.ho_ten, kq.nam_sinh, kq.dia_chi, kq.so_nha, kq.to_dan_pho, kq.nguon_ds, kq.don_vi_id)) from kq), '[]'::jsonb),
      'dau', coalesce((select jsonb_agg(jsonb_build_array(d.dan_id, d.chi_tieu, d.nguon, d.ngay, d.nguoi, d.so_nha, d.luc, d.don_vi_nhap)) from public.ct_tdp_dan_dau d join kq on kq.id = d.dan_id), '[]'::jsonb)));
end $$;
revoke all on function public.ct_tdp_nhap_tim(text, text, text) from public;
grant execute on function public.ct_tdp_nhap_tim(text, text, text) to anon, authenticated;
create or replace function public.ct_tdp_dan_tra_cuu(p_q text, p_dv bigint default null, p_to text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare q text := trim(coalesce(p_q, '')); m text[] := public.ct_tdp_mau_tim(p_q);
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong) then raise exception 'Chưa đăng nhập'; end if;
  if length(q) < 2 and p_dv is null and p_to is null then return jsonb_build_object('dan', '[]'::jsonb, 'so', 0); end if;
  return (with kq as (
      select x.* from public.ct_tdp_dan x
      where x.hoat_dong and (p_to is null or x.to_dan_pho = p_to) and (p_dv is null or x.don_vi_id = p_dv)
        and (length(q) < 2 or x.tim like all (m))),
    top as (select *, public.ct_tdp_hang_tim(ho_ten, q) hang from kq order by hang, public.ct_tdp_bo_dau(ho_ten), nam_sinh limit 200)
    select jsonb_build_object('so', (select count(*) from kq),
      'dan', coalesce((select jsonb_agg(jsonb_build_array(t.id, t.ho_ten, t.nam_sinh, t.to_dan_pho, t.dia_chi, t.don_vi_id, t.nguon_ds,
          (select coalesce(jsonb_agg(d.chi_tieu order by d.chi_tieu), '[]'::jsonb) from public.ct_tdp_dan_dau d where d.dan_id = t.id)) order by t.hang, public.ct_tdp_bo_dau(t.ho_ten), t.nam_sinh) from top t), '[]'::jsonb)));
end $$;
revoke all on function public.ct_tdp_dan_tra_cuu(text, bigint, text) from public;
grant execute on function public.ct_tdp_dan_tra_cuu(text, bigint, text) to authenticated;
notify pgrst, 'reload schema';
