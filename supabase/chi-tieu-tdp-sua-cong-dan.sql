-- Sửa thông tin công dân (họ tên, năm sinh, địa chỉ) — chỉ Cơ quan Thường trực / cơ quan chủ trì; có nhật ký
create or replace function public.ct_tdp_dan_sua_ttin(p_dan bigint, p_ho_ten text, p_nam_sinh int, p_dia_chi text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare x record;
begin
  if not public.ct_tdp_co_quyen_sua() then raise exception 'Chỉ Cơ quan Thường trực được sửa thông tin công dân'; end if;
  select * into x from public.ct_tdp_dan where id = p_dan;
  if not found then raise exception 'Không tìm thấy công dân'; end if;
  if coalesce(trim(p_ho_ten), '') = '' then raise exception 'Nhập họ tên công dân'; end if;
  if p_nam_sinh is not null and (p_nam_sinh < 1900 or p_nam_sinh > extract(year from now())) then raise exception 'Năm sinh không hợp lệ'; end if;
  insert into public.ct_tdp_sua_nhat_ky (ai, hanh_dong, du_lieu)
  values (auth.uid(), 'sua_cong_dan', jsonb_build_object('truoc', jsonb_build_object('id', x.id, 'ho_ten', x.ho_ten, 'nam_sinh', x.nam_sinh, 'dia_chi', x.dia_chi),
          'sau', jsonb_build_object('ho_ten', trim(p_ho_ten), 'nam_sinh', p_nam_sinh, 'dia_chi', p_dia_chi)));
  update public.ct_tdp_dan set ho_ten = left(regexp_replace(trim(p_ho_ten), '\s+', ' ', 'g'), 120), nam_sinh = p_nam_sinh,
    dia_chi = nullif(trim(coalesce(p_dia_chi, '')), '') where id = p_dan;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ct_tdp_dan_sua_ttin(bigint, text, int, text) from public;
grant execute on function public.ct_tdp_dan_sua_ttin(bigint, text, int, text) to authenticated;
notify pgrst, 'reload schema';
select 'ok' kq;
