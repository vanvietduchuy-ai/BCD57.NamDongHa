// Thành phần hiển thị dùng chung cho chỉ tiêu Đề án 06 theo tổ dân phố:
// vòng tỷ lệ, ô tổ dân phố, và khối tóm tắt đặt ở trang chủ.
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

// ===== Khối tóm tắt ở trang chủ =====
type CtNho = { ma: string; ten: string; nguong: number; hoat_dong: boolean; thu_tu: number };
type SoNho = { chi_tieu: string; ngay: string; to_dan_pho: string; mau_so: number; da_lam: number };
type ToNho = { ma: string; ten: string; thu_tu: number };

async function taiTomTat() {
  const [ct, to] = await Promise.all([
    supabase.from('ct_tdp_chi_tieu').select('ma, ten, nguong, hoat_dong, thu_tu').eq('hoat_dong', true).order('thu_tu'),
    supabase.from('ct_tdp_to_dan_pho').select('ma, ten, thu_tu').eq('hoat_dong', true).order('thu_tu'),
  ]);
  if (ct.error || to.error) return null; // chưa khởi tạo – ẩn khối
  const dsCt = (ct.data ?? []) as CtNho[];
  if (!dsCt.length) return null;
  // Vòng tỷ lệ: ưu tiên số toàn phường trên hệ thống (2 ngày gần nhất); bảng màu theo tổ: tỷ lệ danh sách rà soát mới nhất
  const ketQua = await Promise.all(dsCt.map(async (c) => {
    const [ht, ngayR] = await Promise.all([
      supabase.from('ct_tdp_tinh').select('ngay, mau_so, da_lam').eq('chi_tieu', c.ma).not('mau_so', 'is', null).order('ngay', { ascending: false }).limit(2),
      supabase.from('ct_tdp_so_lieu').select('ngay').eq('chi_tieu', c.ma).order('ngay', { ascending: false }).limit(200),
    ]);
    const htR = ((ht.data ?? []) as { ngay: string; mau_so: number; da_lam: number }[]).filter((x) => x.mau_so);
    const cacNgay = [...new Set(((ngayR.data ?? []) as { ngay: string }[]).map((x) => x.ngay))].slice(0, 2);
    let so: SoNho[] = [];
    if (cacNgay.length) so = ((await supabase.from('ct_tdp_so_lieu').select('chi_tieu, ngay, to_dan_pho, mau_so, da_lam').eq('chi_tieu', c.ma).in('ngay', cacNgay)).data ?? []) as SoNho[];
    const tong = (d: string) => { const x = so.filter((y) => y.ngay === d); const m = x.reduce((s, y) => s + y.mau_so, 0), l = x.reduce((s, y) => s + y.da_lam, 0); return { m, l, tl: m ? (l / m) * 100 : 0 }; };
    const theoTo = new Map(so.filter((y) => y.ngay === cacNgay[0]).map((y) => [y.to_dan_pho, y.mau_so ? (y.da_lam / y.mau_so) * 100 : 0]));
    const raSoat = cacNgay.length ? tong(cacNgay[0]) : null;
    if (htR.length) {
      const v = (x: { mau_so: number; da_lam: number }) => ({ m: x.mau_so, l: x.da_lam, tl: (x.da_lam / x.mau_so) * 100 });
      return { ct: c, ngay: htR[0].ngay, nay: v(htR[0]), truoc: htR[1] ? v(htR[1]) : null, theoTo, raSoat };
    }
    if (!cacNgay.length) return null;
    return { ct: c, ngay: cacNgay[0], nay: tong(cacNgay[0]), truoc: cacNgay[1] ? tong(cacNgay[1]) : null, theoTo, raSoat };
  }));
  return { dsTo: (to.data ?? []) as ToNho[], cacCt: ketQua.filter((x): x is NonNullable<typeof x> => !!x) };
}

export function TomTatDA06() {
  const { data } = useDuLieu(taiTomTat, []);
  if (!data || !data.cacCt.length) return null;
  const { dsTo, cacCt } = data;
  const cotBang = cacCt.filter((x) => x.theoTo.size);
  return (
    <The className="flex min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-do/10 text-do"><TrendingUp className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-[1rem] font-bold">Chỉ tiêu Đề án 06 theo tổ dân phố</h2>
          <div className="text-[0.75rem] text-mo">Số liệu ngày trích xuất gần nhất của từng chỉ tiêu</div>
        </div>
        <Link to="/chi-tieu-de-an-06" className="inline-flex items-center gap-1 text-sm font-semibold text-do hover:underline">Xem chi tiết <ArrowRight className="h-4 w-4" /></Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div className="xep-hang flex flex-col gap-3">
        {cacCt.map(({ ct, ngay, nay, truoc }) => {
          const tang = truoc ? nay.tl - truoc.tl : null;
          const mau = nay.tl >= ct.nguong * 100 ? '#16A34A' : nay.tl >= 70 ? '#D97706' : '#8E1B22';
          return (
            <Link key={ct.ma} to={`/chi-tieu-de-an-06?ct=${ct.ma}`} className="the-noi flex items-center gap-4 rounded-2xl border border-vien bg-gradient-to-br from-white to-nen-2 p-3.5 hover:border-do/40">
              <VongTyLe tl={nay.tl} mau={mau} co={92} day={11}>
                <span className="so text-[1.0625rem] font-extrabold leading-none">{ptVN(nay.tl)}</span>
              </VongTyLe>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="line-clamp-2 text-[0.8125rem] font-bold leading-snug">{ct.ten}</span>
                <span className="so text-xs text-mo"><b className="text-den">{soVN(nay.l)}</b> / {soVN(nay.m)} · còn {soVN(Math.max(0, nay.m - nay.l))}</span>
                <span className="text-[11px] text-mo">Ngày {dinhNgay(ngay)}{tang != null && <b className={cx('ml-1.5', tang > 0 ? 'text-[#15803D]' : tang < 0 ? 'text-nguy' : 'text-mo')}>{tang > 0 ? '▲' : tang < 0 ? '▼' : '—'} {Math.abs(tang).toFixed(2).replace('.', ',')}%</b>}</span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Bảng màu: 16 tổ dân phố × chỉ tiêu (tỷ lệ theo danh sách rà soát) */}
      {cotBang.length > 0 && <div className="min-w-0"><div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-mo">Tỷ lệ theo danh sách rà soát của tổ</div><div className="overflow-x-auto">
        <div className="grid gap-1" style={{ gridTemplateColumns: `minmax(112px,150px) repeat(${cotBang.length}, minmax(72px,1fr))` }}>
          <div />
          {cotBang.map(({ ct }) => <div key={ct.ma} className="truncate px-1 text-center text-[11px] font-bold text-mo" title={ct.ten}>{tenNganCt(ct.ma, ct.ten)}</div>)}
          {dsTo.map((t) => (
            <div key={t.ma} className="contents">
              <div className="truncate py-0.5 pr-2 text-[0.8125rem] font-semibold text-mo-2">{tenNganTo(t.ten)}</div>
              {cotBang.map(({ ct, theoTo, raSoat }) => {
                const v = theoTo.get(t.ma);
                const m = v == null ? null : mucMau(v, ct.nguong * 100, raSoat?.tl ?? 0);
                return (
                  <div key={ct.ma} className={cx('so flex items-center justify-center rounded-md py-1 text-[0.75rem] font-bold', m ? cx(m.nhat, m.chu) : 'bg-nen-3 text-mo')} title={`${t.ten} · ${ct.ten}`}>
                    {v == null ? '—' : ptVN(v)}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-mo">
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-[#DCFCE7] align-middle ring-1 ring-[#86EFAC]" />Đạt chỉ tiêu</span>
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-[#FEF3C7] align-middle ring-1 ring-[#FCD34D]" />Từ trung bình phường trở lên</span>
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-nguy-nhat align-middle ring-1 ring-[#FCA5A5]" />Thấp hơn trung bình phường</span>
      </div>
      </div>}
      </div>
    </The>
  );
}
