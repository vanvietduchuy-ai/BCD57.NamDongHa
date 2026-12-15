-- Sổ sức khoẻ điện tử và tích hợp BHYT là một chỉ tiêu: dùng BHYT, ẩn SSK
update public.ct_tdp_chi_tieu set hoat_dong = false where ma = 'SSK';
select ma, ten, hoat_dong, (select count(*) from public.ct_tdp_tinh where chi_tieu = 'SSK') as so_lieu_ssk, (select count(*) from public.ct_tdp_van_dong where chi_tieu = 'SSK') as van_dong_ssk from public.ct_tdp_chi_tieu order by thu_tu;
