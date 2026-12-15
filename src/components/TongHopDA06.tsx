// Trang "Tổng hợp các chỉ tiêu Đề án 06": dùng chung cho trang trong hệ thống và trang theo dõi nhanh.
import { useEffect, useMemo, useState } from 'react';
import { ngay as nd } from '../lib/dinhDang';
import { BONG_3D, mauKetQua, ranh3D, thanh3D, ptVN, soVN, tachGhiChu, tenNganCt, tenNganTo, useBeRong, VongTyLe } from './ChiTieuDA06';
import { cx } from './ui';

export type THCt = { ma: string; ten: string; nguong: number; nguong_toi_thieu?: number | null };
export type THTo = { ma: string; ten: string; thu_tu: number; so_ho?: number | null; vi_do?: number | null; kinh_do?: number | null };
export type THTinh = { chi_tieu: string; ngay: string; mau_so: number | null; da_lam: number | null; vd_tang_ngay?: number | null };
export type THVd = { chi_tieu: string; ngay: string; to_dan_pho: string; so_luong: number };
export type THGhi = { ngay: string; to_dan_pho: string; ghi_chu: string };
export type THGiao = { chi_tieu: string; to_dan_pho: string; so_phai: number };
export type DuLieuTH = { dsCt: THCt[]; dsTo: THTo[]; tinh: THTinh[]; vanDong: THVd[]; ghiChu: THGhi[]; giao?: THGiao[] };

const MAU_CT = ['#8E1B22', '#1E6FC4', '#D97706', '#15803D', '#7C3AED', '#0E7490'];
const viecCan = (mau: number, da: number, muc: number) => Math.max(0, Math.ceil(mau * muc - da));

export default function TongHopDA06({ du, tieuDe = 'Tổng hợp kết quả các chỉ tiêu Đề án 06' }: { du: DuLieuTH; tieuDe?: string }) {
  const { dsCt, dsTo, tinh, vanDong, ghiChu } = du;
  const cacNgay = useMemo(() => [...new Set([...tinh.map((x) => x.ngay), ...vanDong.map((x) => x.ngay)])].sort(), [tinh, vanDong]);
  const [ngay, setNgay] = useState('');
  useEffect(() => { setNgay(cacNgay[cacNgay.length - 1] ?? ''); }, [cacNgay]);

  if (!cacNgay.length) return <div className="rounded-2xl border border-vien bg-white p-6 text-center text-sm text-mo">Chưa có số liệu tổng hợp. Dùng "Nhập từ file" để nạp file kết quả.</div>;
  if (!ngay) return null;

  // Số toàn phường của từng chỉ tiêu tại một ngày: số liệu hệ thống (nguồn duy nhất)
  const toanPhuong = (ma: string, d: string) => {
    const t = tinh.find((x) => x.chi_tieu === ma && x.ngay === d);
    return t?.mau_so && t.da_lam != null ? { mau: t.mau_so, da: t.da_lam } : null;
  };
  // Mỗi chỉ tiêu lấy số liệu mới nhất tính đến ngày đang xem (các chỉ tiêu có thể cập nhật lệch ngày)
  const ganNhat = (ma: string, toi: string, nghiem = false) => { const ds = cacNgay.filter((d) => (nghiem ? d < toi : d <= toi) && toanPhuong(ma, d)); return ds.length ? ds[ds.length - 1] : null; };
  const the = dsCt.map((c, i) => {
    const dN = ganNhat(c.ma, ngay);
    const nay = dN ? toanPhuong(c.ma, dN) : null;
    const dT = dN ? ganNhat(c.ma, dN, true) : null, truoc = dT ? toanPhuong(c.ma, dT) : null;
    const tl = nay && nay.mau ? (nay.da / nay.mau) * 100 : null;
    const tlT = truoc && truoc.mau ? (truoc.da / truoc.mau) * 100 : null;
    return { c, mauSac: MAU_CT[i % MAU_CT.length], dN, nay, tl, tang: nay && truoc ? nay.da - truoc.da : null, tangTl: tl != null && tlT != null ? tl - tlT : null, dT };
  }).filter((x) => x.nay || vanDong.some((v) => v.chi_tieu === x.c.ma && v.ngay <= ngay));

  // Vận động theo tổ: lần cập nhật gần nhất tính đến ngày đang xem
  const dVd = [...new Set(vanDong.map((v) => v.ngay))].filter((d) => d <= ngay).sort().pop() ?? null;
  const vdNgay = vanDong.filter((v) => v.ngay === dVd);
  const dVdT = [...new Set(vanDong.map((v) => v.ngay))].filter((d) => dVd != null && d < dVd).sort().pop() ?? null;
  const vdTruoc = vanDong.filter((v) => v.ngay === dVdT);
  const ctVd = the.filter((t) => vdNgay.some((v) => v.chi_tieu === t.c.ma));
  const ghiNgay = new Map(ghiChu.filter((g) => g.ngay === dVd).map((g) => [g.to_dan_pho, g.ghi_chu]));
  const bangVd = dsTo.map((to) => {
    const theo: Record<string, number> = {};
    ctVd.forEach((t) => { theo[t.c.ma] = vdNgay.find((v) => v.chi_tieu === t.c.ma && v.to_dan_pho === to.ma)?.so_luong ?? 0; });
    const tongTruoc = dVdT ? ctVd.reduce((a, t) => a + (vdTruoc.find((v) => v.chi_tieu === t.c.ma && v.to_dan_pho === to.ma)?.so_luong ?? 0), 0) : null;
    const tong = Object.values(theo).reduce((a, b) => a + b, 0);
    return { to, theo, tong, ngayTang: tongTruoc != null ? tong - tongTruoc : null, ghi: ghiNgay.get(to.ma) ?? null, ...tachGhiChu(ghiNgay.get(to.ma)) };
  });
  const maxTong = Math.max(1, ...bangVd.map((x) => x.tong));
  const thieuBc = bangVd.filter((x) => x.thieu > 0);
  const chipBc = (x: (typeof bangVd)[number]) => x.thieu
    ? <span className="inline-block whitespace-nowrap rounded-md bg-nguy-nhat px-1.5 py-0.5 text-[11px] font-bold text-nguy" title={x.ngayThieu ? `Chưa báo cáo ngày ${x.ngayThieu}` : undefined}>Thiếu {x.thieu} ngày</span>
    : <span className="inline-block whitespace-nowrap rounded-md bg-[#DCFCE7] px-1.5 py-0.5 text-[11px] font-bold text-[#15803D]">Đủ</span>;

  return (
    <div className="flex flex-col gap-4">
      {/* Hero */}
      <section className="noi-len-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#6E1212] via-[#8B1A1A] to-[#B23A22] p-5 text-white sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(232,178,58,.35),transparent_65%)]" />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F0C9C4]">◉ Ban Chỉ đạo 57 · Phường Nam Đông Hà</div>
            <h2 className="m-0 mt-1.5 text-[1.25rem] font-extrabold leading-tight sm:text-[1.75rem]">{tieuDe}</h2>
          </div>
          <select value={ngay} onChange={(e) => setNgay(e.target.value)} className="min-h-10 self-start rounded-xl border border-white/30 bg-white/15 px-3 text-sm font-semibold text-white [&>option]:text-den">
            {[...cacNgay].reverse().map((d) => <option key={d} value={d}>Ngày {nd(d)}</option>)}
          </select>
        </div>
        {/* Mỗi chỉ tiêu một thẻ: vòng tỷ lệ + số + thanh mức giao + số cần thêm (gộp khối "cần hoàn thành") */}
        <div className={cx('relative mt-5 grid gap-4', dsCt.length > 1 ? 'md:grid-cols-2 xl:grid-cols-3' : '')}>
          {the.filter((t) => t.nay && t.tl != null).map((t) => {
            const { mau, da } = t.nay!;
            const muc = t.c.nguong, toiThieu = t.c.nguong_toi_thieu ?? null, tl = t.tl!;
            const dat = tl >= muc * 100;
            const mk = mauKetQua(tl, muc * 100, toiThieu != null ? toiThieu * 100 : null);
            const cacMuc = [...(toiThieu != null ? [[toiThieu, 'tối thiểu']] : []), [muc, 'chỉ tiêu'], ...(muc < 1 ? [[1, '']] : [])] as [number, string][];
            return (
              <div key={t.c.ma} className={cx('flex flex-col gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm', dsCt.length === 1 && 'sm:flex-row sm:items-center sm:gap-6')}>
                <div className="flex items-center gap-4">
                  <VongTyLe tl={tl} mau={mk.chinh} mau2={mk.nhat} mau3={mk.dam} nen="rgba(255,255,255,.18)" mat={false} co={dsCt.length === 1 ? 128 : 96} day={dsCt.length === 1 ? 14 : 11}>
                    <span className={cx('so font-extrabold leading-none', dsCt.length === 1 ? 'text-[1.5rem]' : 'text-[1.0625rem]')}>{ptVN(tl)}</span>
                  </VongTyLe>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1 text-[0.9375rem] font-bold leading-snug">{dsCt.length > 1 ? tenNganCt(t.c.ma, t.c.ten) : 'Toàn phường (hệ thống)'}</div>
                      <span className="shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-bold shadow-sm" style={{ background: mk.nen, color: mk.dam }}>{dat ? 'Đạt' : mk.nhan}</span>
                    </div>
                    <div className="so mt-1 text-[0.875rem] text-[#F6DCD8]"><b className="text-white">{soVN(da)}</b> / {soVN(mau)}</div>
                    <div className="mt-0.5 text-[11px] text-[#F0C9C4]">Ngày {nd(t.dN!)}{t.tang != null && <b className={cx('ml-1.5', t.tang >= 0 ? 'text-[#BBF7D0]' : 'text-[#FECACA]')}>{t.tang >= 0 ? '▲' : '▼'} {soVN(Math.abs(t.tang))} so với {nd(t.dT!).slice(0, 5)}</b>}</div>
                  </div>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="relative h-3 rounded-full bg-white/15 shadow-[inset_0_2px_3px_rgba(0,0,0,.3)]">
                    <div className="thanh-chay h-full rounded-full" style={{ width: `${Math.min(100, tl)}%`, ...thanh3D(mk.nhat, mk.chinh, mk.dam) }} />
                    <span className="absolute -top-1 h-[18px] w-0.5 bg-white" style={{ left: `${muc * 100}%` }} title={`Chỉ tiêu ${ptVN(muc * 100, 0)}`} />
                    {toiThieu != null && <span className="absolute -top-1 h-[18px] border-l-2 border-dotted border-white/70" style={{ left: `${toiThieu * 100}%` }} title={`Tối thiểu ${ptVN(toiThieu * 100, 0)}`} />}
                  </div>
                  <div className="flex flex-col gap-0.5 text-[0.8125rem]">
                    {cacMuc.map(([m, nhan]) => {
                      const can = viecCan(mau, da, m);
                      return <div key={m} className="flex justify-between gap-2"><span className="text-[#F6DCD8]">Để đạt {ptVN(m * 100, 0)}{nhan ? ` (${nhan})` : ''}</span><b className={cx('so', can ? 'text-[#FFD56A]' : 'text-[#BBF7D0]')}>{can ? `cần thêm ${soVN(can)}` : 'đã đạt'}</b></div>;
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Vận động theo tổ */}
      {ctVd.length > 0 && <>
        <div className="flex flex-wrap items-end gap-2">
          <h3 className="m-0 flex-1 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Tổ dân phố báo cáo vận động (cộng dồn){dVd ? ` · ${nd(dVd)}` : ''}</h3>
          <div className="flex flex-wrap gap-3 text-[11px] text-mo">{ctVd.map((t) => <span key={t.c.ma}><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: t.mauSac }} />{tenNganCt(t.c.ma, t.c.ten)}</span>)}</div>
        </div>
        {thieuBc.length > 0 && <div className="rounded-xl border border-[#FCA5A5] bg-nguy-nhat px-4 py-2.5 text-[0.8125rem] text-nguy"><b>{thieuBc.length}/{dsTo.length}</b> tổ chưa báo cáo đủ: {thieuBc.map((x) => tenNganTo(x.to.ten)).join(', ')}.</div>}
        <section className="overflow-hidden rounded-2xl border border-vien bg-white">
          {/* Điện thoại: danh sách gọn */}
          <div className="divide-y divide-vien sm:hidden">
            {[...bangVd].sort((a, b) => b.tong - a.tong).map((x, i) => (
              <div key={x.to.ma} className="flex flex-col gap-1.5 px-3 py-2.5">
                <div className="flex items-center gap-2 text-[0.875rem]">
                  <span className="w-5 shrink-0 text-center text-xs font-semibold text-mo">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-bold text-do">{tenNganTo(x.to.ten)}</span>
                  <b className="so">{soVN(x.tong)}</b>
                  <span className={cx('so w-12 text-right text-xs font-semibold', x.ngayTang == null ? 'text-mo' : x.ngayTang > 0 ? 'text-[#1E9E5A]' : 'text-nguy')}>{x.ngayTang == null ? '' : (x.ngayTang > 0 ? '+' : '') + soVN(x.ngayTang)}</span>
                </div>
                <div className="ml-7 flex h-3 overflow-hidden rounded-full" style={ranh3D}>{ctVd.map((t) => <div key={t.c.ma} className="thanh-chay h-full" style={{ width: `${((x.theo[t.c.ma] ?? 0) / maxTong) * 100}%`, background: `${BONG_3D}, ${t.mauSac}` }} />)}</div>
                {ctVd.length > 1 && <div className="ml-7 flex flex-wrap gap-x-3 text-[11px] text-mo">{ctVd.map((t) => <span key={t.c.ma}><i className="mr-1 inline-block h-2 w-2 rounded-sm align-middle" style={{ background: t.mauSac }} />{soVN(x.theo[t.c.ma] ?? 0)}</span>)}</div>}
                <div className="ml-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mo">
                  {chipBc(x)}
                </div>
                {(x.ngayThieu || x.khac) && <div className="ml-7 text-xs text-mo">{x.ngayThieu && <span className="text-nguy">Chưa báo cáo ngày {x.ngayThieu}</span>}{x.ngayThieu && x.khac ? ' · ' : ''}{x.khac}</div>}
              </div>
            ))}
            <div className="flex items-center gap-2 bg-[#FAF5F4] px-3 py-2.5 text-[0.875rem] font-extrabold text-do"><span className="flex-1 pl-7">Tổng cộng</span><span className="so">{soVN(bangVd.reduce((a, x) => a + x.tong, 0))}</span></div>
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[860px] text-[0.8125rem]">
              <thead className="bg-[#FAF5F4] text-left text-[0.75rem] text-mo"><tr>
                <th className="px-2.5 py-2.5 text-center">#</th><th className="px-2.5 py-2.5">Tổ dân phố</th>
                {ctVd.length > 1 && ctVd.map((t) => <th key={t.c.ma} className="px-2.5 py-2.5 text-right">{tenNganCt(t.c.ma, t.c.ten)}</th>)}
                <th className="w-[220px] px-2.5 py-2.5">{ctVd.length > 1 ? 'Tổng' : 'Kết quả vận động'}</th><th className="px-2.5 py-2.5 text-right">Trong ngày</th>
                <th className="px-2.5 py-2.5 text-center">Báo cáo</th><th className="px-2.5 py-2.5">Ghi chú</th>
              </tr></thead>
              <tbody>
                {[...bangVd].sort((a, b) => b.tong - a.tong).map((x, i) => (
                  <tr key={x.to.ma} className="border-t border-vien">
                    <td className="px-2.5 py-2 text-center text-mo">{i + 1}</td>
                    <td className="whitespace-nowrap px-2.5 py-2 font-bold text-do">{tenNganTo(x.to.ten)}</td>
                    {ctVd.length > 1 && ctVd.map((t) => <td key={t.c.ma} className="so px-2.5 py-2 text-right">{soVN(x.theo[t.c.ma] ?? 0)}</td>)}
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-3 flex-1 overflow-hidden rounded-full" style={ranh3D}>
                          {ctVd.map((t) => <div key={t.c.ma} className="thanh-chay h-full" style={{ width: `${((x.theo[t.c.ma] ?? 0) / (maxTong)) * 100}%`, background: `${BONG_3D}, ${t.mauSac}` }} />)}
                        </div>
                        <b className="so w-12 text-right">{soVN(x.tong)}</b>
                      </div>
                    </td>
                    <td className={cx('so px-3 py-2 text-right font-semibold', x.ngayTang == null ? 'text-mo' : x.ngayTang > 0 ? 'text-[#1E9E5A]' : 'text-nguy')}>{x.ngayTang == null ? '—' : (x.ngayTang > 0 ? '+' : '') + soVN(x.ngayTang)}</td>
                    <td className="px-2.5 py-2 text-center">{chipBc(x)}</td>
                    <td className="min-w-[170px] px-2.5 py-2 text-xs text-mo">{x.ngayThieu && <div className="text-nguy">Chưa BC ngày {x.ngayThieu}</div>}{x.khac}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-vien bg-[#FAF5F4] font-extrabold text-do">
                <td /><td className="px-2.5 py-2.5">Tổng cộng</td>
                {ctVd.length > 1 && ctVd.map((t) => <td key={t.c.ma} className="so px-3 py-2.5 text-right">{soVN(bangVd.reduce((a, x) => a + (x.theo[t.c.ma] ?? 0), 0))}</td>)}
                <td className="so px-3 py-2.5">{soVN(bangVd.reduce((a, x) => a + x.tong, 0))}</td>
                <td className="so px-3 py-2.5 text-right">{(() => { const t = ctVd.reduce((a, c) => a + (tinh.find((x) => x.chi_tieu === c.c.ma && x.ngay === dVd)?.vd_tang_ngay ?? NaN), 0); return Number.isFinite(t) ? '+' + soVN(t) : dVdT ? '+' + soVN(bangVd.reduce((a, x) => a + (x.ngayTang ?? 0), 0)) : '—'; })()}</td>
                <td className="px-2.5 py-2.5 text-center text-xs">{bangVd.length - thieuBc.length}/{bangVd.length} đủ</td><td />
              </tr></tfoot>
            </table>
          </div>
        </section>
      </>}

      {/* Xu hướng toàn phường */}
      <XuHuongNhieu the={the.filter((t) => t.nay)} cacNgay={cacNgay} toanPhuong={toanPhuong} />
    </div>
  );
}

function XuHuongNhieu({ the, cacNgay, toanPhuong }: { the: { c: THCt; mauSac: string }[]; cacNgay: string[]; toanPhuong: (ma: string, d: string) => { mau: number; da: number } | null }) {
  const [ref, rong] = useBeRong<HTMLDivElement>(1000);
  const duong = the.map((t) => ({ ...t, diem: cacNgay.map((d) => { const v = toanPhuong(t.c.ma, d); return v && v.mau ? { d, tl: (v.da / v.mau) * 100 } : null; }).filter((x): x is { d: string; tl: number } => !!x) })).filter((x) => x.diem.length >= 2);
  if (!duong.length) return <div ref={ref} />;
  const ngayCo = [...new Set(duong.flatMap((x) => x.diem.map((p) => p.d)))].sort();
  const W = Math.max(280, rong), H = W < 500 ? 200 : 230, L0 = 38, R = 52, T = 14, B = 26;
  const X = (d: string) => L0 + (ngayCo.length === 1 ? 0 : (ngayCo.indexOf(d) * (W - L0 - R)) / (ngayCo.length - 1));
  const Y = (v: number) => T + ((100 - v) * (H - T - B)) / 100;
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-vien bg-white p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><div className="w-full text-sm font-bold sm:w-auto sm:flex-1">Diễn biến tỷ lệ toàn phường</div>
        {duong.map((x) => <span key={x.c.ma} className="text-xs text-mo"><i className="mr-1 inline-block h-2 w-4 rounded-sm align-middle" style={{ background: x.mauSac }} />{tenNganCt(x.c.ma, x.c.ten)}</span>)}</div>
      <div ref={ref} className="w-full"><svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full">
        {[0, 25, 50, 75, 100].map((v) => <g key={v}><line x1={L0} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="#EDE9E1" /><text x={L0 - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#5B6170">{v}%</text></g>)}
        {duong.map((x) => <g key={x.c.ma}>
          <line x1={L0} x2={W - R} y1={Y(x.c.nguong * 100)} y2={Y(x.c.nguong * 100)} stroke={x.mauSac} strokeOpacity=".35" strokeDasharray="5 5" />
          <polyline fill="none" stroke={x.mauSac} strokeOpacity=".45" strokeWidth="4" strokeLinejoin="round" transform="translate(0 3)" points={x.diem.map((p) => `${X(p.d)},${Y(p.tl)}`).join(' ')} />
          <polyline fill="none" stroke={x.mauSac} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" style={{ filter: `drop-shadow(0 3px 4px ${x.mauSac}66)` }} points={x.diem.map((p) => `${X(p.d)},${Y(p.tl)}`).join(' ')} />
          <polyline fill="none" stroke="rgba(255,255,255,.5)" strokeWidth="1.2" strokeLinejoin="round" transform="translate(0 -1)" points={x.diem.map((p) => `${X(p.d)},${Y(p.tl)}`).join(' ')} />
          {x.diem.map((p) => <circle key={p.d} cx={X(p.d)} cy={Y(p.tl)} r="4" fill="#fff" stroke={x.mauSac} strokeWidth="2"><title>{`${nd(p.d)}: ${ptVN(p.tl, 2)}`}</title></circle>)}
          <text x={X(x.diem[x.diem.length - 1].d) + 8} y={Y(x.diem[x.diem.length - 1].tl) + 4} fontSize="12" fontWeight="700" fill={x.mauSac}>{ptVN(x.diem[x.diem.length - 1].tl)}</text>
        </g>)}
        {ngayCo.filter((_, i) => i % Math.ceil(ngayCo.length / Math.max(3, Math.floor(W / 70))) === 0 || i === ngayCo.length - 1).map((d) => <text key={d} x={X(d)} y={H - 8} textAnchor="middle" fontSize="11" fill="#5B6170">{nd(d).slice(0, 5)}</text>)}
      </svg></div>
    </section>
  );
}
