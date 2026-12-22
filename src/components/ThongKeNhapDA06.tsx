// Thống kê theo đơn vị nhập: mỗi đơn vị đã tích bao nhiêu lượt (theo chỉ tiêu, cho đơn vị mình / đơn vị khác), bổ sung ngoài danh sách, người nhập.
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { cx, DangTai, HopLoi, HopThoai } from './ui';

type TK = {
  hom_nay: string;
  don_vi: { id: number; ten: string; nhom: number; phai: number }[];
  chi_tieu: { ma: string; ten: string }[];
  da?: [number, string, number, number?, number?][];             // đơn vị phụ trách, chỉ tiêu, số đã thực hiện (lũy kế), trong đó có sẵn trên hệ thống                        // đơn vị phụ trách, chỉ tiêu, số công dân đã thực hiện (lũy kế)
  luot: [number, string, string, number, number][];       // đơn vị nhập, chỉ tiêu, ngày, số lượt, số lượt cho đơn vị mình
  bo_sung: [number, string, number][];                    // đơn vị, ngày, số người
  nguoi: [number, string | null, string, number, string][]; // đơn vị, người nhập (ẩn khi công khai), ngày, số lượt, lần cuối
};
const soVN = (n: number) => n.toLocaleString('de-DE');
const VT: Record<string, string> = { ASXH: 'ASXH', BHYT: 'BHYT', QTS: 'QTS', DDSN: 'Số nhà' };
const KHOI: Record<number, [string, string]> = {
  1: ['Khối 1 · UBMTTQ, tổ chức CT-XH, cơ quan tham mưu giúp việc Đảng ủy', '#1D4ED8'],
  2: ['Khối 2 · Cơ quan, đơn vị thuộc UBND phường', '#0F766E'],
  3: ['Khối 3 · Trường học công lập', '#7C3AED'],
  4: ['Khối 4 · Tổ CNSCĐ&ĐA06', '#B45309'],
};
const cong = (d: string, k: number) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + k); return x.toLocaleDateString('sv-SE'); };
const nd = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export function ThongKeNhap({ khoa }: { khoa?: string }) {
  const dl = useDuLieu(async () => {
    const { data, error } = await supabase.rpc('ct_tdp_thong_ke_nhap', { p_khoa: khoa ?? null });
    if (error) throw error;
    return data as TK;
  }, [khoa]);
  const [ky, setKy] = useState<'hn' | 'hq' | '7' | 'tat'>('hn');
  const [moRong, setMoRong] = useState<number | null>(null);
  const tinh = useMemo(() => {
    if (!dl.data) return null;
    const d = dl.data, hn = d.hom_nay;
    const trong = (n: string) => (ky === 'hn' ? n === hn : ky === 'hq' ? n === cong(hn, -1) : ky === '7' ? n > cong(hn, -7) : true);
    const dv = new Map(d.don_vi.map((x) => [x.id, { ...x, ct: {} as Record<string, number>, tong: 0, minh: 0, bs: 0, nguoi: new Map<string, { n: number; cuoi: string }>(), soNguoi: 0, cuoi: '', daTH: 0, phaiTH: 0, daCt: {} as Record<string, number>, phaiCt: {} as Record<string, number>, hnCt: {} as Record<string, number>, hnTH: 0 }]));
    d.luot.forEach(([id, ct, ngay, n, minh]) => { const x = dv.get(id); if (!x || !trong(ngay)) return; x.ct[ct] = (x.ct[ct] ?? 0) + n; x.tong += n; x.minh += minh; });
    d.bo_sung.forEach(([id, ngay, n]) => { const x = dv.get(id); if (x && trong(ngay)) x.bs += n; });
    let an = 0;
    d.nguoi.forEach(([id, ten, ngay, n, cuoi]) => {
      const x = dv.get(id); if (!x || !trong(ngay)) return;
      const k = ten ?? `#${an++}`; const c = x.nguoi.get(k); x.nguoi.set(k, { n: (c?.n ?? 0) + n, cuoi: c && c.cuoi > cuoi ? c.cuoi : cuoi });
      if (cuoi > x.cuoi) x.cuoi = cuoi;
    });
    dv.forEach((x) => { x.soNguoi = ten0(x.nguoi); });
    // Kết quả đơn vị = số công dân được tích (do đơn vị hoặc đơn vị khác làm giúp) / số công dân chưa hoàn thành khi giao (trừ người đã có sẵn trên hệ thống)
    dv.forEach((x) => { d.chi_tieu.forEach((c) => { x.phaiCt[c.ma] = x.phai; x.daCt[c.ma] = 0; }); });
    (d.da ?? []).forEach(([id, ct, n, ht = 0, hnn = 0]) => { const x = dv.get(id); if (!x) return; x.daCt[ct] = n - ht; x.phaiCt[ct] = Math.max(0, x.phai - ht); x.hnCt[ct] = hnn; });
    dv.forEach((x) => { d.chi_tieu.filter((c) => CT_TINH(c.ma)).forEach((c) => { x.daTH += x.daCt[c.ma]; x.phaiTH += x.phaiCt[c.ma]; x.hnTH += x.hnCt[c.ma] ?? 0; }); });
    return [...dv.values()];
  }, [dl.data, ky]);
  if (dl.loi) return <HopLoi loi={dl.loi} taiLai={dl.taiLai} />;
  if (!dl.data || !tinh) return <DangTai />;
  const d = dl.data;
  const cts = d.chi_tieu;
  const ctChi = cts.filter((c) => CT_TINH(c.ma));
  const congKhai = !!khoa;
  const tongLuot = tinh.reduce((a, x) => a + x.tong, 0);
  const coNhap = tinh.filter((x) => x.tong || x.bs).length;
  const tongBs = tinh.reduce((a, x) => a + x.bs, 0);
  const tongKhac = tinh.reduce((a, x) => a + x.tong - x.minh, 0);
  const soNd = cts.filter((c) => CT_TINH(c.ma)).length || 1;
  const pt = (da: number, phai: number) => (phai ? Math.min(100, (da / phai) * 100) : null);
  void soNd;
  const nhanKy = { hn: `hôm nay ${nd(d.hom_nay)}`, hq: `hôm qua ${nd(cong(d.hom_nay, -1))}`, '7': '7 ngày gần nhất', tat: 'từ khi bắt đầu' }[ky];
  const gio = (iso: string) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

  return (
    <section className="overflow-hidden rounded-xl border border-vien bg-white">
      <div className="bg-gradient-to-r from-[#6E1212] to-[#B23A22] px-4 py-3 text-white">
        <div className="text-[0.9375rem] font-bold">Thống kê theo đơn vị nhập</div>
        <div className="text-xs text-[#F6DCD8]">% chỉ tiêu = số công dân đã được tích hoàn thành / số công dân chưa hoàn thành khi giao (không tính người đã có sẵn trên hệ thống); đơn vị chưa nhập là 0%. Công dân do đơn vị khác làm giúp vẫn tính cho đơn vị phụ trách. Lượt tích = số lượt đơn vị nhập trong kỳ đang chọn.</div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-b border-vien px-4 py-2.5 text-[0.8125rem]">
        {([['hn', 'Hôm nay'], ['hq', 'Hôm qua'], ['7', '7 ngày'], ['tat', 'Tất cả']] as const).map(([k, t]) =>
          <button key={k} onClick={() => setKy(k)} className={cx('rounded-full border px-3 py-1 font-semibold', ky === k ? 'border-do bg-do text-white' : 'border-vien-2 bg-white text-mo')}>{t}</button>)}
        <button onClick={() => dl.taiLai()} className="ml-auto rounded-full border border-vien-2 px-3 py-1 text-mo">↻ Tải lại</button>
      </div>
      <div className="grid grid-cols-2 gap-px border-b border-vien bg-vien lg:grid-cols-4">
        <div className="bg-[#F0FDF4] px-3 py-2.5 sm:px-4 sm:py-3"><div className="text-xs text-mo">Lượt tích {nhanKy}</div><b className="so text-[1.5rem] text-[#15803D]">{soVN(tongLuot)}</b></div>
        <div className="bg-[#EFF6FF] px-3 py-2.5 sm:px-4 sm:py-3"><div className="text-xs text-mo">Đơn vị đã nhập</div><b className="so text-[1.5rem] text-[#1D4ED8]">{coNhap}/{tinh.length}</b> <span className="text-xs text-mo">đơn vị</span></div>
        <div className="bg-[#FFFBEB] px-3 py-2.5 sm:px-4 sm:py-3"><div className="text-xs text-mo">Làm cho đơn vị khác</div><b className="so text-[1.5rem] text-[#B45309]">{soVN(tongKhac)}</b> <span className="text-xs text-mo">lượt</span></div>
        <div className="bg-[#F5F3FF] px-3 py-2.5 sm:px-4 sm:py-3"><div className="text-xs text-mo">Công dân bổ sung</div><b className="so text-[1.5rem] text-[#7C3AED]">{soVN(tongBs)}</b> <span className="text-xs text-mo">người</span></div>
      </div>
      {[1, 2, 3, 4].map((k) => {
        const xs = tinh.filter((x) => x.nhom === k).sort((a, b) => (pt(b.daTH, b.phaiTH) ?? -1) - (pt(a.daTH, a.phaiTH) ?? -1) || b.tong - a.tong);
        if (!xs.length) return null;
        const daK = xs.reduce((a, x) => a + x.daTH, 0), phaiK = xs.reduce((a, x) => a + x.phaiTH, 0), hnK = xs.reduce((a, x) => a + x.hnTH, 0);
        const pk = pt(daK, phaiK);
        const coNhapK = xs.filter((x) => x.tong || x.bs).length;
        return (
          <div key={k} className="border-t border-vien">
            {/* Tiêu đề khối */}
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 bg-[#FBF6EF] px-3 py-2 text-xs">
              <b style={{ color: KHOI[k][1] }}>{KHOI[k][0]}</b>
              <span className="text-mo">{coNhapK}/{xs.length} đơn vị có nhập · {soVN(xs.reduce((a, x) => a + x.tong, 0))} lượt</span>
              {pk != null && <span className="ml-auto font-bold" style={{ color: mauPt(pk) }}>{fp(pk)} <span className="font-normal text-mo">({soVN(daK)}/{soVN(phaiK)})</span>{hnK ? <span className="text-[#15803D]"> +{soVN(hnK)}</span> : null}</span>}
            </div>

            {/* Điện thoại: thẻ */}
            <div className="divide-y divide-vien sm:hidden">
              {xs.map((x) => { const p = pt(x.daTH, x.phaiTH); return (
                <div key={x.id} className="px-3 py-2.5" onClick={() => setMoRong(x.id)}>
                  <div className="flex items-baseline gap-2">
                    <b className="min-w-0 flex-1 truncate text-[0.875rem]">{x.ten}</b>
                    <b className="so text-[0.9375rem]" style={{ color: p != null ? mauPt(p) : undefined }}>{p != null ? fp(p) : '—'}</b>
                    {x.hnTH ? <span className="so text-xs font-bold text-[#15803D]">+{x.hnTH}</span> : null}
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EFE9E2]"><i className="block h-full rounded-full" style={{ width: `${p ?? 0}%`, background: p != null ? mauPt(p) : undefined }} /></div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {ctChi.map((c) => { const q = pct(x.daCt[c.ma] ?? 0, x.phaiCt[c.ma] ?? 0); return (
                      <div key={c.ma} className="rounded-lg bg-nen px-2 py-1">
                        <div className="text-[10px] text-mo">{VT[c.ma] ?? c.ma}</div>
                        <div className="so text-[0.8125rem] font-bold" style={{ color: q != null ? mauPt(q) : undefined }}>{q != null ? fp(q) : '—'}{x.hnCt[c.ma] ? <span className="text-[11px] text-[#15803D]"> +{x.hnCt[c.ma]}</span> : null}</div>
                        <div className="so text-[10px] text-mo">{soVN(x.daCt[c.ma] ?? 0)}/{soVN(x.phaiCt[c.ma] ?? 0)}</div>
                      </div>); })}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] text-mo">
                    <span>Giao <b className="text-den">{soVN(x.phai)}</b></span>
                    <span>Lượt tích <b className={x.tong ? 'text-[#15803D]' : 'text-den'}>{soVN(x.tong)}</b></span>
                    {x.tong - x.minh ? <span>Cho ĐV khác <b className="text-den">{soVN(x.tong - x.minh)}</b></span> : null}
                    {x.bs ? <span>Bổ sung <b className="text-den">{soVN(x.bs)}</b></span> : null}
                    {x.cuoi && <span className="ml-auto">{gio(x.cuoi)}</span>}
                  </div>
                  
                </div>); })}
            </div>

            {/* Máy tính: bảng */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[900px] table-fixed border-collapse text-[0.8125rem]">
                <colgroup>
                  <col className="w-[230px]" /><col className="w-[60px]" />
                  {ctChi.map((c) => <col key={c.ma} className="w-[92px]" />)}
                  <col className="w-[150px]" /><col className="w-[60px]" /><col className="w-[64px]" /><col className="w-[56px]" />
                  {!congKhai && <col className="w-[56px]" />}<col className="w-[88px]" />
                </colgroup>
                <thead className="bg-white text-[0.6875rem] leading-tight text-mo">
                  <tr className="[&>th]:px-2 [&>th]:py-1.5 [&>th]:font-semibold">
                    <th className="!px-3 text-left">Đơn vị</th>
                    <th className="text-right" title="Số công dân trong danh sách đơn vị chịu trách nhiệm">Giao</th>
                    {ctChi.map((c) => <th key={c.ma} className="text-right" title="% · đã thực hiện/phải thực hiện · +trong ngày">{VT[c.ma] ?? c.ma}</th>)}
                    <th className="text-left">% chỉ tiêu chung</th>
                    <th className="text-right">Lượt tích</th>
                    <th className="text-right">Cho ĐV khác</th>
                    <th className="text-right">Bổ sung</th>
                    {!congKhai && <th className="text-right">Người nhập</th>}
                    <th className="!px-3 text-right">Nhập cuối</th>
                  </tr>
                </thead>
                <tbody className="[&>tr>td]:px-2 [&>tr>td]:py-1.5 [&>tr>td]:align-middle">
                  {xs.map((x) => { const p = pt(x.daTH, x.phaiTH); return [
                    <tr key={x.id} onClick={() => setMoRong(x.id)} className="cursor-pointer border-t border-vien hover:bg-[#FBF8F4]" title="Bấm để xem chi tiết">
                      <td className="!px-3 truncate font-semibold" title={x.ten}>{x.ten}</td>
                      <td className="so text-right">{soVN(x.phai)}</td>
                      {ctChi.map((c) => { const q = pct(x.daCt[c.ma] ?? 0, x.phaiCt[c.ma] ?? 0); return (
                        <td key={c.ma} className="so text-right leading-tight">
                          <b style={{ color: q != null ? mauPt(q) : undefined }}>{q != null ? fp(q) : '—'}</b>{x.hnCt[c.ma] ? <span className="text-[11px] font-bold text-[#15803D]"> +{x.hnCt[c.ma]}</span> : null}
                          <div className="text-[10px] text-mo">{soVN(x.daCt[c.ma] ?? 0)}/{soVN(x.phaiCt[c.ma] ?? 0)}</div>
                        </td>); })}
                      <td>{p == null ? <span className="text-[11px] text-mo">—</span> : (
                        <div className="flex items-center gap-1.5"><span className="h-2 flex-1 overflow-hidden rounded-full bg-[#EFE9E2]"><i className="block h-full rounded-full" style={{ width: `${p}%`, background: mauPt(p) }} /></span><b className="so w-[44px] text-right" style={{ color: mauPt(p) }}>{fp(p)}</b>{x.hnTH ? <span className="so w-[30px] text-[11px] font-bold text-[#15803D]">+{x.hnTH}</span> : <span className="w-[30px]" />}</div>)}</td>
                      <td className={cx('so text-right font-bold', x.tong ? 'text-[#15803D]' : 'text-mo')} title={cts.map((c) => `${VT[c.ma] ?? c.ma}: ${x.ct[c.ma] ?? 0}`).join(' · ')}>{soVN(x.tong)}</td>
                      <td className="so text-right">{x.tong - x.minh ? <span className="font-semibold text-[#B45309] underline decoration-dotted underline-offset-2">{soVN(x.tong - x.minh)}</span> : '—'}</td>
                      <td className="so text-right">{x.bs ? soVN(x.bs) : '—'}</td>
                      {!congKhai && <td className="so text-right">{x.soNguoi || '—'}</td>}
                      <td className="so !px-3 whitespace-nowrap text-right text-[11px] text-mo">{x.cuoi ? gio(x.cuoi) : '—'}</td>
                    </tr>,
                  ]; })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
      {moRong != null && (() => { const x = tinh.find((y) => y.id === moRong); return x ? <ChiTietDonVi khoa={khoa} dv={x} dsDv={d.don_vi} cts={cts} ky={ky} homNay={d.hom_nay} nhanKy={nhanKy} nguoi={x.nguoi} dong={() => setMoRong(null)} doi={dl.taiLai} /> : null; })()}
    </section>
  );
}
const ten0 = (m: Map<string, unknown>) => m.size;
const pct = (a: number, b: number) => (b ? Math.min(100, (a / b) * 100) : null);
const fp = (p: number) => p.toFixed(1).replace('.', ',') + '%';
// Nội dung có chỉ tiêu (không tính Định danh số nhà — chưa giao số phải thực hiện)
const CT_TINH = (ma: string) => ma !== 'DDSN';
const mauPt = (t: number) => (t >= 100 ? '#15803D' : t >= 70 ? '#65A30D' : t >= 40 ? '#D97706' : '#DC2626');

// ===== Chi tiết một đơn vị: làm cho đơn vị nào, được đơn vị nào làm giúp, danh sách công dân đã tích & ai tích =====
type Loc = 'nhap' | 'giup' | 'cua' | 'duoc';
type ChiTiet = { so: number; cho_khac: [number, number][]; duoc_giup: [number, number][]; ds: [number, string, number | null, string, string | null, string, string | null, number | null, number | null, string, string | null, string][] | null };
const COT_CT = ['ASXH', 'BHYT', 'QTS', 'DDSN'];
function ChiTietDonVi({ khoa, dv, dsDv, ky, homNay, nhanKy, dong, doi }: { doi: () => void; khoa?: string; dv: { id: number; ten: string }; dsDv: { id: number; ten: string; nhom: number }[]; cts: { ma: string; ten: string }[]; ky: string; homNay: string; nhanKy: string; nguoi: Map<string, { n: number; cuoi: string }>; dong: () => void }) {
  const tu = ky === 'hn' ? homNay : ky === 'hq' ? cong(homNay, -1) : ky === '7' ? cong(homNay, -6) : '2020-01-01';
  const den = ky === 'hq' ? cong(homNay, -1) : homNay;
  const dl = useDuLieu(async () => {
    const { data, error } = await supabase.rpc('ct_tdp_nhap_chi_tiet', { p_dv: dv.id, p_tu: tu, p_den: den, p_khoa: khoa ?? null });
    if (error) throw error;
    const ct = data as ChiTiet;
    let sua = false;
    if (ct.ds) { const q = await supabase.rpc('ct_tdp_co_quyen_sua'); sua = !q.error && q.data === true; }
    return { ...ct, sua };
  }, [dv.id, tu, den, khoa]);
  const [loc, setLoc] = useState<Loc>('nhap');
  const [nguoiLoc, setNguoiLoc] = useState<string | null>(null);
  const [tim, setTim] = useState('');
  const coSua = !!dl.data?.sua;
  const [suaLuot, setSuaLuot] = useState<{ dan: number; ct: string } | null>(null);
  const [suaNguoi, setSuaNguoi] = useState<string | null>(null);
  const daDoi = async () => { await dl.taiLai(); doi(); };
  const tenDv = (id: number | null) => dsDv.find((x) => x.id === id)?.ten ?? '—';
  const gio = (iso: string) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  const ds = dl.data?.ds ?? null;
  const tong = (a: [number, number][]) => a.reduce((t, x) => t + x[1], 0);
  const choKhac = dl.data ? tong(dl.data.cho_khac) : 0;
  const duocGiup = dl.data ? tong(dl.data.duoc_giup) : 0;
  const tuLam = dl.data ? dl.data.so - choKhac - duocGiup : 0;
  type Dong = { id: number; ten: string; ns: number | null; to: string; dc: string | null; chu: number | null; bs: boolean; ct: Record<string, { nguoi: string | null; dvn: number | null; luc: string; sn: string | null }>; luc: string };
  const hopLoc = (k: Loc, dvn: number | null, chu: number | null) =>
    k === 'nhap' ? dvn === dv.id : k === 'giup' ? dvn === dv.id && chu !== dv.id : k === 'cua' ? chu === dv.id : chu === dv.id && dvn !== dv.id;
  const gom = (k: Loc, ngu: string | null) => {
    const m = new Map<number, Dong>();
    (ds ?? []).forEach(([id, ten, ns, to, dc, ct, ng, dvn, chu, luc, sn, nds]) => {
      if (!hopLoc(k, dvn, chu)) return;
      if (ngu != null && (ng ?? '—') !== ngu) return;
      const c = m.get(id) ?? { id, ten, ns, to, dc, chu, bs: nds === 'bo_sung', ct: {}, luc };
      c.ct[ct] = { nguoi: ng, dvn, luc, sn }; if (luc > c.luc) c.luc = luc; m.set(id, c);
    });
    return [...m.values()].sort((a, b) => b.luc.localeCompare(a.luc));
  };
  const soLoc = useMemo(() => Object.fromEntries((['nhap', 'giup', 'cua', 'duoc'] as Loc[]).map((k) => [k, gom(k, null).length])) as Record<Loc, number>, [ds, dv.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const dsLoc = useMemo(() => gom(nguoiLoc ? 'nhap' : loc, nguoiLoc), [ds, dv.id, loc, nguoiLoc]); // eslint-disable-line react-hooks/exhaustive-deps
  // Thống kê chi tiết từng người nhập của đơn vị
  const tkNguoi = useMemo(() => {
    const m = new Map<string, { cd: Set<number>; ct: Record<string, number>; giup: number; luot: number; dau: string; cuoi: string }>();
    (ds ?? []).forEach(([id, , , , , ct, ng, dvn, chu, luc]) => {
      if (dvn !== dv.id) return;
      const k = ng ?? '—';
      const x = m.get(k) ?? { cd: new Set<number>(), ct: {}, giup: 0, luot: 0, dau: luc, cuoi: luc };
      x.cd.add(id); x.ct[ct] = (x.ct[ct] ?? 0) + 1; x.luot++; if (chu !== dv.id) x.giup++;
      if (luc < x.dau) x.dau = luc; if (luc > x.cuoi) x.cuoi = luc; m.set(k, x);
    });
    return [...m].sort((a, b) => b[1].luot - a[1].luot);
  }, [ds, dv.id]);
  const q = tim.trim().toLowerCase();
  const hien = dsLoc.filter((c) => !q || c.ten.toLowerCase().includes(q) || Object.values(c.ct).some((l) => (l.nguoi ?? '').toLowerCase().includes(q)));
  const tenTo = (ma: string) => ma.replace(/^tdp0?/i, 'TDP ');
  const Hop = ({ nhan, so, mau, giai }: { nhan: string; so: number; mau: string; giai: string }) => (
    <div className="rounded-lg border border-vien bg-white p-2.5">
      <div className="text-[11px] font-semibold text-mo">{nhan}</div>
      <div className="so text-xl font-extrabold" style={{ color: mau }}>{soVN(so)} <span className="text-xs font-semibold text-mo">lượt</span></div>
      <div className="text-[11px] leading-snug text-mo">{giai}</div>
    </div>
  );
  return (
    <HopThoai mo dong={dong} tieuDe={dv.ten} rong="max-w-4xl">
      <div className="flex flex-col gap-4 text-[0.8125rem]">
        <div className="text-xs text-mo">Kỳ xem: <b className="text-den">{nhanKy}</b> (đổi kỳ ở các nút phía trên bảng thống kê)</div>
        {dl.loi && <HopLoi loi={dl.loi} taiLai={dl.taiLai} />}
        {!dl.data && !dl.loi && <DangTai />}
        {dl.data && <>
          {/* 1. Tổng quan */}
          <div>
            <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-do">Tổng quan</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Hop nhan="Tự làm cho công dân của mình" so={tuLam} mau="#15803D" giai="Người của đơn vị tích cho công dân thuộc danh sách đơn vị" />
              <Hop nhan="Làm giúp đơn vị khác" so={choKhac} mau="#B45309" giai="Người của đơn vị tích cho công dân thuộc đơn vị khác → tính chỉ tiêu cho đơn vị kia" />
              <Hop nhan="Được đơn vị khác làm giúp" so={duocGiup} mau="#1D4ED8" giai="Đơn vị khác tích cho công dân của đơn vị → tính chỉ tiêu cho đơn vị này" />
            </div>
          </div>
          {/* 2. Làm giúp / được giúp */}
          {(dl.data.cho_khac.length > 0 || dl.data.duoc_giup.length > 0) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {([['Đã làm giúp các đơn vị', dl.data.cho_khac, '#B45309'], ['Được các đơn vị làm giúp', dl.data.duoc_giup, '#1D4ED8']] as const).map(([t, a, mau]) => (
                <div key={t}>
                  <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-do">{t}</div>
                  <div className="overflow-hidden rounded-lg border border-vien">
                    {a.length ? [...a].sort((x, y) => y[1] - x[1]).map(([id, n]) => (
                      <div key={String(id)} className="flex justify-between gap-2 border-t border-vien px-3 py-1.5 first:border-t-0"><span>{tenDv(id)}</span><b className="so" style={{ color: mau }}>{soVN(n)} lượt</b></div>
                    )) : <div className="px-3 py-1.5 text-mo">Không có</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
          {/* 4. Người nhập */}
          {ds && tkNguoi.length > 0 && (
            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-do">Thống kê người nhập của đơn vị</div>
              <div className="overflow-x-auto rounded-lg border border-vien">
                <table className="w-full min-w-[620px] border-collapse text-[12px]">
                  <thead className="bg-nen text-[11px] text-mo">
                    <tr>
                      <th className="px-2 py-1.5 text-left">Người nhập</th>
                      <th className="w-16 px-1 py-1.5 text-right">Công dân</th>
                      {COT_CT.map((c) => <th key={c} className="w-14 px-1 py-1.5 text-right">{VT[c]}</th>)}
                      <th className="w-16 px-1 py-1.5 text-right">Tổng lượt</th>
                      <th className="w-16 px-1 py-1.5 text-right">Làm giúp</th>
                      <th className="w-28 px-2 py-1.5 text-right">Thời gian</th>
                      {coSua && <th className="w-12 px-1 py-1.5" />}
                    </tr>
                  </thead>
                  <tbody>
                    {tkNguoi.map(([t, x]) => (
                      <tr key={t} onClick={() => setNguoiLoc(nguoiLoc === t ? null : t)} className={cx('cursor-pointer border-t border-vien hover:bg-[#FBF8F4]', nguoiLoc === t && 'bg-[#FEF2F2]')} title="Bấm để xem danh sách công dân người này đã tích">
                        <td className="px-2 py-1.5 font-semibold text-do underline decoration-dotted underline-offset-2">{t}</td>
                        <td className="so px-1 py-1.5 text-right font-bold">{soVN(x.cd.size)}</td>
                        {COT_CT.map((c) => <td key={c} className="so px-1 py-1.5 text-right">{x.ct[c] ? soVN(x.ct[c]) : <span className="text-vien-2">—</span>}</td>)}
                        <td className="so px-1 py-1.5 text-right font-bold">{soVN(x.luot)}</td>
                        <td className="so px-1 py-1.5 text-right">{x.giup ? <b className="text-[#B45309]">{soVN(x.giup)}</b> : <span className="text-vien-2">—</span>}</td>
                        <td className="so px-2 py-1.5 text-right text-[11px] text-mo">{gio(x.dau) === gio(x.cuoi) ? gio(x.cuoi) : `${gio(x.dau).split(' ')[0]}–${gio(x.cuoi)}`}</td>
                        {coSua && <td className="px-1 py-1.5 text-center"><button onClick={(e) => { e.stopPropagation(); setSuaNguoi(suaNguoi === t ? null : t); }} className="rounded border border-vien-2 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-do hover:bg-[#FEF2F2]">Sửa</button></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {coSua && suaNguoi != null && <SuaNguoi dv={dv} nguoi={suaNguoi} so={tkNguoi.find(([t]) => t === suaNguoi)?.[1].luot ?? 0} tu={tu} den={den} nhanKy={nhanKy} dsDv={dsDv} dong={() => setSuaNguoi(null)} xong={async () => { setSuaNguoi(null); setNguoiLoc(null); await daDoi(); }} />}
              <div className="mt-1 text-[11px] text-mo">Bấm vào tên người nhập để xem danh sách công dân người đó đã tích. "Làm giúp" = số lượt tích cho công dân của đơn vị khác.</div>
            </div>
          )}
          {/* 5. Danh sách công dân */}
          <div>
            <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-do">Danh sách công dân đã được tích</div>
            {ds == null ? (
              <div className="rounded-lg bg-nen px-3 py-2.5 text-xs text-mo">Họ tên công dân và người tích chỉ xem được khi đăng nhập hệ thống (Chỉ tiêu Đề án 06 → thẻ Theo dõi nhập liệu → bấm vào đơn vị), để bảo vệ thông tin cá nhân.</div>
            ) : <>
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                {([['nhap', 'Đơn vị đã tích'], ['giup', 'Làm giúp – không phải công dân của ĐV'], ['cua', 'Công dân của ĐV đã được tích'], ['duoc', 'Được ĐV khác làm giúp']] as const).map(([k, t]) =>
                  <button key={k} onClick={() => { setLoc(k); setNguoiLoc(null); }} className={cx('rounded-full border px-3 py-1 text-xs font-semibold', !nguoiLoc && loc === k ? 'border-do bg-do text-white' : 'border-vien-2 bg-white text-mo')}>{t} ({soVN(soLoc[k])})</button>)}
                {nguoiLoc && <button onClick={() => setNguoiLoc(null)} className="rounded-full border border-do bg-do px-3 py-1 text-xs font-semibold text-white">Người nhập: {nguoiLoc} ✕</button>}
                <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm tên công dân / người tích" className="h-8 min-w-[180px] flex-1 rounded-md border border-vien-2 px-2 text-xs sm:ml-auto sm:flex-none" />
              </div>
              <div className="mb-1.5 text-[11px] text-mo">{nguoiLoc ? `Các công dân do ${nguoiLoc} tích.` : ({ nhap: 'Tất cả công dân người của đơn vị này đã tích. Dòng ghi "thuộc …" là công dân của đơn vị khác (chỉ tiêu tính cho đơn vị đó).', giup: 'Công dân KHÔNG thuộc danh sách của đơn vị nhưng người của đơn vị đã tích giúp — chỉ tiêu tính cho đơn vị quản lý công dân.', cua: 'Công dân trong danh sách của đơn vị đã được tích — do đơn vị tự làm hoặc đơn vị khác làm giúp.', duoc: 'Công dân của đơn vị nhưng do đơn vị khác tích giúp — chỉ tiêu vẫn tính cho đơn vị này.' } as const)[loc]}</div>
              <div className="max-h-[50vh] overflow-auto rounded-lg border border-vien">
                <table className="w-full min-w-[640px] border-collapse text-[12px]">
                  <thead className="sticky top-0 z-10 bg-nen text-[11px] text-mo">
                    <tr>
                      <th className="w-8 px-2 py-1.5 text-right">#</th>
                      <th className="px-2 py-1.5 text-left">Công dân</th>
                      {COT_CT.map((c) => <th key={c} className="w-14 px-1 py-1.5 text-center">{VT[c]}</th>)}
                      <th className="px-2 py-1.5 text-left">Người tích</th>
                      <th className="w-20 px-2 py-1.5 text-right">Lúc</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hien.length === 0 && <tr><td colSpan={8} className="px-3 py-6 text-center text-mo">Không có công dân nào trong kỳ này.</td></tr>}
                    {hien.map((c, i) => {
                      const ls = Object.values(c.ct);
                      const ng = [...new Set(ls.map((l) => (l.nguoi ?? '—') + (l.dvn !== dv.id ? ` (${tenDv(l.dvn)})` : '')))];
                      return [
                        <tr key={c.id} className="border-t border-vien align-top">
                          <td className="so px-2 py-1.5 text-right text-mo">{i + 1}</td>
                          <td className="px-2 py-1.5">
                            <div onClick={() => coSua && setSuaLuot(suaLuot?.dan === c.id && suaLuot.ct === '__cd' ? null : { dan: c.id, ct: '__cd' })} className={cx('font-semibold', coSua && 'cursor-pointer text-do underline decoration-dotted underline-offset-2')} title={coSua ? 'Bấm để sửa họ tên, năm sinh, địa chỉ' : undefined}>{c.ten}{c.bs && <span className="ml-1 rounded bg-[#F5F3FF] px-1 text-[10px] font-semibold text-[#7C3AED]">ngoài DS</span>}</div>
                            <div className="text-[11px] text-mo" title={c.dc ?? ''}>{c.ns ?? '—'} · {tenTo(c.to)}</div>
                            {c.chu != null && c.chu !== dv.id && <div className="text-[11px] font-semibold text-[#B45309]">thuộc {tenDv(c.chu)}</div>}
                          </td>
                          {COT_CT.map((k) => { const l = c.ct[k]; return (
                            <td key={k} onClick={() => coSua && l && setSuaLuot(suaLuot?.dan === c.id && suaLuot.ct === k ? null : { dan: c.id, ct: k })} className={cx('px-1 py-1.5 text-center', coSua && l && 'cursor-pointer hover:bg-[#FEF2F2]', suaLuot?.dan === c.id && suaLuot.ct === k && 'bg-[#FEF2F2] ring-1 ring-inset ring-do')} title={l ? `${l.nguoi ?? ''} · ${gio(l.luc)}${l.sn ? ' · số ' + l.sn : ''}${coSua ? ' — bấm để sửa / xoá' : ''}` : ''}>
                              {l ? <span className="font-bold text-[#15803D]">✓</span> : <span className="text-vien-2">·</span>}
                              {l?.sn && <div className="text-[10px] leading-tight text-mo">{l.sn}</div>}
                            </td>); })}
                          <td className="px-2 py-1.5">{ng.map((t) => <div key={t}>{t}</div>)}</td>
                          <td className="so px-2 py-1.5 text-right text-mo">{gio(c.luc)}</td>
                        </tr>,
                        suaLuot?.dan === c.id && suaLuot.ct === '__cd' ? <tr key={c.id + 'c'} className="bg-[#FEF2F2]"><td colSpan={8} className="px-3 py-2">
                          <SuaCongDan c={c} dong={() => setSuaLuot(null)} xong={async () => { setSuaLuot(null); await daDoi(); }} />
                        </td></tr> : suaLuot?.dan === c.id && c.ct[suaLuot.ct] ? <tr key={c.id + 's'} className="bg-[#FEF2F2]"><td colSpan={8} className="px-3 py-2">
                          <SuaLuot ten={c.ten} ct={suaLuot.ct} l={c.ct[suaLuot.ct]} dsDv={dsDv} dong={() => setSuaLuot(null)} xong={async () => { setSuaLuot(null); await daDoi(); }} dan={c.id} />
                        </td></tr> : null,
                      ];
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-1 text-[11px] text-mo">{soVN(hien.length)} công dân · {soVN(hien.reduce((a, c) => a + Object.keys(c.ct).length, 0))} lượt tích · ✓ = đã tích chỉ tiêu đó{coSua ? ' · Bấm tên công dân để sửa họ tên, năm sinh, địa chỉ · Bấm vào dấu ✓ để sửa người nhập / đơn vị / số nhà hoặc xoá lượt tích' : ''}</div>
            </>}
          </div>
        </>}
      </div>
    </HopThoai>
  );
}

// ===== Sửa lượt tích (chỉ Cơ quan Thường trực) =====
const oNhap = 'h-8 rounded-md border border-vien-2 bg-white px-2 text-xs';
function ChonDv({ dsDv, v, doi }: { dsDv: { id: number; ten: string; nhom: number }[]; v: number | ''; doi: (v: number | '') => void }) {
  return (
    <select value={v} onChange={(e) => doi(e.target.value ? Number(e.target.value) : '')} className={cx(oNhap, 'max-w-full')}>
      <option value="">— Chọn đơn vị —</option>
      {[1, 2, 3, 4].map((k) => <optgroup key={k} label={KHOI[k][0]}>{dsDv.filter((d) => d.nhom === k).map((d) => <option key={d.id} value={d.id}>{d.ten}</option>)}</optgroup>)}
    </select>
  );
}
function NutXoa({ nhan, chay }: { nhan: string; chay: () => void }) {
  const [hoi, setHoi] = useState(false);
  return hoi
    ? <span className="inline-flex items-center gap-1"><button onClick={chay} className="rounded-md bg-nguy px-2.5 py-1 text-xs font-bold text-white">Chắc chắn xoá</button><button onClick={() => setHoi(false)} className="px-1.5 py-1 text-xs text-mo">Huỷ</button></span>
    : <button onClick={() => setHoi(true)} className="rounded-md border border-nguy bg-white px-2.5 py-1 text-xs font-semibold text-nguy">{nhan}</button>;
}
function SuaLuot({ dan, ten, ct, l, dsDv, dong, xong }: { dan: number; ten: string; ct: string; l: { nguoi: string | null; dvn: number | null; sn: string | null }; dsDv: { id: number; ten: string; nhom: number }[]; dong: () => void; xong: () => void }) {
  const [nguoi, setNguoi] = useState(l.nguoi ?? '');
  const [dvn, setDvn] = useState<number | ''>(l.dvn ?? '');
  const [sn, setSn] = useState(l.sn ?? '');
  const [loi, setLoi] = useState(''); const [dang, setDang] = useState(false);
  const goi = async (xoa: boolean) => {
    setDang(true); setLoi('');
    const { error } = await supabase.rpc('ct_tdp_dau_sua', { p_dan: dan, p_ct: ct, p_xoa: xoa, p_nguoi: nguoi, p_dv: dvn === '' ? null : dvn, p_so_nha: ct === 'DDSN' ? sn : null });
    setDang(false); if (error) setLoi(error.message); else xong();
  };
  return (
    <div className="flex flex-col gap-2 text-xs">
      <div><b>Sửa lượt tích {VT[ct] ?? ct}</b> của công dân <b>{ten}</b></div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">Người nhập <input value={nguoi} onChange={(e) => setNguoi(e.target.value)} className={cx(oNhap, 'w-48')} /></label>
        <label className="flex items-center gap-1">Đơn vị nhập <ChonDv dsDv={dsDv} v={dvn} doi={setDvn} /></label>
        {ct === 'DDSN' && <label className="flex items-center gap-1">Số nhà <input value={sn} onChange={(e) => setSn(e.target.value)} className={cx(oNhap, 'w-40')} /></label>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={dang} onClick={() => goi(false)} className="rounded-md bg-do px-3 py-1 text-xs font-bold text-white disabled:opacity-50">Lưu</button>
        <NutXoa nhan="Xoá lượt tích này" chay={() => goi(true)} />
        <button onClick={dong} className="px-2 py-1 text-xs text-mo">Đóng</button>
        {loi && <span className="text-nguy">{loi}</span>}
      </div>
    </div>
  );
}
function SuaNguoi({ dv, nguoi, so, tu, den, nhanKy, dsDv, dong, xong }: { dv: { id: number; ten: string }; nguoi: string; so: number; tu: string; den: string; nhanKy: string; dsDv: { id: number; ten: string; nhom: number }[]; dong: () => void; xong: () => void }) {
  const [ten, setTen] = useState(nguoi === '—' ? '' : nguoi);
  const [dvMoi, setDvMoi] = useState<number | ''>('');
  const [loi, setLoi] = useState(''); const [tb, setTb] = useState(''); const [dang, setDang] = useState(false);
  const goi = async (hd: 'doi_ten' | 'chuyen_dv' | 'xoa') => {
    setDang(true); setLoi(''); setTb('');
    const { data, error } = await supabase.rpc('ct_tdp_nguoi_sua', { p_dv: dv.id, p_nguoi: nguoi === '—' ? null : nguoi, p_tu: tu, p_den: den, p_hanh_dong: hd, p_ten_moi: hd === 'doi_ten' ? ten : null, p_dv_moi: hd === 'chuyen_dv' ? dvMoi || null : null });
    setDang(false);
    if (error) { setLoi(error.message); return; }
    setTb(`Đã cập nhật ${soVN((data as { so: number }).so)} lượt.`); setTimeout(xong, 700);
  };
  return (
    <div className="mt-2 flex flex-col gap-2 rounded-lg border border-do/40 bg-[#FEF2F2] p-3 text-xs">
      <div><b>Sửa toàn bộ {soVN(so)} lượt của {nguoi}</b> ({dv.ten}) trong kỳ <b>{nhanKy}</b>. Muốn sửa cả các ngày trước, chọn kỳ "Tất cả".</div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-28 text-mo">Đổi tên thành</span>
        <input value={ten} onChange={(e) => setTen(e.target.value)} className={cx(oNhap, 'w-56')} placeholder="Họ tên đúng" />
        <button disabled={dang || !ten.trim() || ten.trim() === nguoi} onClick={() => goi('doi_ten')} className="rounded-md bg-do px-3 py-1 font-bold text-white disabled:opacity-40">Đổi tên</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-28 text-mo">Chọn nhầm đơn vị?</span>
        <ChonDv dsDv={dsDv.filter((d) => d.id !== dv.id)} v={dvMoi} doi={setDvMoi} />
        <button disabled={dang || dvMoi === ''} onClick={() => goi('chuyen_dv')} className="rounded-md bg-do px-3 py-1 font-bold text-white disabled:opacity-40">Chuyển sang đơn vị này</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-28 text-mo">Nhập sai hết?</span>
        <NutXoa nhan={`Xoá ${soVN(so)} lượt của người này`} chay={() => goi('xoa')} />
        <button onClick={dong} className="ml-auto px-2 py-1 text-mo">Đóng</button>
      </div>
      {loi && <div className="text-nguy">{loi}</div>}
      {tb && <div className="font-semibold text-[#15803D]">{tb}</div>}
    </div>
  );
}

export function SuaCongDan({ c, dong, xong }: { c: { id: number; ten: string; ns: number | null; dc: string | null }; dong: () => void; xong: () => void }) {
  const [ten, setTen] = useState(c.ten);
  const [ns, setNs] = useState(c.ns ? String(c.ns) : '');
  const [dc, setDc] = useState(c.dc ?? '');
  const [loi, setLoi] = useState(''); const [dang, setDang] = useState(false);
  const luu = async () => {
    setDang(true); setLoi('');
    const { error } = await supabase.rpc('ct_tdp_dan_sua_ttin', { p_dan: c.id, p_ho_ten: ten, p_nam_sinh: ns.trim() ? Number(ns) : null, p_dia_chi: dc });
    setDang(false); if (error) setLoi(error.message); else xong();
  };
  return (
    <div className="flex flex-col gap-2 text-xs">
      <div><b>Sửa thông tin công dân</b> — áp dụng cho mọi chỉ tiêu và mọi đơn vị</div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">Họ tên <input value={ten} onChange={(e) => setTen(e.target.value)} className={cx(oNhap, 'w-52')} /></label>
        <label className="flex items-center gap-1">Năm sinh <input value={ns} onChange={(e) => setNs(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" className={cx(oNhap, 'w-16')} /></label>
        <label className="flex min-w-[220px] flex-1 items-center gap-1">Địa chỉ <input value={dc} onChange={(e) => setDc(e.target.value)} className={cx(oNhap, 'flex-1')} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={dang || !ten.trim()} onClick={luu} className="rounded-md bg-do px-3 py-1 text-xs font-bold text-white disabled:opacity-50">Lưu</button>
        <button onClick={dong} className="px-2 py-1 text-xs text-mo">Đóng</button>
        {loi && <span className="text-nguy">{loi}</span>}
      </div>
    </div>
  );
}

// ===== Tra cứu & sửa thông tin công dân (kể cả chưa được tích) — trang nội bộ =====
type TraCuu = { so: number; dan: [number, string, number | null, string, string | null, number | null, string, string[]][] };
export function TraCuuCongDan({ dsTo }: { dsTo: { ma: string; ten: string }[] }) {
  const [q, setQ] = useState('');
  const [dv, setDv] = useState<number | ''>('');
  const [to, setTo] = useState('');
  const [kq, setKq] = useState<TraCuu | null>(null);
  const [loi, setLoi] = useState(''); const [dang, setDang] = useState(false);
  const [sua, setSua] = useState<number | null>(null);
  const nen = useDuLieu(async () => {
    const [a, b] = await Promise.all([supabase.rpc('ct_tdp_thong_ke_nhap', { p_khoa: null }), supabase.rpc('ct_tdp_co_quyen_sua')]);
    if (a.error) throw a.error;
    return { dsDv: (a.data as TK).don_vi, coSua: !b.error && b.data === true };
  }, []);
  const tim = async () => {
    if (q.trim().length < 2 && dv === '' && !to) { setKq(null); return; }
    setDang(true); setLoi('');
    const { data, error } = await supabase.rpc('ct_tdp_dan_tra_cuu', { p_q: q.trim(), p_dv: dv === '' ? null : dv, p_to: to || null });
    setDang(false);
    if (error) setLoi(error.message); else setKq(data as TraCuu);
  };
  useEffect(() => { const t = setTimeout(tim, 400); return () => clearTimeout(t); }, [q, dv, to]); // eslint-disable-line react-hooks/exhaustive-deps
  const dsDv = nen.data?.dsDv ?? [];
  const coSua = !!nen.data?.coSua;
  const tenDv = (id: number | null) => dsDv.find((x) => x.id === id)?.ten ?? '—';
  const tenTo = (ma: string) => (dsTo.find((t) => t.ma === ma)?.ten ?? ma).replace(/^Tổ dân phố /, 'TDP ');
  return (
    <section className="overflow-hidden rounded-xl border border-vien bg-white">
      <div className="px-4 py-3">
        <div className="text-[0.9375rem] font-semibold">Tra cứu &amp; sửa thông tin công dân</div>
        <div className="text-xs text-mo">Tìm cả người chưa được tích. Gõ không dấu, không cần đúng thứ tự (vd: "hoa nguyen 1985", "le duan 266"). {coSua ? 'Bấm "Sửa" để sửa họ tên, năm sinh, địa chỉ khi danh sách ghi sai.' : ''}</div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Họ tên / năm sinh / địa chỉ…" className={cx(oNhap, 'h-9 min-w-[220px] flex-1 text-[0.8125rem]')} />
          <ChonDv dsDv={dsDv} v={dv} doi={setDv} />
          <select value={to} onChange={(e) => setTo(e.target.value)} className={oNhap}>
            <option value="">— Tất cả tổ —</option>
            {dsTo.map((t) => <option key={t.ma} value={t.ma}>{t.ten.replace(/^Tổ dân phố /, 'TDP ')}</option>)}
          </select>
        </div>
        {loi && <div className="mt-1 text-xs text-nguy">{loi}</div>}
      </div>
      {dang && !kq && <div className="px-4 pb-3 text-xs text-mo">Đang tìm…</div>}
      {kq && (
        <div className="border-t border-vien">
          <div className="px-4 py-1.5 text-[11px] text-mo">Tìm thấy <b className="text-den">{soVN(kq.so)}</b> công dân{kq.so > kq.dan.length ? ` — hiện ${kq.dan.length} người đầu, gõ thêm để thu hẹp` : ''}</div>
          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full min-w-[720px] border-collapse text-[12px]">
              <thead className="sticky top-0 z-10 bg-nen text-[11px] text-mo"><tr>
                <th className="px-3 py-1.5 text-left">Họ tên</th><th className="w-16 px-2 py-1.5 text-right">Năm sinh</th><th className="px-2 py-1.5 text-left">Tổ · Địa chỉ</th>
                <th className="px-2 py-1.5 text-left">Đơn vị phụ trách</th><th className="px-2 py-1.5 text-left">Đã tích</th>{coSua && <th className="w-14" />}
              </tr></thead>
              <tbody>
                {kq.dan.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-mo">Không tìm thấy. Thử gõ ít chữ hơn (vd: chỉ tên + năm sinh).</td></tr>}
                {kq.dan.map(([id, ten, ns, t, dc, dvi, nds, cts]) => [
                  <tr key={id} className="border-t border-vien align-top">
                    <td className="px-3 py-1.5 font-semibold">{ten}{nds === 'bo_sung' && <span className="ml-1 rounded bg-[#F5F3FF] px-1 text-[10px] font-semibold text-[#7C3AED]">ngoài DS</span>}</td>
                    <td className="so px-2 py-1.5 text-right">{ns ?? '—'}</td>
                    <td className="px-2 py-1.5"><span className="font-medium">{tenTo(t)}</span>{dc ? <span className="text-mo"> · {dc}</span> : null}</td>
                    <td className="px-2 py-1.5">{tenDv(dvi)}</td>
                    <td className="px-2 py-1.5">{cts.length ? cts.map((c) => <span key={c} className="mr-1 inline-block rounded bg-[#F0FDF4] px-1.5 text-[10.5px] font-semibold text-[#15803D]">✓ {VT[c] ?? c}</span>) : <span className="text-mo">chưa</span>}</td>
                    {coSua && <td className="px-1 py-1.5 text-center"><button onClick={() => setSua(sua === id ? null : id)} className="rounded border border-vien-2 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-do hover:bg-[#FEF2F2]">Sửa</button></td>}
                  </tr>,
                  sua === id ? <tr key={id + 's'} className="bg-[#FEF2F2]"><td colSpan={6} className="px-3 py-2"><SuaCongDan c={{ id, ten, ns, dc }} dong={() => setSua(null)} xong={async () => { setSua(null); await tim(); }} /></td></tr> : null,
                ])}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
