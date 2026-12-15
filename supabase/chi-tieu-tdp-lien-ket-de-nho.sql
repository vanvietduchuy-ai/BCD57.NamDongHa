-- Liên kết tổ dân phố dạng dễ nhớ: <tên-tổ-không-dấu>-<4 ký tự>, vd tdp1-wy5d, dieungao-6n9d (đã chạy 15/12/2026)
with s as (select ma, ten, case
  when ten ~ 'Tổ dân phố [0-9]+$' then 'tdp' || substring(ten from '[0-9]+$')
  else lower(translate(replace(substring(ten from 'Tổ dân phố (.*)$'), ' ', ''), 'Đđáàảãạâấầẩẫậăắằẳẵặéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵ', 'Ddaaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyy')) end slug from public.ct_tdp_to_dan_pho)
update public.ct_tdp_to_dan_pho t set khoa_nhap = s.slug || '-' || (select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + floor(random()*31)::int, 1), '') from generate_series(1,4) g where s.ma is not null)
from s where s.ma = t.ma;
-- Nút "Đổi" (ct_tdp_to_lien_ket 'doi') giữ phần tên tổ, chỉ đổi 4 ký tự cuối (sửa bằng replace trên định nghĩa hàm).
