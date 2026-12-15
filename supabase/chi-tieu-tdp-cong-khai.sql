-- Liên kết theo dõi nhanh (không cần đăng nhập) cho trang Chỉ tiêu Đề án 06.
-- Chạy sau tệp chi-tieu-tdp.sql. Chạy lại nhiều lần không sao.
-- Người có liên kết chỉ xem được số đếm theo tổ dân phố (không có tên cán bộ, không có ghi chú).
-- Cơ quan Thường trực đổi liên kết (liên kết cũ hết hiệu lực) hoặc tắt hẳn trong thẻ Thiết lập.

create table if not exists public.ct_tdp_cong_khai (
  id        int primary key default 1 check (id = 1),
  khoa      text not null,
  bat       boolean not null default true,
  cap_nhat  timestamptz not null default now()
);
alter table public.ct_tdp_cong_khai enable row level security;  -- không có chính sách: chỉ truy cập qua hàm

insert into public.ct_tdp_cong_khai (id, khoa)
values (1, substr(md5(random()::text || clock_timestamp()::text), 1, 16) || substr(md5(random()::text), 1, 8))
on conflict (id) do nothing;

-- Dữ liệu cho trang công khai /xem/<khoa>
create or replace function public.ct_tdp_xem_cong_khai(p_khoa text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.ct_tdp_cong_khai where id = 1 and bat and khoa = p_khoa) then
    raise exception 'Liên kết không hợp lệ hoặc đã bị thu hồi';
  end if;
  return jsonb_build_object(
    'chi_tieu', coalesce((select jsonb_agg(jsonb_build_object('ma', c.ma, 'ten', c.ten, 'nguong', c.nguong, 'chu_tri', d.ten) order by c.thu_tu)
                          from public.ct_tdp_chi_tieu c left join public.don_vi d on d.id = c.chu_tri_id where c.hoat_dong), '[]'::jsonb),
    'to_dan_pho', coalesce((select jsonb_agg(jsonb_build_object('ma', ma, 'ten', ten, 'so_ho', so_ho, 'thu_tu', thu_tu) order by thu_tu)
                          from public.ct_tdp_to_dan_pho where hoat_dong), '[]'::jsonb),
    'so_lieu', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', s.chi_tieu, 'ngay', s.ngay, 'to_dan_pho', s.to_dan_pho, 'mau_so', s.mau_so, 'da_lam', s.da_lam, 'cap_nhat', s.cap_nhat))
                          from public.ct_tdp_so_lieu s join public.ct_tdp_chi_tieu c on c.ma = s.chi_tieu and c.hoat_dong), '[]'::jsonb),
    'tinh', coalesce((select jsonb_agg(jsonb_build_object('chi_tieu', t.chi_tieu, 'ngay', t.ngay, 'mau_so', t.mau_so, 'da_lam', t.da_lam, 'tb_tinh', t.tb_tinh, 'danh_gia', t.danh_gia))
                          from public.ct_tdp_tinh t join public.ct_tdp_chi_tieu c on c.ma = t.chi_tieu and c.hoat_dong), '[]'::jsonb)
  );
end $$;
revoke all on function public.ct_tdp_xem_cong_khai(text) from public;
grant execute on function public.ct_tdp_xem_cong_khai(text) to anon, authenticated;

-- Quản lý liên kết (Quản trị, Thường trực): p_hanh_dong = 'xem' | 'doi' | 'bat' | 'tat'
create or replace function public.ct_tdp_lien_ket(p_hanh_dong text default 'xem')
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.ct_tdp_cong_khai;
begin
  if not exists (select 1 from public.nguoi_dung where id = auth.uid() and hoat_dong and vai_tro in ('admin','quan_tri')) then
    raise exception 'Chỉ Cơ quan Thường trực quản lý liên kết theo dõi';
  end if;
  if p_hanh_dong = 'doi' then
    update public.ct_tdp_cong_khai set khoa = substr(md5(random()::text || clock_timestamp()::text), 1, 16) || substr(md5(random()::text), 1, 8), cap_nhat = now() where id = 1;
  elsif p_hanh_dong in ('bat','tat') then
    update public.ct_tdp_cong_khai set bat = (p_hanh_dong = 'bat'), cap_nhat = now() where id = 1;
  end if;
  select * into r from public.ct_tdp_cong_khai where id = 1;
  return jsonb_build_object('khoa', r.khoa, 'bat', r.bat, 'cap_nhat', r.cap_nhat);
end $$;
revoke all on function public.ct_tdp_lien_ket(text) from public, anon;
grant execute on function public.ct_tdp_lien_ket(text) to authenticated;

notify pgrst, 'reload schema';
select khoa, bat from public.ct_tdp_cong_khai;
