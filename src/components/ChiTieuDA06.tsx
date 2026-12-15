// Thành phần hiển thị dùng chung cho chỉ tiêu Đề án 06 theo tổ dân phố:
// vòng tỷ lệ, ô tổ dân phố, và khối tóm tắt đặt ở trang chủ.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, TrendingUp } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { ngay as dinhNgay } from '../lib/dinhDang';
import { cx, The } from './ui';

export const soVN = (n: number) => n.toLocaleString('de-DE');
export const ptVN = (n: number, le = 1) => n.toFixed(le).replace('.', ',') + '%';
export const tenNganTo = (t: string) => t.replace(/^Tổ dân phố /, 'TDP ');
// Tên ngắn thống nhất của chỉ tiêu (dùng cho nút chọn, chú giải, tiêu đề cột); tên đầy đủ dùng ở tiêu đề thẻ
const TEN_NGAN: Record<string, string> = { ASXH: 'Tài khoản ASXH', BHYT: 'Thẻ BHYT vào VNeID', QTS: 'QUANGTRI-S', SSK: 'Sổ sức khoẻ điện tử', DDSN: 'Định danh số nhà' };
export const tenNganCt = (ma: string, ten: string) => TEN_NGAN[ma] ?? ten.replace(/^Tích hợp /, '').replace(/^Cài đặt, đăng ký /, '').replace(/^./, (x) => x.toUpperCase());

// Tách ghi chú của tổ: tình trạng báo cáo ("Chưa có báo cáo ngày 07-08-09/12" → thiếu 3 ngày) và nội dung còn lại
export function tachGhiChu(ghi: string | null | undefined) {
  if (!ghi) return { thieu: 0, ngayThieu: null as string | null, khac: null as string | null };
  const m = ghi.match(/chưa có báo cáo(?: ngày)?\s*([\d\-–,\s]+)\/(\d{1,2})/i);
  if (!m) return { thieu: /chưa có báo cáo/i.test(ghi) ? 1 : 0, ngayThieu: null, khac: /chưa có báo cáo/i.test(ghi) ? null : ghi.trim() };
  const ngay = m[1].split(/[-–,\s]+/).filter(Boolean);
  const khac = ghi.replace(m[0], '').replace(/^[\s;,.]+|[\s;,.]+$/g, '');
  return { thieu: ngay.length, ngayThieu: `${ngay.join(', ')}/${m[2]}`, khac: khac || null };
}

// Bề rộng thật của khung chứa biểu đồ (để chữ trong SVG giữ đúng cỡ trên điện thoại)
export function useBeRong<T extends HTMLElement>(macDinh = 760) {
  const [el, setEl] = useState<T | null>(null);
  const [w, setW] = useState(macDinh);
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => { const r = Math.round(e.contentRect.width); if (r > 0) setW(r); });
    ro.observe(el); return () => ro.disconnect();
  }, [el]);
  return [setEl, w] as const;
}

// Màu theo mức: đạt chỉ tiêu – trên trung bình – dưới trung bình
export function mucMau(tl: number, nguong: number, tb: number) {
  if (tl >= nguong) return { chu: 'text-[#15803D]', nen: 'bg-[#16A34A]', nhat: 'bg-[#DCFCE7]', vien: 'border-[#86EFAC]', hex: '#16A34A' };
  if (tl >= tb) return { chu: 'text-[#B45309]', nen: 'bg-[#D97706]', nhat: 'bg-[#FEF3C7]', vien: 'border-[#FCD34D]', hex: '#D97706' };
  return { chu: 'text-nguy', nen: 'bg-nguy', nhat: 'bg-nguy-nhat', vien: 'border-[#FCA5A5]', hex: '#B91C1C' };
}

// Màu theo kết quả hoàn thành so với mức giao: đạt – gần đạt (≥ tối thiểu hoặc ≥ 75% mức giao) – chưa đạt
export type MauKQ = { chinh: string; dam: string; nhat: string; nen: string; nhan: string };
export const MAU_KQ = {
  dat: { chinh: '#16A34A', dam: '#0F7A37', nhat: '#4ADE80', nen: '#DCFCE7', nhan: 'Đạt' },
  gan: { chinh: '#E08A12', dam: '#B45309', nhat: '#FBBF24', nen: '#FEF3C7', nhan: 'Gần đạt' },
  chua: { chinh: '#C8323A', dam: '#8E1B22', nhat: '#F87171', nen: '#FEE2E2', nhan: 'Chưa đạt' },
} satisfies Record<string, MauKQ>;
export function mauKetQua(tl: number, muc: number, toiThieu?: number | null): MauKQ {
  if (tl >= muc) return MAU_KQ.dat;
  if (tl >= (toiThieu ?? muc * 0.75)) return MAU_KQ.gan;
  return MAU_KQ.chua;
}

// Số đếm dần tới giá trị (hiệu ứng chạy số)
export function useDemSo(dich: number, ms = 1100) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(dich); return; }
    let raf = 0; const t0 = performance.now(), tu = 0;
    const buoc = (t: number) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); setV(tu + (dich - tu) * e); if (k < 1) raf = requestAnimationFrame(buoc); };
    raf = requestAnimationFrame(buoc); return () => cancelAnimationFrame(raf);
  }, [dich, ms]);
  return v;
}

// Hiện số chạy dần: kieu 'so' (1.234), 'dau' (+65), 'pt' (87,7%)
export function DemSo({ n, kieu = 'so', le = 1 }: { n: number; kieu?: 'so' | 'dau' | 'pt'; le?: number }) {
  const v = useDemSo(n);
  if (kieu === 'pt') return <>{ptVN(v, le)}</>;
  const r = Math.round(v);
  return <>{kieu === 'dau' ? (r > 0 ? '+' : r < 0 ? '−' : '') + soVN(Math.abs(r)) : soVN(r)}</>;
}

// Màn nền banner: đốm sáng trôi + dải sáng lướt
export function NenDong() {
  return <>
    <span className="hat-troi" style={{ width: 220, height: 220, right: -40, top: -70 }} />
    <span className="hat-troi" style={{ width: 120, height: 120, right: '28%', bottom: -40, animationDelay: '-3s', animationDuration: '11s' }} />
    <span className="hat-troi" style={{ width: 70, height: 70, left: '42%', top: 10, animationDelay: '-6s', animationDuration: '13s' }} />
    <span className="dai-luot" />
  </>;
}

// Kiểu tô kính bóng dùng chung cho thanh tiến độ: ánh sáng phía trên, chuyển màu mềm, quầng sáng
export const BONG_3D = 'linear-gradient(180deg, rgba(255,255,255,.55) 0%, rgba(255,255,255,.12) 50%, rgba(255,255,255,0) 51%, rgba(0,0,0,.08) 100%)';
export const thanh3D = (nhat: string, chinh: string, dam: string): React.CSSProperties => ({
  background: `${BONG_3D}, linear-gradient(90deg, ${nhat}, ${chinh} 70%, ${dam})`,
  boxShadow: `0 0 0 1px ${dam}22, 0 3px 10px -2px ${chinh}88`,
});
export const ranh3D: React.CSSProperties = { background: 'linear-gradient(180deg, #ECE6E3, #F7F3F1)', boxShadow: 'inset 0 1px 2px rgba(0,0,0,.12)' };

// Vòng tỷ lệ kính bóng: cung chuyển màu có quầng sáng, vệt kính, đầu cung phát sáng, mặt trong lồi; vẽ dần khi hiện
let soVong = 0;
export function VongTyLe({ tl, mau = '#8E1B22', mau2, mau3, nen = '#F1E7E4', co = 132, day = 14, bong = true, mat = true, children }: { tl: number; mau?: string; mau2?: string; mau3?: string; nen?: string; co?: number; day?: number; bong?: boolean; mat?: boolean; children?: React.ReactNode }) {
  const [id] = useState(() => `vong${++soVong}`);
  const c = co / 2, r = (co - day) / 2 - 3, cv = 2 * Math.PI * r;
  const phan = Math.max(0, Math.min(1, tl / 100));
  const dam = mau3 ?? mau;
  const goc = (phan * 360 - 90) * (Math.PI / 180);
  const net = { strokeDasharray: `${cv * phan} ${cv}`, style: { ['--chu-vi' as string]: `${cv * phan}` } as React.CSSProperties };
  return (
    <div className="relative shrink-0" style={{ width: co, height: co, filter: bong ? `drop-shadow(0 10px 18px ${mau}38)` : undefined }}>
      <svg width={co} height={co} viewBox={`0 0 ${co} ${co}`} className="overflow-visible">
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={mau2 ?? mau} /><stop offset="60%" stopColor={mau} /><stop offset="100%" stopColor={dam} /></linearGradient>
          <radialGradient id={`${id}m`} cx="50%" cy="35%" r="70%"><stop offset="0%" stopColor="#FFFFFF" /><stop offset="100%" stopColor="#F4EEEB" /></radialGradient>
          <radialGradient id={`${id}s`}><stop offset="0%" stopColor="#fff" /><stop offset="45%" stopColor={mau2 ?? mau} stopOpacity=".9" /><stop offset="100%" stopColor={mau} stopOpacity="0" /></radialGradient>
          <filter id={`${id}d`} x="-25%" y="-25%" width="150%" height="150%"><feDropShadow dx="0" dy="2.5" stdDeviation="2.5" floodColor={dam} floodOpacity=".45" /></filter>
        </defs>
        <circle cx={c} cy={c} r={r} fill="none" stroke={nen} strokeWidth={day} />
        <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(0,0,0,.06)" strokeWidth={day} strokeDasharray="1 5" />
        {mat && children != null && <circle cx={c} cy={c} r={r - day / 2 - 4} fill={`url(#${id}m)`} style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,.10))' }} />}
        <g filter={`url(#${id}d)`}>
          <circle cx={c} cy={c} r={r} fill="none" stroke={`url(#${id}g)`} strokeWidth={day} strokeLinecap="round" transform={`rotate(-90 ${c} ${c})`} className="ve-vong" {...net} />
        </g>
        <circle cx={c} cy={c} r={r + day * 0.22} fill="none" stroke="rgba(255,255,255,.6)" strokeWidth={Math.max(1.2, day * 0.14)} strokeLinecap="round" transform={`rotate(-90 ${c} ${c})`} className="ve-vong" {...net} />
        {phan > 0.02 && <g className="no-diem" style={{ animationDelay: '1s' }}><circle cx={c + r * Math.cos(goc)} cy={c + r * Math.sin(goc)} r={day * 0.95} fill={`url(#${id}s)`} className="dau-sang" /></g>}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

// ===== Khối tóm tắt ở trang chủ (một nguồn: số toàn phường trên hệ thống) =====
type CtNho = { ma: string; ten: string; nguong: number; hoat_dong: boolean; thu_tu: number };

async function taiTomTat() {
  const ct = await supabase.from('ct_tdp_chi_tieu').select('ma, ten, nguong, hoat_dong, thu_tu').eq('hoat_dong', true).order('thu_tu');
  if (ct.error) return null; // chưa khởi tạo – ẩn khối
  const dsCt = (ct.data ?? []) as CtNho[];
  if (!dsCt.length) return null;
  const ketQua = await Promise.all(dsCt.map(async (c) => {
    const ht = await supabase.from('ct_tdp_tinh').select('ngay, mau_so, da_lam').eq('chi_tieu', c.ma).not('mau_so', 'is', null).not('da_lam', 'is', null).order('ngay', { ascending: false }).limit(2);
    const r = ((ht.data ?? []) as { ngay: string; mau_so: number; da_lam: number }[]).filter((x) => x.mau_so);
    if (!r.length) return null;
    const v = (x: { mau_so: number; da_lam: number }) => ({ m: x.mau_so, l: x.da_lam, tl: (x.da_lam / x.mau_so) * 100 });
    return { ct: c, ngay: r[0].ngay, nay: v(r[0]), truoc: r[1] ? v(r[1]) : null };
  }));
  return ketQua.filter((x): x is NonNullable<typeof x> => !!x);
}

export function TomTatDA06() {
  const { data } = useDuLieu(taiTomTat, []);
  if (!data || !data.length) return null;
  return (
    <The className="flex min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-do/10 text-do"><TrendingUp className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-[1rem] font-bold">Chỉ tiêu Đề án 06 toàn phường</h2>
          <div className="text-[0.75rem] text-mo">Số liệu hệ thống, ngày cập nhật gần nhất của từng chỉ tiêu</div>
        </div>
        <Link to="/chi-tieu-de-an-06" className="inline-flex items-center gap-1 text-sm font-semibold text-do hover:underline">Xem chi tiết <ArrowRight className="h-4 w-4" /></Link>
      </div>
      <div className="xep-hang grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {data.map(({ ct, ngay, nay, truoc }) => {
          const dat = nay.tl >= ct.nguong * 100;
          const mk = mauKetQua(nay.tl, ct.nguong * 100);
          const tang = truoc ? nay.l - truoc.l : null;
          return (
            <Link key={ct.ma} to={`/chi-tieu-de-an-06?ct=${ct.ma}`} className="the-noi flex min-w-0 items-center gap-3 rounded-2xl border border-vien bg-gradient-to-br from-white to-nen-2 p-3.5 hover:border-do/40">
              <VongTyLe tl={nay.tl} mau={mk.chinh} mau2={mk.nhat} mau3={mk.dam} nen={mk.nen} co={84} day={10}>
                <span className="so text-[1rem] font-extrabold leading-none"><DemSo n={nay.tl} kieu="pt" /></span>
              </VongTyLe>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-start gap-2"><span className="min-w-0 flex-1 text-[0.875rem] font-bold leading-snug">{tenNganCt(ct.ma, ct.ten)}</span>
                  <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold" style={{ background: mk.nen, color: mk.dam }}>{dat ? 'Đạt' : mk.nhan}</span></div>
                <span className="so text-xs text-mo"><b className="text-den">{soVN(nay.l)}</b> / {soVN(nay.m)} · chỉ tiêu {ptVN(ct.nguong * 100, 0)}</span>
                <span className="text-[11px] text-mo">Ngày {dinhNgay(ngay)}{tang != null && <b className={cx('ml-1.5', tang > 0 ? 'text-[#15803D]' : tang < 0 ? 'text-nguy' : 'text-mo')}>{tang > 0 ? '▲' : tang < 0 ? '▼' : '—'} {soVN(Math.abs(tang))}</b>}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </The>
  );
}
