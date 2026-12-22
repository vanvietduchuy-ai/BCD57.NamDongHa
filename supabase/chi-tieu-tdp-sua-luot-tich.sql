-- Sửa lượt tích của người nhập (chỉ Cơ quan Thường trực / cơ quan chủ trì, đã đăng nhập)
-- 1) Sửa / xoá một lượt tích  2) Sửa hàng loạt theo người nhập: đổi tên, chuyển đơn vị, xoá
-- Mọi thao tác ghi nhật ký để tra lại.

create table if not exists public.ct_tdp_sua_nhat_ky (
  id        bigserial primary key,
  luc       timestamptz not null default now(),
  ai        uuid,
  hanh_dong text not null,
  du_lieu   jsonb
);
alter table public.ct_tdp_sua_nhat_ky enable row level security;

create or replace function public.ct_tdp_co_quyen_sua()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong and (n.vai_tro in ('admin','quan_tri')
    or exists (select 1 from public.ct_tdp_chi_tieu c where c.hoat_dong and c.chu_tri_id = n.don_vi_id)));
$$;
grant execute on function public.ct_tdp_co_quyen_sua() to authenticated;

-- Sửa một lượt tích: p_xoa = true để xoá; nếu không thì đổi người nhập / đơn vị nhập / số nhà
create or replace function public.ct_tdp_dau_sua(p_dan bigint, p_ct text, p_xoa boolean, p_nguoi text default null, p_dv bigint default null, p_so_nha text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d record; t text;
begin
  if not public.ct_tdp_co_quyen_sua() then raise exception 'Chỉ Cơ quan Thường trực được sửa lượt tích'; end if;
  select * into d from public.ct_tdp_dan_dau where dan_id = p_dan and chi_tieu = p_ct;
  if not found then raise exception 'Không tìm thấy lượt tích'; end if;
  if d.nguon <> 'to' then raise exception 'Lượt này lấy từ số liệu hệ thống, không sửa ở đây'; end if;
  select to_dan_pho into t from public.ct_tdp_dan where id = p_dan;
  insert into public.ct_tdp_sua_nhat_ky (ai, hanh_dong, du_lieu)
  values (auth.uid(), case when p_xoa then 'xoa' else 'sua' end,
          jsonb_build_object('truoc', to_jsonb(d), 'nguoi', p_nguoi, 'dv', p_dv, 'so_nha', p_so_nha));
  if p_xoa then
    delete from public.ct_tdp_dan_dau where dan_id = p_dan and chi_tieu = p_ct;
    perform public.ct_tdp_dan_ghi_so(t, p_ct);
  else
    if coalesce(trim(p_nguoi), '') = '' then raise exception 'Nhập tên người nhập'; end if;
    if p_dv is not null and not exists (select 1 from public.ct_tdp_dv where id = p_dv) then raise exception 'Đơn vị không hợp lệ'; end if;
    update public.ct_tdp_dan_dau set nguoi = left(trim(p_nguoi), 80), don_vi_nhap = coalesce(p_dv, don_vi_nhap),
      so_nha = case when p_ct = 'DDSN' then coalesce(nullif(left(trim(coalesce(p_so_nha, '')), 40), ''), so_nha) else so_nha end
    where dan_id = p_dan and chi_tieu = p_ct;
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ct_tdp_dau_sua(bigint, text, boolean, text, bigint, text) from public;
grant execute on function public.ct_tdp_dau_sua(bigint, text, boolean, text, bigint, text) to authenticated;

-- Sửa hàng loạt mọi lượt của một người nhập thuộc một đơn vị (trong khoảng ngày)
-- p_hanh_dong: 'doi_ten' (p_ten_moi), 'chuyen_dv' (p_dv_moi), 'xoa'
create or replace function public.ct_tdp_nguoi_sua(p_dv bigint, p_nguoi text, p_tu date, p_den date, p_hanh_dong text, p_ten_moi text default null, p_dv_moi bigint default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int; r record;
begin
  if not public.ct_tdp_co_quyen_sua() then raise exception 'Chỉ Cơ quan Thường trực được sửa lượt tích'; end if;
  if p_hanh_dong not in ('doi_ten', 'chuyen_dv', 'xoa') then raise exception 'Thao tác không hợp lệ'; end if;
  if p_hanh_dong = 'doi_ten' and coalesce(trim(p_ten_moi), '') = '' then raise exception 'Nhập tên mới'; end if;
  if p_hanh_dong = 'chuyen_dv' and not exists (select 1 from public.ct_tdp_dv where id = p_dv_moi) then raise exception 'Chọn đơn vị chuyển đến'; end if;
  create temp table _m on commit drop as
    select d.dan_id, d.chi_tieu, x.to_dan_pho from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id
    where d.nguon = 'to' and d.don_vi_nhap = p_dv and coalesce(d.nguoi, '—') = coalesce(p_nguoi, '—') and d.ngay between p_tu and p_den;
  select count(*) into n from _m;
  if n = 0 then raise exception 'Không có lượt tích nào'; end if;
  insert into public.ct_tdp_sua_nhat_ky (ai, hanh_dong, du_lieu)
  values (auth.uid(), 'nguoi_' || p_hanh_dong, jsonb_build_object('dv', p_dv, 'nguoi', p_nguoi, 'tu', p_tu, 'den', p_den, 'ten_moi', p_ten_moi, 'dv_moi', p_dv_moi,
    'luot', (select jsonb_agg(to_jsonb(d)) from public.ct_tdp_dan_dau d join _m using (dan_id, chi_tieu))));
  if p_hanh_dong = 'doi_ten' then
    update public.ct_tdp_dan_dau d set nguoi = left(trim(p_ten_moi), 80) from _m where d.dan_id = _m.dan_id and d.chi_tieu = _m.chi_tieu;
  elsif p_hanh_dong = 'chuyen_dv' then
    update public.ct_tdp_dan_dau d set don_vi_nhap = p_dv_moi from _m where d.dan_id = _m.dan_id and d.chi_tieu = _m.chi_tieu;
  else
    delete from public.ct_tdp_dan_dau d using _m where d.dan_id = _m.dan_id and d.chi_tieu = _m.chi_tieu;
    for r in select distinct to_dan_pho, chi_tieu from _m loop perform public.ct_tdp_dan_ghi_so(r.to_dan_pho, r.chi_tieu); end loop;
  end if;
  return jsonb_build_object('so', n);
end $$;
revoke all on function public.ct_tdp_nguoi_sua(bigint, text, date, date, text, text, bigint) from public;
grant execute on function public.ct_tdp_nguoi_sua(bigint, text, date, date, text, text, bigint) to authenticated;
notify pgrst, 'reload schema';
select public.ct_tdp_co_quyen_sua() kiem_tra;
