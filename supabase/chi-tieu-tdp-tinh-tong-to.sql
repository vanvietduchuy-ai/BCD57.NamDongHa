-- (19/12/2026) Số toàn phường tự cập nhật khi các đơn vị tích chọn: ghi một dòng ct_tdp_tinh cho ngày hôm nay
-- (nguon = 'tong_to') = tổng số cộng dồn gần nhất của 16 tổ; mẫu số lấy số tỉnh gần nhất. Không ghi đè số tỉnh nạp từ file.
alter table public.ct_tdp_tinh add column if not exists nguon text not null default 'file';

create or replace function public.ct_tdp_tinh_tong_to(p_ct text, p_ngay date)
returns void language plpgsql security definer set search_path = public as $$
declare m int; d int; t int;
begin
  select mau_so into m from public.ct_tdp_tinh where chi_tieu = p_ct and ngay <= p_ngay and mau_so is not null order by ngay desc limit 1;
  if m is null then return; end if;
  select sum(x.so_luong) into d from (select distinct on (to_dan_pho) so_luong from public.ct_tdp_van_dong
    where chi_tieu = p_ct and ngay <= p_ngay order by to_dan_pho, ngay desc) x;
  if d is null then return; end if;
  select da_lam into t from public.ct_tdp_tinh where chi_tieu = p_ct and ngay < p_ngay and da_lam is not null order by ngay desc limit 1;
  insert into public.ct_tdp_tinh (chi_tieu, ngay, mau_so, da_lam, vd_tang_ngay, nguon, cap_nhat)
  values (p_ct, p_ngay, m, d, case when t is not null then d - t end, 'tong_to', now())
  on conflict (chi_tieu, ngay) do update set mau_so = excluded.mau_so, da_lam = excluded.da_lam, vd_tang_ngay = excluded.vd_tang_ngay, cap_nhat = now()
  where public.ct_tdp_tinh.nguon = 'tong_to';
end $$;
revoke all on function public.ct_tdp_tinh_tong_to(text, date) from public;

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
  perform public.ct_tdp_tinh_tong_to(p_ct, homnay);
  return so;
end $$;
revoke all on function public.ct_tdp_dan_ghi_so(text, text) from public;

-- Bù các ngày đã có số tích chọn nhưng chưa có số toàn phường
do $x$ declare r record; begin
  for r in select distinct chi_tieu, ngay from public.ct_tdp_van_dong v
           where ngay > (select max(ngay) from public.ct_tdp_tinh t where t.chi_tieu = v.chi_tieu and t.nguon = 'file') order by ngay loop
    perform public.ct_tdp_tinh_tong_to(r.chi_tieu, r.ngay);
  end loop;
end $x$;
select chi_tieu, ngay::text, mau_so, da_lam, vd_tang_ngay, nguon from public.ct_tdp_tinh where ngay >= '2026-12-11' order by chi_tieu, ngay;
