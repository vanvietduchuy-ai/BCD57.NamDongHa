// Trang theo dõi nhanh chỉ tiêu Đề án 06 — mở bằng liên kết riêng /xem/<khoa>, không cần đăng nhập.
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Clock3 } from 'lucide-react';
import { loiDe, supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { ngayGio } from '../lib/dinhDang';
import { tenNganCt } from '../components/ChiTieuDA06';
import { cx, DangTai } from '../components/ui';
import TongHopDA06, { type THGhi, type THGiao, type THVd } from '../components/TongHopDA06';
import ChiTietChiTieuDA06 from '../components/ChiTietChiTieuDA06';

type Ct = { ma: string; ten: string; nguong: number; nguong_toi_thieu?: number | null; chu_tri: string | null };
type To = { ma: string; ten: string; so_ho: number; thu_tu: number; vi_do?: number | null; kinh_do?: number | null };
type Tinh = { chi_tieu: string; ngay: string; mau_so: number | null; da_lam: number | null; vd_tang_ngay?: number | null; cap_nhat?: string | null };
type GoiDuLieu = { chi_tieu: Ct[]; to_dan_pho: To[]; tinh: Tinh[]; van_dong?: THVd[]; ghi_chu?: THGhi[]; giao?: THGiao[] };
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
  // Thẻ theo từng chỉ tiêu: chỉ tiêu có số liệu từ file kết quả (số hệ thống hoặc vận động của tổ)
  const coThe = useMemo(() => data?.chi_tieu ?? [], [data]);
  useEffect(() => { if (!maCt && data) setMaCt(TONG_HOP); }, [maCt, data]);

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
  // Thời điểm cập nhật gần nhất
  const capNhatCuoi = data.tinh.reduce<string | null>((m, x) => (x.cap_nhat && (!m || x.cap_nhat > m) ? x.cap_nhat : m), null);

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
        {/* Chọn chỉ tiêu: thanh thẻ gạch chân */}
        <nav className="-mx-4 flex gap-1 overflow-x-auto border-b border-vien px-4 sm:mx-0 sm:px-0">
          {[{ ma: TONG_HOP, ten: 'Tổng hợp' }, ...coThe.map((c) => ({ ma: c.ma, ten: tenNganCt(c.ma, c.ten) }))].map((t) => (
            <button key={t.ma} onClick={() => setMaCt(t.ma)}
              className={cx('-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition', t.ma === maCt ? 'border-do font-semibold text-den' : 'border-transparent text-mo hover:text-den')}>
              {t.ten}
            </button>
          ))}
        </nav>

        {maCt === TONG_HOP ? (
          <TongHopDA06 du={{ dsCt: data.chi_tieu, dsTo: data.to_dan_pho, tinh: data.tinh, vanDong: data.van_dong ?? [], ghiChu: data.ghi_chu ?? [] }} />
        ) : !ct ? null : <>
          <ChiTietChiTieuDA06 key={ct.ma} du={{ dsCt: [ct], dsTo: data.to_dan_pho, tinh: data.tinh.filter((x) => x.chi_tieu === ct.ma), vanDong: (data.van_dong ?? []).filter((x) => x.chi_tieu === ct.ma), ghiChu: data.ghi_chu ?? [], giao: (data.giao ?? []).filter((x) => x.chi_tieu === ct.ma) }} />
        </>}

        <footer className="flex items-center justify-center gap-1.5 pt-2 text-center text-xs text-mo">
          <Clock3 className="h-3.5 w-3.5" /> Trang chỉ xem · số liệu do cơ quan chủ trì cập nhật trên hệ thống điều hành BCĐ 57
        </footer>
      </main>
    </div>
  );
}
