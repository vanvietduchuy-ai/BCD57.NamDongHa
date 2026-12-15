-- Theo dõi chỉ tiêu Đề án 06 theo 16 tổ dân phố (trang "Chỉ tiêu Đề án 06").
-- Chạy MỘT LẦN trong Supabase > SQL Editor (chạy lại nhiều lần cũng không sao).
-- Quy tắc:
--   • Mọi tài khoản đang hoạt động được xem.
--   • Quản trị hệ thống / Cơ quan Thường trực: thêm, sửa chỉ tiêu, giao cơ quan chủ trì, sửa danh sách tổ dân phố, nhập số liệu.
--   • Tài khoản đơn vị: chỉ nhập số liệu chỉ tiêu mà đơn vị mình được giao chủ trì (Phòng VH-XH hoặc Công an phường).
--   • Lãnh đạo BCĐ: chỉ xem.
--   • Mọi ghi chép đi qua các hàm luu_ct_* (không ghi thẳng vào bảng).

create table if not exists public.ct_tdp_to_dan_pho (
  ma        text primary key,
  ten       text not null,
  so_ho     int  not null default 0,
  can_bo    text,                                   -- cán bộ CSKV / người phụ trách
  thu_tu    int  not null default 0,
  hoat_dong boolean not null default true
);

create table if not exists public.ct_tdp_chi_tieu (
  ma           text primary key,
  ten          text not null,
  chu_tri_id   uuid references public.don_vi(id),   -- cơ quan chủ trì nhập số liệu
  nguong       numeric not null default 1,           -- tỷ lệ đạt (1 = 100%)
  mau_so_ho    boolean not null default true,        -- mẫu số mặc định = số hộ của tổ
  thu_tu       int not null default 0,
  hoat_dong    boolean not null default true
);

create table if not exists public.ct_tdp_so_lieu (
  chi_tieu    text not null references public.ct_tdp_chi_tieu(ma) on delete cascade,
  ngay        date not null,                          -- ngày trích xuất
  to_dan_pho  text not null references public.ct_tdp_to_dan_pho(ma) on delete cascade,
  mau_so      int  not null default 0,
  da_lam      int  not null default 0,
  ghi_chu     text,
  boi         uuid,
  cap_nhat    timestamptz not null default now(),
  primary key (chi_tieu, ngay, to_dan_pho)
);

-- Số liệu đối chiếu của tỉnh (theo trang theo dõi của Công an tỉnh) cho từng ngày trích xuất
create table if not exists public.ct_tdp_tinh (
  chi_tieu    text not null references public.ct_tdp_chi_tieu(ma) on delete cascade,
  ngay        date not null,
  mau_so      int,                                     -- chỉ tiêu của phường theo tỉnh
  da_lam      int,                                     -- đã thực hiện theo tỉnh
  tb_tinh     numeric,                                 -- tỷ lệ trung bình toàn tỉnh (%)
  danh_gia    text,
  boi         uuid,
  cap_nhat    timestamptz not null default now(),
  primary key (chi_tieu, ngay)
);

alter table public.ct_tdp_to_dan_pho enable row level security;
alter table public.ct_tdp_chi_tieu   enable row level security;
alter table public.ct_tdp_so_lieu    enable row level security;
alter table public.ct_tdp_tinh       enable row level security;

do $$ declare t text; begin
  foreach t in array array['ct_tdp_to_dan_pho','ct_tdp_chi_tieu','ct_tdp_so_lieu','ct_tdp_tinh'] loop
    execute format('drop policy if exists %I on public.%I', t || '_doc', t);
    execute format('create policy %I on public.%I for select to authenticated using (exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong))', t || '_doc', t);
  end loop;
end $$;

-- 16 tổ dân phố (từ 30/06/2026) và số hộ
insert into public.ct_tdp_to_dan_pho (ma, ten, so_ho, thu_tu) values
  ('tdp01','Tổ dân phố 1',748,1),   ('tdp02','Tổ dân phố 2',1513,2), ('tdp03','Tổ dân phố 3',1076,3),
  ('tdp04','Tổ dân phố 4',707,4),   ('tdp05','Tổ dân phố 5',896,5),  ('tdp06','Tổ dân phố 6',756,6),
  ('tdp07','Tổ dân phố 7',1318,7),  ('tdp08','Tổ dân phố 8',819,8),  ('tdp09','Tổ dân phố 9',1140,9),
  ('tdp10','Tổ dân phố 10',1099,10),('tdp11','Tổ dân phố Điếu Ngao',1325,11),('tdp12','Tổ dân phố Đông Lễ',968,12),
  ('tdp13','Tổ dân phố Lập Thạch',586,13),('tdp14','Tổ dân phố Đông Lương',1043,14),
  ('tdp15','Tổ dân phố Tân Phước',843,15),('tdp16','Tổ dân phố Tân Vĩnh',617,16)
on conflict (ma) do nothing;

-- Chỉ tiêu ban đầu (theo trang theo dõi của tỉnh); cơ quan chủ trì giao trên web
insert into public.ct_tdp_chi_tieu (ma, ten, nguong, mau_so_ho, thu_tu) values
  ('SSK',  'Tích hợp Sổ sức khoẻ điện tử', 1, false, 1),
  ('ASXH', 'Tích hợp tài khoản thanh toán, tài khoản hưởng an sinh xã hội', 1, true, 2)
on conflict (ma) do nothing;

-- Quyền nhập số liệu của người đang đăng nhập với một chỉ tiêu
create or replace function public.ct_tdp_duoc_nhap(p_chi_tieu text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.nguoi_dung n
    left join public.ct_tdp_chi_tieu c on c.ma = p_chi_tieu
    where n.id = auth.uid() and n.hoat_dong
      and (n.vai_tro in ('admin','quan_tri') or (n.vai_tro = 'don_vi' and n.don_vi_id is not null and n.don_vi_id = c.chu_tri_id))
  );
$$;
grant execute on function public.ct_tdp_duoc_nhap(text) to authenticated;

-- Lưu số liệu một ngày trích xuất: p_dong = [{to_dan_pho, mau_so, da_lam, ghi_chu}], p_tinh = {mau_so, da_lam, tb_tinh, danh_gia} hoặc null
create or replace function public.luu_ct_tdp_so_lieu(p_chi_tieu text, p_ngay date, p_dong jsonb, p_tinh jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
declare o jsonb;
begin
  if not public.ct_tdp_duoc_nhap(p_chi_tieu) then
    raise exception 'Chỉ cơ quan chủ trì chỉ tiêu này (hoặc Cơ quan Thường trực) mới được nhập số liệu';
  end if;
  if p_ngay is null or p_ngay > (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1 then raise exception 'Ngày trích xuất không hợp lệ'; end if;
  for o in select * from jsonb_array_elements(coalesce(p_dong, '[]'::jsonb)) loop
    if o->>'da_lam' is null or o->>'da_lam' = '' then
      delete from public.ct_tdp_so_lieu where chi_tieu = p_chi_tieu and ngay = p_ngay and to_dan_pho = o->>'to_dan_pho';
    else
      insert into public.ct_tdp_so_lieu (chi_tieu, ngay, to_dan_pho, mau_so, da_lam, ghi_chu, boi, cap_nhat)
      values (p_chi_tieu, p_ngay, o->>'to_dan_pho', greatest(coalesce((o->>'mau_so')::int, 0), 0), greatest((o->>'da_lam')::int, 0), nullif(o->>'ghi_chu', ''), auth.uid(), now())
      on conflict (chi_tieu, ngay, to_dan_pho) do update
        set mau_so = excluded.mau_so, da_lam = excluded.da_lam, ghi_chu = excluded.ghi_chu, boi = excluded.boi, cap_nhat = now();
    end if;
  end loop;
  if p_tinh is not null then
    if coalesce(p_tinh->>'mau_so','') = '' and coalesce(p_tinh->>'da_lam','') = '' and coalesce(p_tinh->>'tb_tinh','') = '' then
      delete from public.ct_tdp_tinh where chi_tieu = p_chi_tieu and ngay = p_ngay;
    else
      insert into public.ct_tdp_tinh (chi_tieu, ngay, mau_so, da_lam, tb_tinh, danh_gia, boi, cap_nhat)
      values (p_chi_tieu, p_ngay, nullif(p_tinh->>'mau_so','')::int, nullif(p_tinh->>'da_lam','')::int, nullif(p_tinh->>'tb_tinh','')::numeric, nullif(p_tinh->>'danh_gia',''), auth.uid(), now())
      on conflict (chi_tieu, ngay) do update
        set mau_so = excluded.mau_so, da_lam = excluded.da_lam, tb_tinh = excluded.tb_tinh, danh_gia = excluded.danh_gia, boi = excluded.boi, cap_nhat = now();
    end if;
  end if;
end $$;

-- Xoá cả một ngày trích xuất (nhập nhầm ngày)
create or replace function public.xoa_ct_tdp_ngay(p_chi_tieu text, p_ngay date)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.ct_tdp_duoc_nhap(p_chi_tieu) then raise exception 'Không có quyền xoá số liệu chỉ tiêu này'; end if;
  delete from public.ct_tdp_so_lieu where chi_tieu = p_chi_tieu and ngay = p_ngay;
  delete from public.ct_tdp_tinh where chi_tieu = p_chi_tieu and ngay = p_ngay;
end $$;

-- Thêm / sửa chỉ tiêu, giao cơ quan chủ trì (Quản trị, Thường trực)
create or replace function public.luu_ct_tdp_chi_tieu(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.nguoi_dung where id = auth.uid() and hoat_dong and vai_tro in ('admin','quan_tri')) then
    raise exception 'Chỉ Cơ quan Thường trực được thiết lập chỉ tiêu';
  end if;
  if coalesce(p->>'ma','') = '' or coalesce(p->>'ten','') = '' then raise exception 'Thiếu mã hoặc tên chỉ tiêu'; end if;
  insert into public.ct_tdp_chi_tieu (ma, ten, chu_tri_id, nguong, mau_so_ho, thu_tu, hoat_dong)
  values (upper(p->>'ma'), p->>'ten', nullif(p->>'chu_tri_id','')::uuid, coalesce(nullif(p->>'nguong','')::numeric, 1),
          coalesce((p->>'mau_so_ho')::boolean, true), coalesce(nullif(p->>'thu_tu','')::int, 99), coalesce((p->>'hoat_dong')::boolean, true))
  on conflict (ma) do update set ten = excluded.ten, chu_tri_id = excluded.chu_tri_id, nguong = excluded.nguong,
    mau_so_ho = excluded.mau_so_ho, thu_tu = excluded.thu_tu, hoat_dong = excluded.hoat_dong;
end $$;

-- Sửa tổ dân phố (số hộ, người phụ trách) — Quản trị, Thường trực
create or replace function public.luu_ct_tdp_to(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.nguoi_dung where id = auth.uid() and hoat_dong and vai_tro in ('admin','quan_tri')) then
    raise exception 'Chỉ Cơ quan Thường trực được sửa danh sách tổ dân phố';
  end if;
  update public.ct_tdp_to_dan_pho set ten = coalesce(nullif(p->>'ten',''), ten), so_ho = coalesce(nullif(p->>'so_ho','')::int, so_ho),
    can_bo = nullif(p->>'can_bo','') where ma = p->>'ma';
end $$;

revoke all on function public.luu_ct_tdp_so_lieu(text, date, jsonb, jsonb) from public, anon;
revoke all on function public.xoa_ct_tdp_ngay(text, date) from public, anon;
revoke all on function public.luu_ct_tdp_chi_tieu(jsonb) from public, anon;
revoke all on function public.luu_ct_tdp_to(jsonb) from public, anon;
grant execute on function public.luu_ct_tdp_so_lieu(text, date, jsonb, jsonb) to authenticated;
grant execute on function public.xoa_ct_tdp_ngay(text, date) to authenticated;
grant execute on function public.luu_ct_tdp_chi_tieu(jsonb) to authenticated;
grant execute on function public.luu_ct_tdp_to(jsonb) to authenticated;

notify pgrst, 'reload schema';
