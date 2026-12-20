create or replace function public.ct_tdp_nhap_chi_tiet(p_dv bigint, p_tu date, p_den date, p_khoa text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare dang_nhap boolean := exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong);
begin
  if not dang_nhap and not exists (select 1 from public.ct_tdp_cong_khai where id = 1 and bat and khoa = p_khoa) then
    raise exception 'Liên kết không hợp lệ';
  end if;
  return (with m as (
      select d.dan_id, d.chi_tieu, d.ngay, d.luc, d.nguoi, d.so_nha, d.don_vi_nhap, x.don_vi_id chu, x.ho_ten, x.nam_sinh, x.to_dan_pho, x.dia_chi, x.nguon_ds
      from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id
      where d.nguon = 'to' and d.ngay between p_tu and p_den and (d.don_vi_nhap = p_dv or x.don_vi_id = p_dv))
    select jsonb_build_object(
      'cho_khac', coalesce((select jsonb_agg(jsonb_build_array(chu, n)) from (select chu, count(*) n from m where don_vi_nhap = p_dv and chu is distinct from p_dv group by 1) s), '[]'::jsonb),
      'duoc_giup', coalesce((select jsonb_agg(jsonb_build_array(don_vi_nhap, n)) from (select don_vi_nhap, count(*) n from m where chu = p_dv and don_vi_nhap is distinct from p_dv group by 1) s), '[]'::jsonb),
      'ds', case when dang_nhap then coalesce((select jsonb_agg(jsonb_build_array(dan_id, ho_ten, nam_sinh, to_dan_pho, dia_chi, chi_tieu, nguoi, don_vi_nhap, chu, luc, so_nha, nguon_ds) order by luc desc)
                 from (select * from m order by luc desc limit 3000) z), '[]'::jsonb) end,
      'so', (select count(*) from m)));
end $$;
revoke all on function public.ct_tdp_nhap_chi_tiet(bigint, date, date, text) from public;
grant execute on function public.ct_tdp_nhap_chi_tiet(bigint, date, date, text) to anon, authenticated;
notify pgrst, 'reload schema';
select public.ct_tdp_nhap_chi_tiet((select id from ct_tdp_dv where ten='Hội CCB'), '2026-12-20', '2026-12-20', 'da06') v;
