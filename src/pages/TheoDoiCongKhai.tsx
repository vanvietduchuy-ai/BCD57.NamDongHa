// Trang theo dõi nhanh chỉ tiêu Đề án 06 — mở bằng liên kết riêng /xem/<khoa>, không cần đăng nhập.
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Clock3 } from 'lucide-react';
import { loiDe, supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { ngayGio } from '../lib/dinhDang';
import { tenNganCt } from '../components/ChiTieuDA06';
import { cx, DangTai } from '../components/ui';
import { ThongKeNhap } from '../components/ThongKeNhapDA06';
import TongHopDA06, { type THGhi, type THGiao, type THVd } from '../components/TongHopDA06';
import ChiTietChiTieuDA06 from '../components/ChiTietChiTieuDA06';
const BanDo3D = lazy(() => import('../components/BanDo3D'));

type Ct = { ma: string; ten: string; nguong: number; nguong_toi_thieu?: number | null; chu_tri: string | null };
type To = { ma: string; ten: string; so_ho: number; thu_tu: number; vi_do?: number | null; kinh_do?: number | null };
type Tinh = { chi_tieu: string; ngay: string; mau_so: number | null; da_lam: number | null; vd_tang_ngay?: number | null; cap_nhat?: string | null };
type GoiDuLieu = { chi_tieu: Ct[]; to_dan_pho: To[]; tinh: Tinh[]; van_dong?: THVd[]; ghi_chu?: THGhi[]; giao?: THGiao[] };
const TONG_HOP = '__tong_hop';
const BAN_DO = '__ban_do';
const DON_VI = '__don_vi';

export default function TheoDoiCongKhai({ khoaMacDinh }: { khoaMacDinh?: string } = {}) {
  const { khoa: kp } = useParams();
  const khoa = kp ?? khoaMacDinh ?? '';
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
  const capNhatTinh = data.tinh.reduce<string | null>((m, x) => (x.cap_nhat && (!m || x.cap_nhat > m) ? x.cap_nhat : m), null);
  const ngayVd = (data.van_dong ?? []).reduce<string | null>((m, x) => (!m || x.ngay > m ? x.ngay : m), null);
  const capNhatCuoi = ngayVd && (!capNhatTinh || ngayVd > capNhatTinh.slice(0, 10)) ? null : capNhatTinh;

  return (
    <div className="chu-ct min-h-dvh bg-nen pb-10 text-den">
      {/* Thanh trên */}
      <header className="sticky top-0 z-20 border-b border-vien bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-4 py-2.5 sm:px-6">
          <img src="/logo.jpg" alt="" className="h-9 w-9 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[0.9375rem] font-extrabold text-do">BCĐ 57 · Phường Nam Đông Hà</div>
            <div className="truncate text-[11px] text-mo">Theo dõi nhanh chỉ tiêu Đề án 06 · chỉ xem</div>
          </div>
          {(capNhatCuoi || ngayVd) && <span className="hidden rounded-full bg-nen-2 px-3 py-1 text-xs text-mo sm:inline">Cập nhật {capNhatCuoi ? ngayGio(capNhatCuoi) : `ngày ${ngayVd!.slice(8, 10)}/${ngayVd!.slice(5, 7)}`}</span>}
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
            <button onClick={() => setMaCt(BAN_DO)}
              className={cx('shrink-0 rounded-xl border px-3.5 py-2 text-sm font-semibold transition', maCt === BAN_DO ? 'border-do bg-do text-white shadow-sm shadow-do/20' : 'border-vien-2 bg-white text-mo-2 hover:bg-nen-2')}>
              Bản đồ 3D
            </button>
            <button onClick={() => setMaCt(DON_VI)}
              className={cx('shrink-0 rounded-xl border px-3.5 py-2 text-sm font-semibold transition', maCt === DON_VI ? 'border-do bg-do text-white shadow-sm shadow-do/20' : 'border-vien-2 bg-white text-mo-2 hover:bg-nen-2')}>
              Theo đơn vị nhập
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
          <TongHopDA06 du={{ dsCt: data.chi_tieu, dsTo: data.to_dan_pho, tinh: data.tinh, vanDong: data.van_dong ?? [], ghiChu: data.ghi_chu ?? [] }} />
        ) : maCt === DON_VI ? (
          <ThongKeNhap khoa={khoa} />
        ) : maCt === BAN_DO ? (
          <Suspense fallback={<DangTai chu="Đang tải bản đồ…" />}>
            <BanDo3D du={{ dsCt: data.chi_tieu, dsTo: data.to_dan_pho, tinh: data.tinh, vanDong: data.van_dong ?? [], ghiChu: data.ghi_chu ?? [], giao: data.giao ?? [] }} />
          </Suspense>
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
