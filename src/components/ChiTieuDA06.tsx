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
const TEN_NGAN: Record<string, string> = { ASXH: 'Tài khoản ASXH', BHYT: 'Thẻ BHYT vào VNeID', QTS: 'QUANGTRI-S', SSK: 'Sổ sức khoẻ điện tử' };
export const tenNganCt = (ma: string, ten: string) => TEN_NGAN[ma] ?? ten.replace(/^Tích hợp /, '').replace(/^Cài đặt, đăng ký /, '').replace(/^./, (x) => x.toUpperCase());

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

// Vòng tỷ lệ có hiệu ứng vẽ dần
export function VongTyLe({ tl, mau = '#8E1B22', nen = '#F1E7E4', co = 132, day = 14, children }: { tl: number; mau?: string; nen?: string; co?: number; day?: number; children?: React.ReactNode }) {
  const r = (co - day) / 2, cv = 2 * Math.PI * r;
  const phan = Math.max(0, Math.min(1, tl / 100));
  return (
    <div className="relative shrink-0" style={{ width: co, height: co }}>
      <svg width={co} height={co} viewBox={`0 0 ${co} ${co}`} className="-rotate-90">
        <circle cx={co / 2} cy={co / 2} r={r} fill="none" stroke={nen} strokeWidth={day} />
        <circle cx={co / 2} cy={co / 2} r={r} fill="none" stroke={mau} strokeWidth={day} strokeLinecap="round"
          strokeDasharray={`${cv * phan} ${cv}`} className="ve-vong" style={{ ['--chu-vi' as string]: `${cv * phan}` }} />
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
          const tang = truoc ? nay.l - truoc.l : null;
          return (
            <Link key={ct.ma} to={`/chi-tieu-de-an-06?ct=${ct.ma}`} className="the-noi flex min-w-0 items-center gap-3 rounded-2xl border border-vien bg-gradient-to-br from-white to-nen-2 p-3.5 hover:border-do/40">
              <VongTyLe tl={nay.tl} mau={dat ? '#16A34A' : '#8E1B22'} co={84} day={10}>
                <span className="so text-[1rem] font-extrabold leading-none">{ptVN(nay.tl)}</span>
              </VongTyLe>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-start gap-2"><span className="min-w-0 flex-1 text-[0.875rem] font-bold leading-snug">{tenNganCt(ct.ma, ct.ten)}</span>
                  <span className={cx('shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold', dat ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-nguy-nhat text-nguy')}>{dat ? 'Đạt' : 'Chưa đạt'}</span></div>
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
