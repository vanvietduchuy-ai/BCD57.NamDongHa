-- Chỉ tiêu ĐA06: nhập trực tiếp, nhật ký nhập liệu, hạn nhập hằng ngày, nhắc cơ quan chủ trì chưa nhập.

-- Nhật ký mỗi lần lưu số liệu (mỗi chỉ tiêu một dòng)
create table if not exists public.ct_tdp_nhat_ky (
  id        bigint generated always as identity primary key,
  chi_tieu  text not null references public.ct_tdp_chi_tieu(ma) on delete cascade,
  ngay      date not null,
  cach      text not null default 'file' check (cach in ('file', 'truc_tiep')),
  so_to     int  not null default 0,
  co_he_thong boolean not null default false,
  boi       uuid,
  luc       timestamptz not null default now()
);
create index if not exists ct_tdp_nhat_ky_ngay on public.ct_tdp_nhat_ky (ngay, chi_tieu);
alter table public.ct_tdp_nhat_ky enable row level security;
drop policy if exists ct_tdp_nhat_ky_doc on public.ct_tdp_nhat_ky;
create policy ct_tdp_nhat_ky_doc on public.ct_tdp_nhat_ky for select to authenticated
  using (exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong));

-- Cài đặt chung (hạn nhập hằng ngày)
create table if not exists public.ct_tdp_cai_dat (khoa text primary key, gia_tri text not null);
insert into public.ct_tdp_cai_dat (khoa, gia_tri) values ('han_nhap', '16:30') on conflict (khoa) do nothing;
alter table public.ct_tdp_cai_dat enable row level security;
drop policy if exists ct_tdp_cai_dat_doc on public.ct_tdp_cai_dat;
create policy ct_tdp_cai_dat_doc on public.ct_tdp_cai_dat for select to authenticated using (true);

create or replace function public.ct_tdp_dat_han(p_gio text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong and n.vai_tro in ('admin','quan_tri')) then
    raise exception 'Chỉ Cơ quan Thường trực được đổi hạn nhập';
  end if;
  if p_gio !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Giờ không hợp lệ (dạng 16:30)'; end if;
  insert into public.ct_tdp_cai_dat (khoa, gia_tri) values ('han_nhap', p_gio) on conflict (khoa) do update set gia_tri = excluded.gia_tri;
end $$;
grant execute on function public.ct_tdp_dat_han(text) to authenticated;

-- Lưu số liệu (file kết quả hoặc nhập trực tiếp) + ghi nhật ký
drop function if exists public.luu_ct_tdp_tong_hop(date, jsonb, jsonb, jsonb);
create or replace function public.luu_ct_tdp_tong_hop(p_ngay date, p_van_dong jsonb, p_he_thong jsonb, p_ghi_chu jsonb, p_cach text default 'file')
returns void language plpgsql security definer set search_path = public as $$
declare o jsonb; ct text;
begin
  if p_ngay is null then raise exception 'Thiếu ngày'; end if;
  if p_ngay > (now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'Không nhập số liệu cho ngày trong tương lai'; end if;
  for o in select * from jsonb_array_elements(coalesce(p_van_dong, '[]'::jsonb)) loop
    if not public.ct_tdp_duoc_nhap(o->>'chi_tieu') then raise exception 'Không có quyền nhập chỉ tiêu %', o->>'chi_tieu'; end if;
    if coalesce(o->>'so_luong', '') = '' then
      delete from public.ct_tdp_van_dong where chi_tieu = o->>'chi_tieu' and ngay = p_ngay and to_dan_pho = o->>'to_dan_pho';
    else
      insert into public.ct_tdp_van_dong (chi_tieu, ngay, to_dan_pho, so_luong, boi, cap_nhat)
      values (o->>'chi_tieu', p_ngay, o->>'to_dan_pho', greatest((o->>'so_luong')::int, 0), auth.uid(), now())
      on conflict (chi_tieu, ngay, to_dan_pho) do update set so_luong = excluded.so_luong, boi = excluded.boi, cap_nhat = now();
    end if;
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
    for o in select * from jsonb_array_elements(p_ghi_chu) loop
      if coalesce(o->>'ghi_chu', '') = '' then
        delete from public.ct_tdp_ghi_chu where ngay = p_ngay and to_dan_pho = o->>'to_dan_pho';
      else
        insert into public.ct_tdp_ghi_chu (ngay, to_dan_pho, ghi_chu) values (p_ngay, o->>'to_dan_pho', o->>'ghi_chu')
        on conflict (ngay, to_dan_pho) do update set ghi_chu = excluded.ghi_chu;
      end if;
    end loop;
  end if;
  -- nhật ký: mỗi chỉ tiêu có trong lần lưu một dòng
  for ct in select distinct x->>'chi_tieu' from jsonb_array_elements(coalesce(p_van_dong, '[]'::jsonb) || coalesce(p_he_thong, '[]'::jsonb)) x loop
    insert into public.ct_tdp_nhat_ky (chi_tieu, ngay, cach, so_to, co_he_thong, boi)
    values (ct, p_ngay, case when p_cach = 'truc_tiep' then 'truc_tiep' else 'file' end,
      (select count(*) from jsonb_array_elements(coalesce(p_van_dong, '[]'::jsonb)) x where x->>'chi_tieu' = ct and coalesce(x->>'so_luong','') <> ''),
      exists (select 1 from jsonb_array_elements(coalesce(p_he_thong, '[]'::jsonb)) x where x->>'chi_tieu' = ct and coalesce(x->>'da_lam','') <> ''),
      auth.uid());
  end loop;
end $$;
grant execute on function public.luu_ct_tdp_tong_hop(date, jsonb, jsonb, jsonb, text) to authenticated;

-- Dữ liệu theo dõi nhập liệu trong khoảng ngày (kèm tên người nhập, đơn vị)
create or replace function public.ct_tdp_theo_doi_nhap(p_tu date, p_den date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong) then raise exception 'Chưa đăng nhập'; end if;
  return jsonb_build_object(
    'han', coalesce((select gia_tri from public.ct_tdp_cai_dat where khoa = 'han_nhap'), '16:30'),
    'nhat_ky', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', k.chi_tieu, 'ngay', k.ngay, 'cach', k.cach, 'so_to', k.so_to, 'co_he_thong', k.co_he_thong,
        'luc', k.luc, 'nguoi', n.ho_ten, 'don_vi', d.ten) order by k.luc desc)
      from public.ct_tdp_nhat_ky k left join public.nguoi_dung n on n.id = k.boi left join public.don_vi d on d.id = n.don_vi_id
      where k.ngay between p_tu and p_den), '[]'::jsonb)
  );
end $$;
grant execute on function public.ct_tdp_theo_doi_nhap(date, date) to authenticated;

-- Nhắc cơ quan chủ trì chưa nhập số liệu ngày p_ngay (thông báo trên chuông web)
create or replace function public.ct_tdp_nhac_nhap(p_ngay date)
returns int language plpgsql security definer set search_path = public as $$
declare r record; dem int := 0; tieu text;
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong and n.vai_tro in ('admin','quan_tri')) then
    raise exception 'Chỉ Cơ quan Thường trực được gửi nhắc';
  end if;
  for r in select c.chu_tri_id, string_agg(c.ten, '; ' order by c.thu_tu) as ds from public.ct_tdp_chi_tieu c
           where c.hoat_dong and c.chu_tri_id is not null
             and not exists (select 1 from public.ct_tdp_nhat_ky k where k.chi_tieu = c.ma and k.ngay = p_ngay)
           group by c.chu_tri_id loop
    tieu := 'Nhắc nhập số liệu Đề án 06 ngày ' || to_char(p_ngay, 'DD/MM/YYYY');
    if not exists (select 1 from public.thong_bao t where t.don_vi_id = r.chu_tri_id and t.tieu_de = tieu) then
      insert into public.thong_bao (don_vi_id, tieu_de, noi_dung, duong_dan)
      values (r.chu_tri_id, tieu, 'Đơn vị chưa nhập số liệu: ' || r.ds || '. Hạn nhập ' ||
        coalesce((select gia_tri from public.ct_tdp_cai_dat where khoa = 'han_nhap'), '16:30') || ' hằng ngày.', '/chi-tieu-de-an-06?tab=nhap');
      dem := dem + 1;
    end if;
  end loop;
  return dem;
end $$;
grant execute on function public.ct_tdp_nhac_nhap(date) to authenticated;

-- Ghi nhật ký cho các lần nhập file đã có trước đây (ngày 10, 11/12)
insert into public.ct_tdp_nhat_ky (chi_tieu, ngay, cach, so_to, co_he_thong, boi, luc)
select t.chi_tieu, t.ngay, 'file', (select count(*) from public.ct_tdp_van_dong v where v.chi_tieu = t.chi_tieu and v.ngay = t.ngay),
       t.da_lam is not null, t.boi, coalesce(t.cap_nhat, now())
from public.ct_tdp_tinh t
where not exists (select 1 from public.ct_tdp_nhat_ky k where k.chi_tieu = t.chi_tieu and k.ngay = t.ngay);

notify pgrst, 'reload schema';
select k.chi_tieu, k.ngay, k.cach, k.so_to, k.luc from public.ct_tdp_nhat_ky k order by k.ngay, k.chi_tieu;
