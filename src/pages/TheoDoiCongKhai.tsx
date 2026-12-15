// Trang theo dõi nhanh chỉ tiêu Đề án 06 — mở bằng liên kết riêng /xem/<khoa>, không cần đăng nhập.
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Clock3 } from 'lucide-react';
import { loiDe, supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { ngayGio } from '../lib/dinhDang';
import { tenNganCt } from '../components/ChiTieuDA06';
import { cx, DangTai } from '../components/ui';
import TongHopDA06, { type THGhi, type THVd } from '../components/TongHopDA06';
import ChiTietChiTieuDA06 from '../components/ChiTietChiTieuDA06';

type Ct = { ma: string; ten: string; nguong: number; nguong_toi_thieu?: number | null; chu_tri: string | null };
type To = { ma: string; ten: string; so_ho: number; thu_tu: number; vi_do?: number | null; kinh_do?: number | null };
type So = { chi_tieu: string; ngay: string; to_dan_pho: string; mau_so: number; da_lam: number; cap_nhat: string };
type Tinh = { chi_tieu: string; ngay: string; mau_so: number | null; da_lam: number | null; tb_tinh: number | null; danh_gia: string | null };
type GoiDuLieu = { chi_tieu: Ct[]; to_dan_pho: To[]; so_lieu: So[]; tinh: Tinh[]; van_dong?: THVd[]; ghi_chu?: THGhi[] };
const TONG_HOP = '__tong_hop';

export default function TheoDoiCongKhai() {
  const { khoa = '' } = useParams();
  const { data, loi, dangTai } = useDuLieu(async () => {
    const { data: d, error } = await supabase.rpc('ct_tdp_xem_cong_khai', { p_khoa: khoa });
    if (error) throw error;
    return d as GoiDuLieu;
  }, [khoa]);
  const [maCt, setMaCt] = useState('');

  useEffect(() => { document.title = 'Theo dõi chỉ tiêu Đề án 06 – Phường Nam Đông Hà'; }, []);
  const coSo = useMemo(() => (data?.chi_tieu ?? []).filter((c) => data?.so_lieu.some((s) => s.chi_tieu === c.ma)), [data]);
  // Thẻ theo từng chỉ tiêu: mọi chỉ tiêu có số liệu (tỷ lệ theo tổ, số toàn phường hoặc kết quả vận động)
  const coThe = useMemo(() => (data?.chi_tieu ?? []).filter((c) => data?.so_lieu.some((s) => s.chi_tieu === c.ma) || data?.tinh.some((s) => s.chi_tieu === c.ma) || (data?.van_dong ?? []).some((s) => s.chi_tieu === c.ma)), [data]);
  // Mặc định mở chỉ tiêu có ngày trích xuất mới nhất, cùng ngày thì chỉ tiêu có nhiều kết quả hơn
  useEffect(() => {
    if (maCt || !data) return;
    if ((data.van_dong ?? []).length || data.tinh.length || coSo.length > 1) { setMaCt(TONG_HOP); return; }
    if (!coSo.length) return;
    const diem = (ma: string) => { const s = data.so_lieu.filter((x) => x.chi_tieu === ma); const d = s.reduce((m, x) => (x.ngay > m ? x.ngay : m), ''); return { d, l: s.filter((x) => x.ngay === d).reduce((t, x) => t + x.da_lam, 0) }; };
    setMaCt([...coSo].sort((a, b) => { const x = diem(a.ma), y = diem(b.ma); return y.d.localeCompare(x.d) || y.l - x.l; })[0].ma);
  }, [coSo, maCt, data]);

  if (dangTai && !data) return <div className="min-h-dvh bg-nen"><DangTai chu="Đang tải số liệu…" /></div>;
  if (loi) return (
    <div className="flex min-h-dvh items-center justify-center bg-nen p-6">
      <div className="max-w-md rounded-3xl border border-vien bg-white p-6 text-center">
        <img src="/logo.jpg" alt="" className="mx-auto mb-3 h-14 w-14 rounded-2xl" />
        <h1 className="m-0 text-lg font-bold">Không mở được trang theo dõi</h1>
        <p className="mt-2 text-sm text-mo">{loiDe(loi)}. Liên hệ Cơ quan Thường trực BCĐ 57 để được cấp liên kết mới.</p>
      </div>
    </div>
  );
  if (!data) return null;

  const ct = data.chi_tieu.find((c) => c.ma === maCt) ?? null;
  // Thời điểm cập nhật gần nhất trong mọi số liệu
  const capNhatCuoi = data.so_lieu.reduce<string | null>((m, x) => (x.cap_nhat && (!m || x.cap_nhat > m) ? x.cap_nhat : m), null);

  return (
    <div className="min-h-dvh bg-nen pb-10 text-den">
      {/* Thanh trên */}
      <header className="sticky top-0 z-20 border-b border-vien bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-4 py-2.5 sm:px-6">
          <img src="/logo.jpg" alt="" className="h-9 w-9 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[0.9375rem] font-extrabold text-do">BCĐ 57 · Phường Nam Đông Hà</div>
            <div className="truncate text-[11px] text-mo">Theo dõi nhanh chỉ tiêu Đề án 06 · chỉ xem</div>
          </div>
          {capNhatCuoi && <span className="hidden rounded-full bg-nen-2 px-3 py-1 text-xs text-mo sm:inline">Cập nhật {ngayGio(capNhatCuoi)}</span>}
        </div>
      </header>

      <main className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 pt-4 sm:px-6 sm:pt-5">
        {/* Chọn chỉ tiêu + ngày */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="-mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 pb-1">
            <button onClick={() => setMaCt(TONG_HOP)}
              className={cx('shrink-0 rounded-xl border px-3.5 py-2 text-sm font-semibold transition', maCt === TONG_HOP ? 'border-do bg-do text-white shadow-sm shadow-do/20' : 'border-vien-2 bg-white text-mo-2 hover:bg-nen-2')}>
              Tổng hợp
            </button>
            {coThe.map((c) => (
              <button key={c.ma} onClick={() => setMaCt(c.ma)}
                className={cx('shrink-0 rounded-xl border px-3.5 py-2 text-sm font-semibold transition', c.ma === maCt ? 'border-do bg-do text-white shadow-sm shadow-do/20' : 'border-vien-2 bg-white text-mo-2 hover:bg-nen-2')}>
                {tenNganCt(c.ma, c.ten)}
              </button>
            ))}
          </div>
        </div>

        {maCt === TONG_HOP ? (
          <TongHopDA06 du={{ dsCt: data.chi_tieu, dsTo: data.to_dan_pho, soLieu: data.so_lieu, tinh: data.tinh, vanDong: data.van_dong ?? [], ghiChu: data.ghi_chu ?? [] }} />
        ) : !ct ? null : <>
          <ChiTietChiTieuDA06 key={ct.ma} du={{ dsCt: [ct], dsTo: data.to_dan_pho, soLieu: data.so_lieu.filter((x) => x.chi_tieu === ct.ma), tinh: data.tinh.filter((x) => x.chi_tieu === ct.ma), vanDong: (data.van_dong ?? []).filter((x) => x.chi_tieu === ct.ma), ghiChu: data.ghi_chu ?? [] }} />
        </>}

        <footer className="flex items-center justify-center gap-1.5 pt-2 text-center text-xs text-mo">
          <Clock3 className="h-3.5 w-3.5" /> Trang chỉ xem · số liệu do cơ quan chủ trì cập nhật trên hệ thống điều hành BCĐ 57
        </footer>
      </main>
    </div>
  );
}
