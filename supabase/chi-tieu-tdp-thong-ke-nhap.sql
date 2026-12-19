-- (19/12/2026) Thống kê theo đơn vị nhập: số lượt tích của từng đơn vị (theo ngày, chỉ tiêu, cho đơn vị mình / đơn vị khác),
-- công dân bổ sung ngoài danh sách, người nhập. Người đăng nhập: có tên người nhập; trang công khai (khoá da06): không có tên.
create or replace function public.ct_tdp_thong_ke_nhap(p_khoa text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare dang_nhap boolean := exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong);
begin
  if not dang_nhap and not exists (select 1 from public.ct_tdp_cong_khai where id = 1 and bat and khoa = p_khoa) then
    raise exception 'Liên kết không hợp lệ';
  end if;
  return jsonb_build_object(
    'hom_nay', (now() at time zone 'Asia/Ho_Chi_Minh')::date,
    'don_vi', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'ten', d.ten, 'nhom', d.nhom,
        'phai', (select count(*) from public.ct_tdp_dan x where x.don_vi_id = d.id and x.hoat_dong and x.nguon_ds = 'file')) order by d.nhom, d.thu_tu, d.ten)
      from public.ct_tdp_dv d where d.hoat_dong), '[]'::jsonb),
    'chi_tieu', coalesce((select jsonb_agg(jsonb_build_object('ma', c.ma, 'ten', c.ten) order by c.thu_tu) from public.ct_tdp_chi_tieu c where c.hoat_dong), '[]'::jsonb),
    'luot', coalesce((select jsonb_agg(jsonb_build_array(s.dv, s.ct, s.ngay, s.n, s.minh)) from (
        select d.don_vi_nhap dv, d.chi_tieu ct, d.ngay, count(*) n, count(*) filter (where x.don_vi_id = d.don_vi_nhap) minh
        from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id
        where d.nguon = 'to' and d.don_vi_nhap is not null group by 1, 2, 3) s), '[]'::jsonb),
    'bo_sung', coalesce((select jsonb_agg(jsonb_build_array(s.dv, s.ngay, s.n)) from (
        select don_vi_id dv, (them_luc at time zone 'Asia/Ho_Chi_Minh')::date ngay, count(*) n from public.ct_tdp_dan
        where nguon_ds = 'bo_sung' and hoat_dong group by 1, 2) s), '[]'::jsonb),
    'nguoi', coalesce((select jsonb_agg(jsonb_build_array(s.dv, case when dang_nhap then s.nguoi end, s.ngay, s.n, s.cuoi)) from (
        select d.don_vi_nhap dv, d.nguoi, d.ngay, count(*) n, max(d.luc) cuoi from public.ct_tdp_dan_dau d
        where d.nguon = 'to' and d.don_vi_nhap is not null group by 1, 2, 3) s), '[]'::jsonb)
  );
end $$;
revoke all on function public.ct_tdp_thong_ke_nhap(text) from public;
grant execute on function public.ct_tdp_thong_ke_nhap(text) to anon, authenticated;
notify pgrst, 'reload schema';
select jsonb_array_length(public.ct_tdp_thong_ke_nhap('da06')->'luot') so_dong;

-- (19/12) thêm khoá 'da' (số công dân đơn vị phụ trách đã thực hiện, lũy kế) — replace trên định nghĩa hàm
