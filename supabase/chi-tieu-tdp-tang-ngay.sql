-- Lưu "Số tăng trong ngày" (tổng các tổ báo cáo) của file Kết quả cộng dồn. Chạy sau chi-tieu-tdp-tong-hop.sql.
alter table public.ct_tdp_tinh add column if not exists vd_tang_ngay int;

create or replace function public.luu_ct_tdp_tong_hop(p_ngay date, p_van_dong jsonb, p_he_thong jsonb, p_ghi_chu jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare o jsonb;
begin
  if p_ngay is null then raise exception 'Thiếu ngày'; end if;
  for o in select * from jsonb_array_elements(coalesce(p_van_dong, '[]'::jsonb)) loop
    if not public.ct_tdp_duoc_nhap(o->>'chi_tieu') then raise exception 'Không có quyền nhập chỉ tiêu %', o->>'chi_tieu'; end if;
    insert into public.ct_tdp_van_dong (chi_tieu, ngay, to_dan_pho, so_luong, boi, cap_nhat)
    values (o->>'chi_tieu', p_ngay, o->>'to_dan_pho', greatest(coalesce((o->>'so_luong')::int, 0), 0), auth.uid(), now())
    on conflict (chi_tieu, ngay, to_dan_pho) do update set so_luong = excluded.so_luong, boi = excluded.boi, cap_nhat = now();
  end loop;
  for o in select * from jsonb_array_elements(coalesce(p_he_thong, '[]'::jsonb)) loop
    if not public.ct_tdp_duoc_nhap(o->>'chi_tieu') then raise exception 'Không có quyền nhập chỉ tiêu %', o->>'chi_tieu'; end if;
    insert into public.ct_tdp_tinh (chi_tieu, ngay, mau_so, da_lam, vd_tang_ngay, boi, cap_nhat)
    values (o->>'chi_tieu', p_ngay, nullif(o->>'mau_so','')::int, nullif(o->>'da_lam','')::int, nullif(o->>'vd_tang_ngay','')::int, auth.uid(), now())
    on conflict (chi_tieu, ngay) do update set
      mau_so = coalesce(excluded.mau_so, ct_tdp_tinh.mau_so), da_lam = coalesce(excluded.da_lam, ct_tdp_tinh.da_lam),
      vd_tang_ngay = coalesce(excluded.vd_tang_ngay, ct_tdp_tinh.vd_tang_ngay), boi = excluded.boi, cap_nhat = now();
  end loop;
  if jsonb_array_length(coalesce(p_ghi_chu, '[]'::jsonb)) > 0 then
    if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong and (n.vai_tro in ('admin','quan_tri')
        or exists (select 1 from public.ct_tdp_chi_tieu c where c.chu_tri_id = n.don_vi_id))) then
      raise exception 'Không có quyền ghi chú báo cáo tổ dân phố';
    end if;
    delete from public.ct_tdp_ghi_chu where ngay = p_ngay;
    insert into public.ct_tdp_ghi_chu (ngay, to_dan_pho, ghi_chu)
    select p_ngay, x->>'to_dan_pho', x->>'ghi_chu' from jsonb_array_elements(p_ghi_chu) x where coalesce(x->>'ghi_chu','') <> ''
    on conflict (ngay, to_dan_pho) do update set ghi_chu = excluded.ghi_chu;
  end if;
end $$;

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
    'so_lieu', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', s.chi_tieu, 'ngay', s.ngay, 'to_dan_pho', s.to_dan_pho, 'mau_so', s.mau_so, 'da_lam', s.da_lam, 'cap_nhat', s.cap_nhat))
                          from public.ct_tdp_so_lieu s join public.ct_tdp_chi_tieu c on c.ma = s.chi_tieu and c.hoat_dong), '[]'::jsonb),
    'tinh', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', t.chi_tieu, 'ngay', t.ngay, 'mau_so', t.mau_so, 'da_lam', t.da_lam, 'tb_tinh', t.tb_tinh, 'danh_gia', t.danh_gia, 'vd_tang_ngay', t.vd_tang_ngay))
                          from public.ct_tdp_tinh t join public.ct_tdp_chi_tieu c on c.ma = t.chi_tieu and c.hoat_dong), '[]'::jsonb),
    'van_dong', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', v.chi_tieu, 'ngay', v.ngay, 'to_dan_pho', v.to_dan_pho, 'so_luong', v.so_luong))
                          from public.ct_tdp_van_dong v join public.ct_tdp_chi_tieu c on c.ma = v.chi_tieu and c.hoat_dong), '[]'::jsonb),
    'ghi_chu', coalesce((select jsonb_agg(jsonb_build_object('ngay', g.ngay, 'to_dan_pho', g.to_dan_pho, 'ghi_chu', g.ghi_chu)) from public.ct_tdp_ghi_chu g), '[]'::jsonb)
  );
end $$;
revoke all on function public.ct_tdp_xem_cong_khai(text) from public;
grant execute on function public.ct_tdp_xem_cong_khai(text) to anon, authenticated;

-- Số tăng trong ngày theo file KET_QUA_11.12.2026
update public.ct_tdp_tinh set vd_tang_ngay = v.t from (values ('ASXH',115),('BHYT',123),('QTS',126)) v(ma,t)
 where ct_tdp_tinh.chi_tieu = v.ma and ct_tdp_tinh.ngay = '2026-12-11';
notify pgrst, 'reload schema';
select chi_tieu, ngay, mau_so, da_lam, vd_tang_ngay from public.ct_tdp_tinh order by chi_tieu, ngay;
