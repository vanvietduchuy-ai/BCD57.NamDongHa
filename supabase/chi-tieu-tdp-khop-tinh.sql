-- Chỉ tiêu ĐA06: khớp tổng 16 tổ với số liệu của tỉnh (đúng).
-- Số phải thực hiện của tổ = mẫu số của tỉnh chia theo quy mô dân số tổ (số người trong danh sách; tổ chưa có danh sách ước theo số hộ).
-- Số đã thực hiện: phần chênh giữa số tỉnh và tổng các tổ được chia theo quy mô tổ, ghi vào cột "điều chỉnh theo tỉnh" (tách riêng, xem được),
-- không vượt số phải thực hiện của tổ. Từ nay người tổ tích thêm được cộng tiếp trên số này.

alter table public.ct_tdp_dan_goc add column if not exists dieu_chinh int not null default 0;
alter table public.ct_tdp_dan_goc add column if not exists dieu_chinh_luc timestamptz;
alter table public.ct_tdp_dan_goc add column if not exists dieu_chinh_theo text;

create or replace function public.ct_tdp_dan_ghi_so(p_to text, p_ct text)
returns int language plpgsql security definer set search_path = public as $$
declare so int; homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  perform public.ct_tdp_dan_dam_bao_goc(p_to, p_ct);
  select coalesce((select so_goc + dieu_chinh from public.ct_tdp_dan_goc where to_dan_pho = p_to and chi_tieu = p_ct), 0)
       + (select count(*) from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id where x.to_dan_pho = p_to and x.hoat_dong and d.chi_tieu = p_ct)
    into so;
  insert into public.ct_tdp_van_dong (chi_tieu, ngay, to_dan_pho, so_luong, boi, cap_nhat)
  values (p_ct, homnay, p_to, so, null, now())
  on conflict (chi_tieu, ngay, to_dan_pho) do update set so_luong = excluded.so_luong, boi = null, cap_nhat = now();
  return so;
end $$;
revoke all on function public.ct_tdp_dan_ghi_so(text, text) from public;

-- Trang của tổ: số gốc gồm cả phần điều chỉnh theo tỉnh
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
    'goc', coalesce((select jsonb_object_agg(c.ma, coalesce(g.so_goc + g.dieu_chinh,
                (select v.so_luong from public.ct_tdp_van_dong v where v.to_dan_pho = t.ma and v.chi_tieu = c.ma order by v.ngay desc limit 1), 0))
              from public.ct_tdp_chi_tieu c left join public.ct_tdp_dan_goc g on g.to_dan_pho = t.ma and g.chi_tieu = c.ma where c.hoat_dong), '{}'::jsonb),
    'phai', coalesce((select jsonb_object_agg(g.chi_tieu, g.so_phai) from public.ct_tdp_giao g where g.to_dan_pho = t.ma), '{}'::jsonb)
  );
end $$;

-- Khớp một chỉ tiêu với số tỉnh mới nhất (Thường trực / cơ quan chủ trì)
create or replace function public.ct_tdp_khop_tinh(p_ct text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare tinh record; tong_w numeric; tong_ds numeric; tong_ho numeric; chenh int; con int; lan int := 0; r record; da_tong int;
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong and (n.vai_tro in ('admin','quan_tri')
      or exists (select 1 from public.ct_tdp_chi_tieu c where c.ma = p_ct and c.chu_tri_id = n.don_vi_id))) and auth.uid() is not null then
    raise exception 'Chỉ Cơ quan Thường trực và cơ quan chủ trì khớp số liệu';
  end if;
  select * into tinh from public.ct_tdp_tinh where chi_tieu = p_ct and mau_so is not null and da_lam is not null order by ngay desc limit 1;
  if not found then raise exception 'Chưa có số liệu của tỉnh cho chỉ tiêu %', p_ct; end if;

  create temp table if not exists _k (to_dan_pho text primary key, w numeric, phai int, hien int, them int, tran boolean) on commit drop;
  truncate _k;
  select coalesce(sum(n), 0) into tong_ds from (select count(*) n from public.ct_tdp_dan where hoat_dong group by to_dan_pho) s;
  select coalesce(sum(t.so_ho), 0) into tong_ho from public.ct_tdp_to_dan_pho t where t.hoat_dong and exists (select 1 from public.ct_tdp_dan x where x.to_dan_pho = t.ma and x.hoat_dong);
  insert into _k (to_dan_pho, w)
  select t.ma, coalesce(nullif((select count(*) from public.ct_tdp_dan x where x.to_dan_pho = t.ma and x.hoat_dong), 0)::numeric,
                        t.so_ho * case when tong_ho > 0 then tong_ds / tong_ho else 1 end)
  from public.ct_tdp_to_dan_pho t where t.hoat_dong;
  select sum(w) into tong_w from _k;

  -- Số phải thực hiện: chia mẫu số tỉnh theo quy mô (phần dư lớn nhất)
  update _k set phai = floor(tinh.mau_so * w / tong_w);
  con := tinh.mau_so - (select sum(phai) from _k);
  update _k set phai = phai + 1 where to_dan_pho in (select to_dan_pho from _k order by (tinh.mau_so * w / tong_w) - floor(tinh.mau_so * w / tong_w) desc limit greatest(con, 0));
  insert into public.ct_tdp_giao (chi_tieu, to_dan_pho, so_phai) select p_ct, to_dan_pho, phai from _k
  on conflict (chi_tieu, to_dan_pho) do update set so_phai = excluded.so_phai, cap_nhat = now();

  -- Số hiện có của tổ (không gồm điều chỉnh cũ)
  for r in select to_dan_pho from _k loop perform public.ct_tdp_dan_dam_bao_goc(r.to_dan_pho, p_ct); end loop;
  update _k k set hien = g.so_goc + (select count(*) from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id where x.to_dan_pho = k.to_dan_pho and x.hoat_dong and d.chi_tieu = p_ct),
                  them = 0, tran = false
  from public.ct_tdp_dan_goc g where g.to_dan_pho = k.to_dan_pho and g.chi_tieu = p_ct;

  -- Chia phần chênh theo quy mô, không vượt số phải thực hiện, dư chia tiếp cho các tổ còn chỗ
  chenh := tinh.da_lam - (select sum(hien) from _k);
  loop
    lan := lan + 1;
    con := chenh - (select sum(them) from _k);
    exit when con = 0 or lan > 20 or not exists (select 1 from _k where not tran);
    select sum(w) into tong_w from _k where not tran;
    update _k set them = them + floor(con * w / tong_w) where not tran;
    con := chenh - (select sum(them) from _k);
    update _k set them = them + sign(con) where to_dan_pho in (select to_dan_pho from _k where not tran order by w desc limit abs(con));
    update _k set them = phai - hien, tran = true where hien + them > phai;
    update _k set them = -hien, tran = true where hien + them < 0;
  end loop;

  update public.ct_tdp_dan_goc g set dieu_chinh = k.them, dieu_chinh_luc = now(), dieu_chinh_theo = 'Số tỉnh ngày ' || to_char(tinh.ngay, 'DD/MM/YYYY') || ': ' || tinh.da_lam || '/' || tinh.mau_so
  from _k k where g.to_dan_pho = k.to_dan_pho and g.chi_tieu = p_ct;
  for r in select to_dan_pho from _k loop perform public.ct_tdp_dan_ghi_so(r.to_dan_pho, p_ct); end loop;
  select sum(v.so_luong) into da_tong from public.ct_tdp_van_dong v where v.chi_tieu = p_ct and v.ngay = (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  return jsonb_build_object('chi_tieu', p_ct, 'tinh_mau', tinh.mau_so, 'tinh_da', tinh.da_lam, 'ngay', tinh.ngay,
    'tong_phai', (select sum(phai) from _k), 'tong_da', da_tong, 'dieu_chinh', (select sum(them) from _k));
end $$;
revoke all on function public.ct_tdp_khop_tinh(text) from public;
grant execute on function public.ct_tdp_khop_tinh(text) to authenticated;

-- Tổng hợp VH-XH: số gốc gồm điều chỉnh
create or replace function public.ct_tdp_dan_tong_hop()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare homnay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if not exists (select 1 from public.nguoi_dung n where n.id = auth.uid() and n.hoat_dong) then raise exception 'Chưa đăng nhập'; end if;
  return jsonb_build_object(
    'so_nguoi', coalesce((select jsonb_object_agg(to_dan_pho, n) from (select to_dan_pho, count(*) n from public.ct_tdp_dan where hoat_dong group by 1) s), '{}'::jsonb),
    'goc', coalesce((select jsonb_agg(jsonb_build_object('to', to_dan_pho, 'ct', chi_tieu, 'so', so_goc, 'dc', dieu_chinh)) from public.ct_tdp_dan_goc), '[]'::jsonb),
    'phai', coalesce((select jsonb_agg(jsonb_build_object('to', to_dan_pho, 'ct', chi_tieu, 'so', so_phai)) from public.ct_tdp_giao), '[]'::jsonb),
    'dau', coalesce((select jsonb_agg(jsonb_build_object('to', s.to_dan_pho, 'ct', s.chi_tieu, 'he_thong', s.ht, 'to_tich', s.tt, 'hom_nay', s.hn, 'lech', s.lech)) from (
        select x.to_dan_pho, d.chi_tieu, count(*) filter (where d.nguon = 'he_thong') ht, count(*) filter (where d.nguon = 'to') tt,
               count(*) filter (where d.nguon = 'to' and d.ngay = homnay) hn, count(*) filter (where d.nguon = 'to' and d.khop = false) lech
        from public.ct_tdp_dan_dau d join public.ct_tdp_dan x on x.id = d.dan_id where x.hoat_dong group by 1, 2) s), '[]'::jsonb)
  );
end $$;
grant execute on function public.ct_tdp_dan_tong_hop() to authenticated;
notify pgrst, 'reload schema';

-- Chạy khớp cho các chỉ tiêu có số tỉnh
select public.ct_tdp_khop_tinh('BHYT') bhyt, public.ct_tdp_khop_tinh('ASXH') asxh, public.ct_tdp_khop_tinh('QTS') qts;

-- Nạp lại danh sách không ghi đè số phải thực hiện đã chia theo tỉnh (đã chạy bằng replace trên định nghĩa hàm)
-- trong ct_tdp_dan_nap: 'on conflict (chi_tieu, to_dan_pho) do update set so_phai = excluded.so_phai;' -> 'do nothing;'
