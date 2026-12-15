-- Chỉ tiêu ĐA06: thống nhất MỘT nguồn số liệu = file KẾT QUẢ hằng ngày
-- (số toàn phường trên hệ thống + kết quả vận động tổ báo cáo). Bỏ số liệu rà soát theo danh sách.
create or replace function public.ct_tdp_xem_cong_khai(p_khoa text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.ct_tdp_cong_khai where id = 1 and bat and khoa = p_khoa) then
    raise exception 'Liên kết không hợp lệ hoặc đã bị thu hồi';
  end if;
  return jsonb_build_object(
    'chi_tieu', coalesce((select jsonb_agg(jsonb_build_object('ma', c.ma, 'ten', c.ten, 'nguong', c.nguong, 'nguong_toi_thieu', c.nguong_toi_thieu, 'chu_tri', d.ten) order by c.thu_tu)
                          from public.ct_tdp_chi_tieu c left join public.don_vi d on d.id = c.chu_tri_id where c.hoat_dong), '[]'::jsonb),
    'to_dan_pho', coalesce((select jsonb_agg(jsonb_build_object('ma', ma, 'ten', ten, 'so_ho', so_ho, 'thu_tu', thu_tu) order by thu_tu)
                          from public.ct_tdp_to_dan_pho where hoat_dong), '[]'::jsonb),
    'tinh', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', t.chi_tieu, 'ngay', t.ngay, 'mau_so', t.mau_so, 'da_lam', t.da_lam, 'tb_tinh', t.tb_tinh, 'danh_gia', t.danh_gia, 'vd_tang_ngay', t.vd_tang_ngay, 'cap_nhat', t.cap_nhat))
                          from public.ct_tdp_tinh t join public.ct_tdp_chi_tieu c on c.ma = t.chi_tieu and c.hoat_dong), '[]'::jsonb),
    'van_dong', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', v.chi_tieu, 'ngay', v.ngay, 'to_dan_pho', v.to_dan_pho, 'so_luong', v.so_luong))
                          from public.ct_tdp_van_dong v join public.ct_tdp_chi_tieu c on c.ma = v.chi_tieu and c.hoat_dong), '[]'::jsonb),
    'ghi_chu', coalesce((select jsonb_agg(jsonb_build_object('ngay', g.ngay, 'to_dan_pho', g.to_dan_pho, 'ghi_chu', g.ghi_chu)) from public.ct_tdp_ghi_chu g), '[]'::jsonb)
  );
end $$;
revoke all on function public.ct_tdp_xem_cong_khai(text) from public;
grant execute on function public.ct_tdp_xem_cong_khai(text) to anon, authenticated;


-- Xoá số liệu rà soát theo danh sách (nguồn cũ, không dùng nữa)
delete from public.ct_tdp_so_lieu;
notify pgrst, 'reload schema';
select (select count(*) from public.ct_tdp_so_lieu) as con_ra_soat, (select count(*) from public.ct_tdp_tinh) as he_thong, (select count(*) from public.ct_tdp_van_dong) as van_dong;
