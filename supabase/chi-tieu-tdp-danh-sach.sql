-- Chỉ tiêu ĐA06: danh sách người dân từng tổ; tổ tích chọn từng người theo từng chỉ tiêu (cột).
-- Số "đã thực hiện" của tổ = số gốc (nếu có) + số người được đánh dấu (hệ thống + tổ tích), ghi vào ct_tdp_van_dong.
-- Chỉ tiêu mới thêm về sau tự thành cột mới; số gốc lấy số cộng dồn hiện có của tổ tại thời điểm tích lần đầu.

alter table public.ct_tdp_chi_tieu add column if not exists hoi_so_nha boolean not null default false;
update public.ct_tdp_chi_tieu set hoi_so_nha = true where ma = 'DDSN';

create table if not exists public.ct_tdp_dan (
  id          bigint generated always as identity primary key,
  to_dan_pho  text not null references public.ct_tdp_to_dan_pho(ma) on delete cascade,
  stt         int,
  ho_ten      text not null,
  nam_sinh    int,
  dia_chi     text,
  so_nha      text,
  hoat_dong   boolean not null default true,
  tao         timestamptz not null default now()
);
create index if not exists ct_tdp_dan_to on public.ct_tdp_dan (to_dan_pho);
create unique index if not exists ct_tdp_dan_khoa on public.ct_tdp_dan (to_dan_pho, lower(ho_ten), coalesce(nam_sinh, 0), coalesce(lower(dia_chi), ''));

-- Đánh dấu đã thực hiện: nguon 'he_thong' (theo file dữ liệu) | 'to' (tổ tích chọn)
create table if not exists public.ct_tdp_dan_dau (
  dan_id      bigint not null references public.ct_tdp_dan(id) on delete cascade,
  chi_tieu    text not null references public.ct_tdp_chi_tieu(ma) on delete cascade,
  nguon       text not null check (nguon in ('he_thong', 'to')),
  ngay        date not null,
  nguoi       text,
  so_nha      text,
  khop        boolean,             -- null: chưa đối chiếu; true: file hệ thống xác nhận; false: file mới vẫn "chưa"
  luc         timestamptz not null default now(),
  primary key (dan_id, chi_tieu)
);
create index if not exists ct_tdp_dan_dau_ct on public.ct_tdp_dan_dau (chi_tieu, ngay);

-- Số gốc của tổ cho chỉ tiêu (số cộng dồn đã có trước khi dùng danh sách)
create table if not exists public.ct_tdp_dan_goc (
  to_dan_pho  text not null references public.ct_tdp_to_dan_pho(ma) on delete cascade,
  chi_tieu    text not null references public.ct_tdp_chi_tieu(ma) on delete cascade,
  so_goc      int not null default 0,
  luc         timestamptz not null default now(),
  primary key (to_dan_pho, chi_tieu)
);

alter table public.ct_tdp_dan enable row level security;
alter table public.ct_tdp_dan_dau enable row level security;
alter table public.ct_tdp_dan_goc enable row level security;
drop policy if exists ct_tdp_dan_doc on public.ct_tdp_dan;
create policy ct_tdp_dan_doc on public.ct_tdp_dan for select to authenticated using (exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong));
drop policy if exists ct_tdp_dan_dau_doc on public.ct_tdp_dan_dau;
create policy ct_tdp_dan_dau_doc on public.ct_tdp_dan_dau for select to authenticated using (exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong));
drop policy if exists ct_tdp_dan_goc_doc on public.ct_tdp_dan_goc;
create policy ct_tdp_dan_goc_doc on public.ct_tdp_dan_goc for select to authenticated using (exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong));

-- Tạo số gốc nếu chưa có: lấy số cộng dồn gần nhất của tổ (trước khi tích lần đầu)
create or replace function public.ct_tdp_dan_dam_bao_goc(p_to text, p_ct text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.ct_tdp_dan_goc (to_dan_pho, chi_tieu, so_goc)
  values (p_to, p_ct, coalesce((select v.so_luong from public.ct_tdp_van_dong v where v.to_dan_pho = p_to and v.chi_tieu = p_ct order by v.ngay desc limit 1), 0))
  on conflict do nothing;
end $$;
revoke all on function public.ct_tdp_dan_dam_bao_goc(text, text) from public;

-- Tính lại số cộng dồn của tổ/chỉ tiêu và ghi vào kết quả ngày hôm nay
create or replace function public.ct_tdp_dan_ghi_so(p_to text, p_ct text)
returns int language plpgsql security definer set search_path = public as $$
declare so int; homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  perform public.ct_tdp_dan_dam_bao_goc(p_to, p_ct);
  select coalesce((select so_goc from public.ct_tdp_dan_goc where to_dan_pho = p_to and chi_tieu = p_ct), 0)
       + (select count(*) from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id where x.to_dan_pho = p_to and x.hoat_dong and d.chi_tieu = p_ct)
    into so;
  insert into public.ct_tdp_van_dong (chi_tieu, ngay, to_dan_pho, so_luong, boi, cap_nhat)
  values (p_ct, homnay, p_to, so, null, now())
  on conflict (chi_tieu, ngay, to_dan_pho) do update set so_luong = excluded.so_luong, boi = null, cap_nhat = now();
  return so;
end $$;
revoke all on function public.ct_tdp_dan_ghi_so(text, text) from public;

-- Trang của tổ: danh sách người dân + đánh dấu (không trả số điện thoại)
create or replace function public.ct_tdp_to_ds(p_khoa text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t record;
begin
  select * into t from public.ct_tdp_to_dan_pho where khoa_nhap = p_khoa and hoat_dong;
  if not found then raise exception 'Liên kết không hợp lệ hoặc đã được đổi'; end if;
  return jsonb_build_object(
    'chi_tieu', coalesce((select jsonb_agg(jsonb_build_object('ma', c.ma, 'ten', c.ten, 'hoi_so_nha', c.hoi_so_nha) order by c.thu_tu) from public.ct_tdp_chi_tieu c where c.hoat_dong), '[]'::jsonb),
    'dan', coalesce((select jsonb_agg(jsonb_build_array(x.id, x.ho_ten, x.nam_sinh, x.dia_chi, x.so_nha) order by x.stt nulls last, x.id) from public.ct_tdp_dan x where x.to_dan_pho = t.ma and x.hoat_dong), '[]'::jsonb),
    'dau', coalesce((select jsonb_agg(jsonb_build_array(d.dan_id, d.chi_tieu, d.nguon, d.ngay, d.nguoi, d.so_nha, d.luc)) from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id where x.to_dan_pho = t.ma and x.hoat_dong), '[]'::jsonb),
    'goc', coalesce((select jsonb_object_agg(c.ma, coalesce(g.so_goc,
                (select v.so_luong from public.ct_tdp_van_dong v where v.to_dan_pho = t.ma and v.chi_tieu = c.ma order by v.ngay desc limit 1), 0))
              from public.ct_tdp_chi_tieu c left join public.ct_tdp_dan_goc g on g.to_dan_pho = t.ma and g.chi_tieu = c.ma where c.hoat_dong), '{}'::jsonb)
  );
end $$;
revoke all on function public.ct_tdp_to_ds(text) from public;
grant execute on function public.ct_tdp_to_ds(text) to anon, authenticated;

-- Tổ tích / bỏ tích một người cho một chỉ tiêu. Bỏ tích chỉ được với dấu tổ tích trong ngày.
create or replace function public.ct_tdp_to_tich(p_khoa text, p_nguoi text, p_dan bigint, p_ct text, p_bat boolean, p_so_nha text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t record; d record; c record; homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; so int;
begin
  select * into t from public.ct_tdp_to_dan_pho where khoa_nhap = p_khoa and hoat_dong;
  if not found then raise exception 'Liên kết không hợp lệ hoặc đã được đổi'; end if;
  if coalesce(trim(p_nguoi), '') = '' then raise exception 'Nhập họ tên người tích trước'; end if;
  select * into c from public.ct_tdp_chi_tieu where ma = p_ct and hoat_dong;
  if not found then raise exception 'Chỉ tiêu không hợp lệ'; end if;
  if not exists (select 1 from public.ct_tdp_dan where id = p_dan and to_dan_pho = t.ma and hoat_dong) then raise exception 'Người này không thuộc danh sách của tổ'; end if;
  perform public.ct_tdp_dan_dam_bao_goc(t.ma, p_ct);
  select * into d from public.ct_tdp_dan_dau where dan_id = p_dan and chi_tieu = p_ct;
  if p_bat then
    if found then raise exception 'Người này đã được đánh dấu'; end if;
    if c.hoi_so_nha and coalesce(trim(p_so_nha), '') = '' then raise exception 'Ghi rõ số nhà'; end if;
    insert into public.ct_tdp_dan_dau (dan_id, chi_tieu, nguon, ngay, nguoi, so_nha)
    values (p_dan, p_ct, 'to', homnay, left(trim(p_nguoi), 80), nullif(left(trim(coalesce(p_so_nha, '')), 40), ''));
  else
    if not found then return jsonb_build_object('so', public.ct_tdp_dan_ghi_so(t.ma, p_ct)); end if;
    if d.nguon <> 'to' or d.ngay <> homnay then raise exception 'Chỉ bỏ tích được trong ngày đã tích. Cần sửa, liên hệ Phòng Văn hoá – Xã hội'; end if;
    delete from public.ct_tdp_dan_dau where dan_id = p_dan and chi_tieu = p_ct;
  end if;
  so := public.ct_tdp_dan_ghi_so(t.ma, p_ct);
  return jsonb_build_object('so', so);
end $$;
revoke all on function public.ct_tdp_to_tich(text, text, bigint, text, boolean, text) from public;
grant execute on function public.ct_tdp_to_tich(text, text, bigint, text, boolean, text) to anon, authenticated;

-- Tổ chốt báo cáo trong ngày (ghi vào nhật ký tổ gửi để theo dõi đúng/trễ hạn)
create or replace function public.ct_tdp_to_chot(p_khoa text, p_nguoi text, p_ghi_chu text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t record; homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; sl jsonb;
begin
  select * into t from public.ct_tdp_to_dan_pho where khoa_nhap = p_khoa and hoat_dong;
  if not found then raise exception 'Liên kết không hợp lệ hoặc đã được đổi'; end if;
  if coalesce(trim(p_nguoi), '') = '' then raise exception 'Nhập họ tên người báo cáo'; end if;
  select coalesce(jsonb_object_agg(c.ma, public.ct_tdp_dan_ghi_so(t.ma, c.ma)), '{}'::jsonb) into sl from public.ct_tdp_chi_tieu c where c.hoat_dong;
  if coalesce(trim(p_ghi_chu), '') <> '' then
    insert into public.ct_tdp_ghi_chu (ngay, to_dan_pho, ghi_chu) values (homnay, t.ma, left(trim(p_ghi_chu), 500))
    on conflict (ngay, to_dan_pho) do update set ghi_chu = excluded.ghi_chu;
  end if;
  insert into public.ct_tdp_to_gui (to_dan_pho, ngay, nguoi, so_lieu, ghi_chu) values (t.ma, homnay, left(trim(p_nguoi), 80), sl, nullif(left(trim(coalesce(p_ghi_chu, '')), 500), ''));
end $$;
revoke all on function public.ct_tdp_to_chot(text, text, text) from public;
grant execute on function public.ct_tdp_to_chot(text, text, text) to anon, authenticated;

-- Nạp/đối chiếu danh sách một tổ từ file (Thường trực, cơ quan chủ trì).
-- p_cot: các chỉ tiêu có cột trạng thái trong file; p_ds: [{ho_ten, nam_sinh, dia_chi, so_nha, stt, da:[ma...]}]
create or replace function public.ct_tdp_dan_nap(p_to text, p_cot text[], p_ds jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o jsonb; did bigint; ct text; moi int := 0; cu int := 0; ht int := 0; khop int := 0; lech int := 0; ids bigint[] := '{}'; homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong and (n.vai_tro in ('admin','quan_tri')
      or exists (select 1 from public.ct_tdp_chi_tieu c where c.hoat_dong and c.chu_tri_id = n.don_vi_id))) then
    raise exception 'Chỉ Cơ quan Thường trực và cơ quan chủ trì nạp danh sách';
  end if;
  if not exists (select 1 from public.ct_tdp_to_dan_pho where ma = p_to) then raise exception 'Tổ dân phố không hợp lệ'; end if;
  -- Chỉ tiêu có cột trạng thái trong file: tính hoàn toàn theo danh sách (số gốc = 0)
  foreach ct in array coalesce(p_cot, '{}') loop
    insert into public.ct_tdp_dan_goc (to_dan_pho, chi_tieu, so_goc) values (p_to, ct, 0)
    on conflict (to_dan_pho, chi_tieu) do update set so_goc = 0, luc = now();
  end loop;
  for o in select * from jsonb_array_elements(coalesce(p_ds, '[]'::jsonb)) loop
    continue when coalesce(trim(o->>'ho_ten'), '') = '';
    select id into did from public.ct_tdp_dan where to_dan_pho = p_to and lower(ho_ten) = lower(trim(o->>'ho_ten'))
      and coalesce(nam_sinh, 0) = coalesce(nullif(o->>'nam_sinh', '')::int, 0) and coalesce(lower(dia_chi), '') = coalesce(lower(trim(o->>'dia_chi')), '');
    if did is null then
      insert into public.ct_tdp_dan (to_dan_pho, stt, ho_ten, nam_sinh, dia_chi, so_nha)
      values (p_to, nullif(o->>'stt', '')::int, trim(o->>'ho_ten'), nullif(o->>'nam_sinh', '')::int, nullif(trim(o->>'dia_chi'), ''), nullif(trim(o->>'so_nha'), ''))
      returning id into did;
      moi := moi + 1;
    else
      update public.ct_tdp_dan set hoat_dong = true, stt = coalesce(nullif(o->>'stt', '')::int, stt) where id = did;
      cu := cu + 1;
    end if;
    ids := ids || did;
    foreach ct in array coalesce(p_cot, '{}') loop
      if (o->'da') ? ct then
        insert into public.ct_tdp_dan_dau (dan_id, chi_tieu, nguon, ngay, khop) values (did, ct, 'he_thong', homnay, true)
        on conflict (dan_id, chi_tieu) do update set khop = true;
        ht := ht + 1;
      else
        update public.ct_tdp_dan_dau set khop = false where dan_id = did and chi_tieu = ct and nguon = 'to';
      end if;
    end loop;
  end loop;
  select count(*) filter (where d.khop), count(*) filter (where d.khop = false) into khop, lech
  from public.ct_tdp_dan_dau d where d.dan_id = any(ids) and d.nguon = 'to';
  -- Số phải thực hiện của chỉ tiêu có cột = số người trong danh sách; ghi lại số cộng dồn hôm nay
  foreach ct in array coalesce(p_cot, '{}') loop
    insert into public.ct_tdp_giao (chi_tieu, to_dan_pho, so_phai)
    values (ct, p_to, (select count(*) from public.ct_tdp_dan where to_dan_pho = p_to and hoat_dong))
    on conflict (chi_tieu, to_dan_pho) do update set so_phai = excluded.so_phai;
    perform public.ct_tdp_dan_ghi_so(p_to, ct);
  end loop;
  return jsonb_build_object('moi', moi, 'cu', cu, 'he_thong', ht, 'to_khop', khop, 'to_lech', lech,
    'tong', (select count(*) from public.ct_tdp_dan where to_dan_pho = p_to and hoat_dong));
end $$;
revoke all on function public.ct_tdp_dan_nap(text, text[], jsonb) from public;
grant execute on function public.ct_tdp_dan_nap(text, text[], jsonb) to authenticated;

-- Tổng hợp danh sách cho Phòng VH-XH
create or replace function public.ct_tdp_dan_tong_hop()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong) then raise exception 'Chưa đăng nhập'; end if;
  return jsonb_build_object(
    'so_nguoi', coalesce((select jsonb_object_agg(to_dan_pho, n) from (select to_dan_pho, count(*) n from public.ct_tdp_dan where hoat_dong group by 1) s), '{}'::jsonb),
    'goc', coalesce((select jsonb_agg(jsonb_build_object('to', to_dan_pho, 'ct', chi_tieu, 'so', so_goc)) from public.ct_tdp_dan_goc), '[]'::jsonb),
    'dau', coalesce((select jsonb_agg(jsonb_build_object('to', s.to_dan_pho, 'ct', s.chi_tieu, 'he_thong', s.ht, 'to_tich', s.tt, 'hom_nay', s.hn, 'lech', s.lech)) from (
        select x.to_dan_pho, d.chi_tieu, count(*) filter (where d.nguon = 'he_thong') ht, count(*) filter (where d.nguon = 'to') tt,
               count(*) filter (where d.nguon = 'to' and d.ngay = homnay) hn, count(*) filter (where d.nguon = 'to' and d.khop = false) lech
        from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id where x.hoat_dong group by 1, 2) s), '[]'::jsonb)
  );
end $$;
grant execute on function public.ct_tdp_dan_tong_hop() to authenticated;

notify pgrst, 'reload schema';
select 'ok' as ket_qua;

-- (15/12) ASXH giữ số tổ đã báo + người tổ tích (không tính theo cột trạng thái trong file); BHYT tính theo danh sách.
-- Đã chạy kèm: thêm cột ct_tdp_chi_tieu.tinh_theo_ds (ASXH = false), số gốc ASXH = số tổ báo gần nhất trước 15/12,
-- bỏ dấu "hệ thống" ASXH, bỏ số phải thực hiện BHYT/ASXH của Tân Phước (1.310 lấy từ dòng mẫu), và sửa ct_tdp_dan_nap
-- để không đặt lại số gốc / không đánh dấu theo file cho chỉ tiêu có tinh_theo_ds = false.
alter table public.ct_tdp_chi_tieu add column if not exists tinh_theo_ds boolean not null default true;
update public.ct_tdp_chi_tieu set tinh_theo_ds = false where ma = 'ASXH';
