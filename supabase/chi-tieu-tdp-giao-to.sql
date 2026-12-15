-- Chỉ tiêu ĐA06: số phải thực hiện giao cho từng tổ dân phố (theo từng chỉ tiêu)
create table if not exists public.ct_tdp_giao (
  chi_tieu    text not null references public.ct_tdp_chi_tieu(ma) on delete cascade,
  to_dan_pho  text not null references public.ct_tdp_to_dan_pho(ma) on delete cascade,
  so_phai     int  not null check (so_phai >= 0),
  boi         uuid,
  cap_nhat    timestamptz not null default now(),
  primary key (chi_tieu, to_dan_pho)
);
alter table public.ct_tdp_giao enable row level security;
drop policy if exists ct_tdp_giao_doc on public.ct_tdp_giao;
create policy ct_tdp_giao_doc on public.ct_tdp_giao for select to authenticated
  using (exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong));

-- Lưu số giao: p_dong = [{to_dan_pho, so_phai}] ('' = xoá)
create or replace function public.luu_ct_tdp_giao(p_chi_tieu text, p_dong jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare o jsonb;
begin
  if not public.ct_tdp_duoc_nhap(p_chi_tieu) then raise exception 'Chỉ cơ quan chủ trì chỉ tiêu này (hoặc Cơ quan Thường trực) mới được giao số'; end if;
  for o in select * from jsonb_array_elements(coalesce(p_dong, '[]'::jsonb)) loop
    if coalesce(o->>'so_phai','') = '' then
      delete from public.ct_tdp_giao where chi_tieu = p_chi_tieu and to_dan_pho = o->>'to_dan_pho';
    else
      insert into public.ct_tdp_giao (chi_tieu, to_dan_pho, so_phai, boi, cap_nhat)
      values (p_chi_tieu, o->>'to_dan_pho', greatest((o->>'so_phai')::int, 0), auth.uid(), now())
      on conflict (chi_tieu, to_dan_pho) do update set so_phai = excluded.so_phai, boi = excluded.boi, cap_nhat = now();
    end if;
  end loop;
end $$;
revoke all on function public.luu_ct_tdp_giao(text, jsonb) from public;
grant execute on function public.luu_ct_tdp_giao(text, jsonb) to authenticated;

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
    'giao', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', g.chi_tieu, 'to_dan_pho', g.to_dan_pho, 'so_phai', g.so_phai))
                          from public.ct_tdp_giao g join public.ct_tdp_chi_tieu c on c.ma = g.chi_tieu and c.hoat_dong), '[]'::jsonb),
    'ghi_chu', coalesce((select jsonb_agg(jsonb_build_object('ngay', g.ngay, 'to_dan_pho', g.to_dan_pho, 'ghi_chu', g.ghi_chu)) from public.ct_tdp_ghi_chu g), '[]'::jsonb)
  );
end $$;
revoke all on function public.ct_tdp_xem_cong_khai(text) from public;
grant execute on function public.ct_tdp_xem_cong_khai(text) to anon, authenticated;
-- Thẻ chỉ tiêu mới: Định danh số nhà (mức giao mặc định 100%, sửa ở Thiết lập)
insert into public.ct_tdp_chi_tieu (ma, ten, nguong, mau_so_ho, thu_tu, hoat_dong)
values ('DDSN', 'Định danh số nhà', 1, false, 5, true) on conflict (ma) do update set hoat_dong = true;
notify pgrst, 'reload schema';
select ma, ten, nguong, thu_tu, hoat_dong, (select count(*) from public.ct_tdp_giao) as so_giao from public.ct_tdp_chi_tieu order by thu_tu;
