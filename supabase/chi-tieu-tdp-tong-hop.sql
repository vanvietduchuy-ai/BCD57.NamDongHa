-- Trang "Tổng hợp" chỉ tiêu Đề án 06: vị trí tổ dân phố trên bản đồ, kết quả vận động cộng dồn theo tổ,
-- ghi chú báo cáo của tổ, mức tối thiểu của chỉ tiêu. Chạy sau chi-tieu-tdp.sql và chi-tieu-tdp-cong-khai.sql.

alter table public.ct_tdp_to_dan_pho add column if not exists vi_do double precision;
alter table public.ct_tdp_to_dan_pho add column if not exists kinh_do double precision;
alter table public.ct_tdp_chi_tieu add column if not exists nguong_toi_thieu numeric;

-- Kết quả vận động cộng dồn theo tổ (số người tổ vận động tích hợp/cài đặt được trong đợt)
create table if not exists public.ct_tdp_van_dong (
  chi_tieu    text not null references public.ct_tdp_chi_tieu(ma) on delete cascade,
  ngay        date not null,
  to_dan_pho  text not null references public.ct_tdp_to_dan_pho(ma) on delete cascade,
  so_luong    int  not null default 0,
  boi         uuid,
  cap_nhat    timestamptz not null default now(),
  primary key (chi_tieu, ngay, to_dan_pho)
);
-- Ghi chú báo cáo của tổ theo ngày (vd "Chưa có báo cáo ngày 10-11/12")
create table if not exists public.ct_tdp_ghi_chu (
  ngay        date not null,
  to_dan_pho  text not null references public.ct_tdp_to_dan_pho(ma) on delete cascade,
  ghi_chu     text not null,
  primary key (ngay, to_dan_pho)
);
alter table public.ct_tdp_van_dong enable row level security;
alter table public.ct_tdp_ghi_chu enable row level security;
do $$ declare t text; begin
  foreach t in array array['ct_tdp_van_dong','ct_tdp_ghi_chu'] loop
    execute format('drop policy if exists %I on public.%I', t || '_doc', t);
    execute format('create policy %I on public.%I for select to authenticated using (exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong))', t || '_doc', t);
  end loop;
end $$;

-- Chỉ tiêu cài đặt QUANGTRI-S và mức giao theo kết quả ngày 11/12/2026
insert into public.ct_tdp_chi_tieu (ma, ten, nguong, mau_so_ho, thu_tu) values
  ('QTS', 'Cài đặt, đăng ký tài khoản QUANGTRI-S', 0.6, false, 4)
on conflict (ma) do nothing;
update public.ct_tdp_chi_tieu set nguong = 0.8 where ma = 'BHYT';
update public.ct_tdp_chi_tieu set nguong = 0.8, nguong_toi_thieu = 0.63 where ma = 'ASXH';

-- Lưu kết quả tổng hợp một ngày:
--   p_van_dong = [{chi_tieu, to_dan_pho, so_luong}], p_he_thong = [{chi_tieu, mau_so, da_lam}] (số toàn phường trên hệ thống),
--   p_ghi_chu = [{to_dan_pho, ghi_chu}]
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
    insert into public.ct_tdp_tinh (chi_tieu, ngay, mau_so, da_lam, boi, cap_nhat)
    values (o->>'chi_tieu', p_ngay, nullif(o->>'mau_so','')::int, nullif(o->>'da_lam','')::int, auth.uid(), now())
    on conflict (chi_tieu, ngay) do update set mau_so = excluded.mau_so, da_lam = excluded.da_lam, boi = excluded.boi, cap_nhat = now();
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
revoke all on function public.luu_ct_tdp_tong_hop(date, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.luu_ct_tdp_tong_hop(date, jsonb, jsonb, jsonb) to authenticated;

-- Sửa tổ dân phố: thêm vị trí trên bản đồ
create or replace function public.luu_ct_tdp_to(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.nguoi_dung where id = auth.uid() and hoat_dong and vai_tro in ('admin','quan_tri')) then
    raise exception 'Chỉ Cơ quan Thường trực được sửa danh sách tổ dân phố';
  end if;
  update public.ct_tdp_to_dan_pho set
    ten = coalesce(nullif(p->>'ten',''), ten),
    so_ho = coalesce(nullif(p->>'so_ho','')::int, so_ho),
    can_bo = case when p ? 'can_bo' then nullif(p->>'can_bo','') else can_bo end,
    vi_do = case when p ? 'vi_do' then nullif(p->>'vi_do','')::double precision else vi_do end,
    kinh_do = case when p ? 'kinh_do' then nullif(p->>'kinh_do','')::double precision else kinh_do end
  where ma = p->>'ma';
end $$;

-- Trang công khai: thêm vị trí, kết quả vận động, ghi chú, mức tối thiểu
create or replace function public.ct_tdp_xem_cong_khai(p_khoa text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.ct_tdp_cong_khai where id = 1 and bat and khoa = p_khoa) then
    raise exception 'Liên kết không hợp lệ hoặc đã bị thu hồi';
  end if;
  return jsonb_build_object(
    'chi_tieu', coalesce((select jsonb_agg(jsonb_build_object('ma', c.ma, 'ten', c.ten, 'nguong', c.nguong, 'nguong_toi_thieu', c.nguong_toi_thieu, 'chu_tri', d.ten) order by c.thu_tu)
                          from public.ct_tdp_chi_tieu c left join public.don_vi d on d.id = c.chu_tri_id where c.hoat_dong), '[]'::jsonb),
    'to_dan_pho', coalesce((select jsonb_agg(jsonb_build_object('ma', ma, 'ten', ten, 'so_ho', so_ho, 'thu_tu', thu_tu, 'vi_do', vi_do, 'kinh_do', kinh_do) order by thu_tu)
                          from public.ct_tdp_to_dan_pho where hoat_dong), '[]'::jsonb),
    'so_lieu', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', s.chi_tieu, 'ngay', s.ngay, 'to_dan_pho', s.to_dan_pho, 'mau_so', s.mau_so, 'da_lam', s.da_lam, 'cap_nhat', s.cap_nhat))
                          from public.ct_tdp_so_lieu s join public.ct_tdp_chi_tieu c on c.ma = s.chi_tieu and c.hoat_dong), '[]'::jsonb),
    'tinh', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', t.chi_tieu, 'ngay', t.ngay, 'mau_so', t.mau_so, 'da_lam', t.da_lam, 'tb_tinh', t.tb_tinh, 'danh_gia', t.danh_gia))
                          from public.ct_tdp_tinh t join public.ct_tdp_chi_tieu c on c.ma = t.chi_tieu and c.hoat_dong), '[]'::jsonb),
    'van_dong', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', v.chi_tieu, 'ngay', v.ngay, 'to_dan_pho', v.to_dan_pho, 'so_luong', v.so_luong))
                          from public.ct_tdp_van_dong v join public.ct_tdp_chi_tieu c on c.ma = v.chi_tieu and c.hoat_dong), '[]'::jsonb),
    'ghi_chu', coalesce((select jsonb_agg(jsonb_build_object('ngay', g.ngay, 'to_dan_pho', g.to_dan_pho, 'ghi_chu', g.ghi_chu)) from public.ct_tdp_ghi_chu g), '[]'::jsonb)
  );
end $$;
revoke all on function public.ct_tdp_xem_cong_khai(text) from public;
grant execute on function public.ct_tdp_xem_cong_khai(text) to anon, authenticated;

notify pgrst, 'reload schema';
