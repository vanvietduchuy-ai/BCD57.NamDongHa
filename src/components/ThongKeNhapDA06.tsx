// Thống kê theo đơn vị nhập: mỗi đơn vị đã tích bao nhiêu lượt (theo chỉ tiêu, cho đơn vị mình / đơn vị khác), bổ sung ngoài danh sách, người nhập.
import { useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { cx, DangTai, HopLoi } from './ui';

type TK = {
  hom_nay: string;
  don_vi: { id: number; ten: string; nhom: number; phai: number }[];
  chi_tieu: { ma: string; ten: string }[];
  da?: [number, string, number][];                        // đơn vị phụ trách, chỉ tiêu, số công dân đã thực hiện (lũy kế)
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
    const dv = new Map(d.don_vi.map((x) => [x.id, { ...x, ct: {} as Record<string, number>, tong: 0, minh: 0, bs: 0, nguoi: new Map<string, { n: number; cuoi: string }>(), soNguoi: 0, cuoi: '', daTH: 0, daCt: {} as Record<string, number> }]));
    d.luot.forEach(([id, ct, ngay, n, minh]) => { const x = dv.get(id); if (!x || !trong(ngay)) return; x.ct[ct] = (x.ct[ct] ?? 0) + n; x.tong += n; x.minh += minh; });
    d.bo_sung.forEach(([id, ngay, n]) => { const x = dv.get(id); if (x && trong(ngay)) x.bs += n; });
    let an = 0;
    d.nguoi.forEach(([id, ten, ngay, n, cuoi]) => {
      const x = dv.get(id); if (!x || !trong(ngay)) return;
      const k = ten ?? `#${an++}`; const c = x.nguoi.get(k); x.nguoi.set(k, { n: (c?.n ?? 0) + n, cuoi: c && c.cuoi > cuoi ? c.cuoi : cuoi });
      if (cuoi > x.cuoi) x.cuoi = cuoi;
    });
    dv.forEach((x) => { x.soNguoi = ten0(x.nguoi); });
    (d.da ?? []).forEach(([id, ct, n]) => { const x = dv.get(id); if (!x) return; x.daCt[ct] = n; if (CT_TINH(ct)) x.daTH += n; });
    return [...dv.values()];
  }, [dl.data, ky]);
  if (dl.loi) return <HopLoi loi={dl.loi} taiLai={dl.taiLai} />;
  if (!dl.data || !tinh) return <DangTai />;
  const d = dl.data;
  const cts = d.chi_tieu;
  const ctChi = cts.filter((c) => CT_TINH(c.ma));
  const SO_COT = ctChi.length + (congKhaiSo(khoa) ? 7 : 8);
  const congKhai = !!khoa;
  const tongLuot = tinh.reduce((a, x) => a + x.tong, 0);
  const coNhap = tinh.filter((x) => x.tong || x.bs).length;
  const tongBs = tinh.reduce((a, x) => a + x.bs, 0);
  const tongKhac = tinh.reduce((a, x) => a + x.tong - x.minh, 0);
  const soNd = cts.filter((c) => CT_TINH(c.ma)).length || 1;
  const pt = (da: number, phai: number) => (phai ? Math.min(100, (da / (phai * soNd)) * 100) : null);
  const nhanKy = { hn: `hôm nay ${nd(d.hom_nay)}`, hq: `hôm qua ${nd(cong(d.hom_nay, -1))}`, '7': '7 ngày gần nhất', tat: 'từ khi bắt đầu' }[ky];
  const gio = (iso: string) => new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

  return (
    <section className="overflow-hidden rounded-xl border border-vien bg-white">
      <div className="bg-gradient-to-r from-[#6E1212] to-[#B23A22] px-4 py-3 text-white">
        <div className="text-[0.9375rem] font-bold">Thống kê theo đơn vị nhập</div>
        <div className="text-xs text-[#F6DCD8]">Kết quả thực hiện: % công dân trong danh sách đơn vị phụ trách đã hoàn thành từng nội dung (lũy kế, gồm cả người đã có trên hệ thống và người đơn vị khác làm giúp); % chung = trung bình 3 nội dung. Hoạt động nhập: lượt tích do đơn vị nhập trong kỳ đang chọn.</div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-b border-vien px-4 py-2.5 text-[0.8125rem]">
        {([['hn', 'Hôm nay'], ['hq', 'Hôm qua'], ['7', '7 ngày'], ['tat', 'Tất cả']] as const).map(([k, t]) =>
          <button key={k} onClick={() => setKy(k)} className={cx('rounded-full border px-3 py-1 font-semibold', ky === k ? 'border-do bg-do text-white' : 'border-vien-2 bg-white text-mo')}>{t}</button>)}
        <button onClick={() => dl.taiLai()} className="ml-auto rounded-full border border-vien-2 px-3 py-1 text-mo">↻ Tải lại</button>
      </div>
      <div className="grid grid-cols-2 gap-px bg-vien lg:grid-cols-4">
        <div className="bg-[#F0FDF4] px-4 py-3"><div className="text-xs text-mo">Lượt tích {nhanKy}</div><b className="so text-[1.5rem] text-[#15803D]">{soVN(tongLuot)}</b></div>
        <div className="bg-[#EFF6FF] px-4 py-3"><div className="text-xs text-mo">Đơn vị đã nhập</div><b className="so text-[1.5rem] text-[#1D4ED8]">{coNhap}/{tinh.length}</b></div>
        <div className="bg-[#FFFBEB] px-4 py-3"><div className="text-xs text-mo">Làm cho đơn vị khác</div><b className="so text-[1.5rem] text-[#B45309]">{soVN(tongKhac)}</b> <span className="text-xs text-mo">lượt</span></div>
        <div className="bg-[#F5F3FF] px-4 py-3"><div className="text-xs text-mo">Công dân bổ sung</div><b className="so text-[1.5rem] text-[#7C3AED]">{soVN(tongBs)}</b> <span className="text-xs text-mo">người</span></div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-[0.8125rem]">
          <thead className="bg-nen-2 text-[0.6875rem] text-mo">
            <tr>
              <th rowSpan={2} className="px-3 py-1.5 text-left">Đơn vị</th>
              <th rowSpan={2} className="px-2 py-1.5 text-right" title="Số công dân trong danh sách đơn vị chịu trách nhiệm">Giao<br />(người)</th>
              <th colSpan={ctChi.length + 1} className="border-l border-vien px-2 py-1 text-center">Kết quả thực hiện (lũy kế, công dân đơn vị phụ trách)</th>
              <th colSpan={congKhai ? 3 : 4} className="border-l border-vien px-2 py-1 text-center">Hoạt động nhập · {nhanKy}</th>
              <th rowSpan={2} className="px-3 py-1.5 text-left">Lần nhập cuối</th>
            </tr>
            <tr>
              {ctChi.map((c, i) => <th key={c.ma} className={cx('px-2 py-1 text-right', i === 0 && 'border-l border-vien')}>{VT[c.ma] ?? c.ma}</th>)}
              <th className="w-[170px] px-2 py-1 text-left">% chỉ tiêu chung</th>
              <th className="border-l border-vien px-2 py-1 text-right" title="Số lượt tích do đơn vị nhập trong kỳ (mỗi công dân × mỗi nội dung = 1 lượt)">Lượt tích</th>
              <th className="px-2 py-1 text-right" title="Lượt tích cho công dân thuộc đơn vị khác (tính cho đơn vị đó)">Cho ĐV khác</th>
              <th className="px-2 py-1 text-right" title="Công dân ngoài danh sách do đơn vị thêm">Bổ sung</th>
              {!congKhai && <th className="px-2 py-1 text-right">Người nhập</th>}
            </tr>
          </thead>
          <tbody>
            {[1, 2, 3, 4].map((k) => {
              const xs = tinh.filter((x) => x.nhom === k).sort((a, b) => (pt(b.daTH, b.phai) ?? -1) - (pt(a.daTH, a.phai) ?? -1) || b.tong - a.tong);
              if (!xs.length) return null;
              const t = xs.reduce((a, x) => a + x.tong, 0), chua = xs.filter((x) => !x.tong && !x.bs).length;
              const giao = xs.reduce((a, x) => a + x.phai, 0);
              const pk = pt(xs.reduce((a, x) => a + x.daTH, 0), giao);
              return [
                <tr key={'k' + k} className="border-t-2 border-vien bg-[#FBF6EF] text-xs font-bold">
                  <td className="px-3 py-1.5" style={{ color: KHOI[k][1] }}>{KHOI[k][0]}{chua ? <div className="font-semibold text-nguy">{chua}/{xs.length} đơn vị chưa nhập</div> : <div className="font-semibold text-[#15803D]">tất cả đã nhập</div>}</td>
                  <td className="so px-2 py-1.5 text-right">{soVN(giao)}</td>
                  {ctChi.map((c, i) => { const p = pct(xs.reduce((a, x) => a + (x.daCt[c.ma] ?? 0), 0), giao); return <td key={c.ma} className={cx('so px-2 py-1.5 text-right', i === 0 && 'border-l border-vien')} style={{ color: p != null ? mauPt(p) : undefined }}>{p != null ? fp(p) : '—'}</td>; })}
                  <td className="so px-2 py-1.5" style={{ color: pk != null ? mauPt(pk) : undefined }}>{pk != null ? fp(pk) : '—'}</td>
                  <td className="so border-l border-vien px-2 py-1.5 text-right">{soVN(t)}</td>
                  <td className="so px-2 py-1.5 text-right">{soVN(xs.reduce((a, x) => a + x.tong - x.minh, 0))}</td>
                  <td className="so px-2 py-1.5 text-right">{soVN(xs.reduce((a, x) => a + x.bs, 0))}</td>
                  {!congKhai && <td />}<td />
                </tr>,
                ...xs.map((x) => {
                  const chuaNhap = !x.tong && !x.bs;
                  const p = pt(x.daTH, x.phai);
                  return [
                    <tr key={x.id} onClick={() => !congKhai && setMoRong(moRong === x.id ? null : x.id)} className={cx('border-t border-vien', !congKhai && 'cursor-pointer hover:bg-[#FBF8F4]')}>
                      <td className="px-3 py-1.5"><div className="font-semibold">{x.ten}</div>{chuaNhap && <div className="text-[10.5px] font-semibold text-nguy">Chưa nhập{ky === 'tat' ? '' : ' ' + nhanKy}</div>}</td>
                      <td className="so px-2 py-1.5 text-right">{x.phai ? soVN(x.phai) : <span className="text-[11px] text-mo">—</span>}</td>
                      {ctChi.map((c, i) => { const q = pct(x.daCt[c.ma] ?? 0, x.phai); return (
                        <td key={c.ma} className={cx('so px-2 py-1.5 text-right', i === 0 && 'border-l border-vien')} title={`${soVN(x.daCt[c.ma] ?? 0)}/${soVN(x.phai)} người`}>
                          {q == null ? <span className="text-mo">—</span> : <><b style={{ color: mauPt(q) }}>{fp(q)}</b><div className="text-[10px] text-mo">{soVN(x.daCt[c.ma] ?? 0)}{x.ct[c.ma] ? <span className="text-[#15803D]"> · +{x.ct[c.ma]}</span> : null}</div></>}
                        </td>); })}
                      <td className="px-2 py-1.5">{p == null ? <span className="text-[11px] text-mo">chưa giao danh sách</span> : (
                        <div className="flex items-center gap-2"><span className="h-2 flex-1 overflow-hidden rounded-full bg-[#EFE9E2]"><i className="block h-full rounded-full" style={{ width: `${p}%`, background: mauPt(p) }} /></span><b className="so w-12 text-right" style={{ color: mauPt(p) }}>{fp(p)}</b></div>)}</td>
                      <td className="so border-l border-vien px-2 py-1.5 text-right" title={cts.map((c) => `${VT[c.ma] ?? c.ma}: ${x.ct[c.ma] ?? 0}`).join(' · ')}>{x.tong ? <b className="text-[#15803D]">{soVN(x.tong)}</b> : <span className="text-mo">—</span>}</td>
                      <td className="so px-2 py-1.5 text-right">{x.tong - x.minh ? soVN(x.tong - x.minh) : '—'}</td>
                      <td className="so px-2 py-1.5 text-right">{x.bs ? soVN(x.bs) : '—'}</td>
                      {!congKhai && <td className="so px-2 py-1.5 text-right">{x.soNguoi || '—'}</td>}
                      <td className="whitespace-nowrap px-3 py-1.5 text-[11px] text-mo">{x.cuoi ? gio(x.cuoi) : '—'}</td>
                    </tr>,
                    moRong === x.id && <tr key={x.id + 'm'} className="bg-[#FBF8F4]"><td colSpan={SO_COT} className="px-4 py-2 text-[11.5px]">
                      {x.nguoi.size ? <div className="flex flex-wrap gap-x-4 gap-y-1">{[...x.nguoi].sort((a, b) => b[1].n - a[1].n).map(([ten, v]) => <span key={ten}><b>{ten}</b> · {soVN(v.n)} lượt · lần cuối {gio(v.cuoi)}</span>)}</div> : <span className="text-mo">Chưa có người nhập trong khoảng này.</span>}
                    </td></tr>,
                  ];
                }),
              ];
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
const ten0 = (m: Map<string, unknown>) => m.size;
const congKhaiSo = (k?: string) => !!k;
const pct = (a: number, b: number) => (b ? Math.min(100, (a / b) * 100) : null);
const fp = (p: number) => p.toFixed(1).replace('.', ',') + '%';
// Nội dung có chỉ tiêu (không tính Định danh số nhà — chưa giao số phải thực hiện)
const CT_TINH = (ma: string) => ma !== 'DDSN';
const mauPt = (t: number) => (t >= 100 ? '#15803D' : t >= 70 ? '#65A30D' : t >= 40 ? '#D97706' : '#DC2626');
