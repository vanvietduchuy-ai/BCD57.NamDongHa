// Trang "Tổng hợp các chỉ tiêu Đề án 06": dùng chung cho trang trong hệ thống và trang theo dõi nhanh.
import { useEffect, useMemo, useState } from 'react';
import { ngay as nd } from '../lib/dinhDang';
import { ptVN, soVN, tenNganCt, tenNganTo, VongTyLe } from './ChiTieuDA06';
import { cx } from './ui';

export type THCt = { ma: string; ten: string; nguong: number; nguong_toi_thieu?: number | null };
export type THTo = { ma: string; ten: string; thu_tu: number; vi_do?: number | null; kinh_do?: number | null };
export type THSo = { chi_tieu: string; ngay: string; to_dan_pho: string; mau_so: number; da_lam: number };
export type THTinh = { chi_tieu: string; ngay: string; mau_so: number | null; da_lam: number | null };
export type THVd = { chi_tieu: string; ngay: string; to_dan_pho: string; so_luong: number };
export type THGhi = { ngay: string; to_dan_pho: string; ghi_chu: string };
export type DuLieuTH = { dsCt: THCt[]; dsTo: THTo[]; soLieu: THSo[]; tinh: THTinh[]; vanDong: THVd[]; ghiChu: THGhi[] };

const MAU_CT = ['#8E1B22', '#1E6FC4', '#D97706', '#15803D', '#7C3AED', '#0E7490'];
const viecCan = (mau: number, da: number, muc: number) => Math.max(0, Math.ceil(mau * muc - da));

export default function TongHopDA06({ du, tieuDe = 'Tổng hợp kết quả các chỉ tiêu Đề án 06' }: { du: DuLieuTH; tieuDe?: string }) {
  const { dsCt, dsTo, soLieu, tinh, vanDong, ghiChu } = du;
  const cacNgay = useMemo(() => [...new Set([...tinh.map((x) => x.ngay), ...vanDong.map((x) => x.ngay), ...soLieu.map((x) => x.ngay)])].sort(), [tinh, vanDong, soLieu]);
  const [ngay, setNgay] = useState('');
  useEffect(() => { setNgay(cacNgay[cacNgay.length - 1] ?? ''); }, [cacNgay]);

  if (!cacNgay.length) return <div className="rounded-2xl border border-vien bg-white p-6 text-center text-sm text-mo">Chưa có số liệu tổng hợp. Dùng "Nhập từ file" để nạp file kết quả.</div>;
  if (!ngay) return null;

  // Số toàn phường của từng chỉ tiêu tại một ngày: ưu tiên số hệ thống, không có thì cộng theo tổ
  const toanPhuong = (ma: string, d: string) => {
    const t = tinh.find((x) => x.chi_tieu === ma && x.ngay === d);
    if (t?.mau_so && t.da_lam != null) return { mau: t.mau_so, da: t.da_lam, nguon: 'he_thong' as const };
    const s = soLieu.filter((x) => x.chi_tieu === ma && x.ngay === d);
    if (!s.length) return null;
    return { mau: s.reduce((a, x) => a + x.mau_so, 0), da: s.reduce((a, x) => a + x.da_lam, 0), nguon: 'to' as const };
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
  const ctVd = the.filter((t) => vdNgay.some((v) => v.chi_tieu === t.c.ma));
  const ghiNgay = new Map(ghiChu.filter((g) => g.ngay === dVd).map((g) => [g.to_dan_pho, g.ghi_chu]));
  const bangVd = dsTo.map((to) => {
    const theo: Record<string, number> = {};
    ctVd.forEach((t) => { theo[t.c.ma] = vdNgay.find((v) => v.chi_tieu === t.c.ma && v.to_dan_pho === to.ma)?.so_luong ?? 0; });
    return { to, theo, tong: Object.values(theo).reduce((a, b) => a + b, 0), ghi: ghiNgay.get(to.ma) ?? null };
  });
  const maxTong = Math.max(1, ...bangVd.map((x) => x.tong));
  const thieuBc = bangVd.filter((x) => x.ghi && /chưa có báo cáo/i.test(x.ghi));

  return (
    <div className="flex flex-col gap-4">
      {/* Hero */}
      <section className="noi-len-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#6E1212] via-[#8B1A1A] to-[#B23A22] p-5 text-white sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(232,178,58,.35),transparent_65%)]" />
        <div className="relative flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F0C9C4]">◉ Ban Chỉ đạo 57 · Phường Nam Đông Hà</div>
            <h2 className="m-0 mt-1.5 text-[1.375rem] font-extrabold leading-tight sm:text-[1.75rem]">{tieuDe}</h2>
          </div>
          <select value={ngay} onChange={(e) => setNgay(e.target.value)} className="min-h-10 rounded-xl border border-white/30 bg-white/15 px-3 text-sm font-semibold text-white [&>option]:text-den">
            {[...cacNgay].reverse().map((d) => <option key={d} value={d}>Ngày {nd(d)}</option>)}
          </select>
        </div>
        {/* Mỗi chỉ tiêu một thẻ: vòng tỷ lệ + số + thanh mức giao + số cần thêm (gộp khối "cần hoàn thành") */}
        <div className={cx('relative mt-5 grid gap-4', dsCt.length > 1 ? 'md:grid-cols-2 xl:grid-cols-3' : '')}>
          {the.filter((t) => t.nay && t.tl != null).map((t) => {
            const { mau, da } = t.nay!;
            const muc = t.c.nguong, toiThieu = t.c.nguong_toi_thieu ?? null, tl = t.tl!;
            const dat = tl >= muc * 100;
            const cacMuc = [...(toiThieu != null ? [[toiThieu, 'tối thiểu']] : []), [muc, 'chỉ tiêu'], ...(muc < 1 ? [[1, '']] : [])] as [number, string][];
            return (
              <div key={t.c.ma} className={cx('flex flex-col gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm', dsCt.length === 1 && 'sm:flex-row sm:items-center sm:gap-6')}>
                <div className="flex items-center gap-4">
                  <VongTyLe tl={tl} mau={dat ? '#86EFAC' : '#F5C542'} nen="rgba(255,255,255,.16)" co={dsCt.length === 1 ? 128 : 96} day={dsCt.length === 1 ? 14 : 11}>
                    <span className={cx('so font-extrabold leading-none', dsCt.length === 1 ? 'text-[1.5rem]' : 'text-[1.0625rem]')}>{ptVN(tl)}</span>
                  </VongTyLe>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1 text-[0.9375rem] font-bold leading-snug">{dsCt.length > 1 ? tenNganCt(t.c.ma, t.c.ten) : (t.nay!.nguon === 'he_thong' ? 'Toàn phường (hệ thống)' : 'Tổng các tổ dân phố')}</div>
                      <span className={cx('shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-bold', dat ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-white text-nguy')}>{dat ? 'Đạt' : 'Chưa đạt'}</span>
                    </div>
                    <div className="so mt-1 text-[0.875rem] text-[#F6DCD8]"><b className="text-white">{soVN(da)}</b> / {soVN(mau)}</div>
                    <div className="mt-0.5 text-[11px] text-[#F0C9C4]">Ngày {nd(t.dN!)}{t.tang != null && <b className={cx('ml-1.5', t.tang >= 0 ? 'text-[#BBF7D0]' : 'text-[#FECACA]')}>{t.tang >= 0 ? '▲' : '▼'} {soVN(Math.abs(t.tang))} so với {nd(t.dT!).slice(0, 5)}</b>}</div>
                  </div>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="relative h-2.5 rounded-full bg-white/15">
                    <div className="thanh-chay h-full rounded-full" style={{ width: `${Math.min(100, tl)}%`, background: dat ? '#86EFAC' : '#F5C542' }} />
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
          <h3 className="m-0 flex-1 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Kết quả vận động cộng dồn theo tổ dân phố{dVd ? ` · ${nd(dVd)}` : ''}</h3>
          <div className="flex flex-wrap gap-3 text-[11px] text-mo">{ctVd.map((t) => <span key={t.c.ma}><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: t.mauSac }} />{tenNganCt(t.c.ma, t.c.ten)}</span>)}</div>
        </div>
        {thieuBc.length > 0 && <div className="rounded-xl border border-[#FCA5A5] bg-nguy-nhat px-4 py-2.5 text-[0.8125rem] text-nguy"><b>{thieuBc.length}/{dsTo.length}</b> tổ chưa báo cáo đủ: {thieuBc.map((x) => tenNganTo(x.to.ten)).join(', ')}.</div>}
        <section className="overflow-hidden rounded-2xl border border-vien bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-[0.8125rem]">
              <thead className="bg-[#FAF5F4] text-left text-[0.75rem] text-mo"><tr>
                <th className="px-3 py-2.5 text-center">#</th><th className="px-3 py-2.5">Tổ dân phố</th>
                {ctVd.length > 1 && ctVd.map((t) => <th key={t.c.ma} className="px-3 py-2.5 text-right">{tenNganCt(t.c.ma, t.c.ten)}</th>)}
                <th className="w-[300px] px-3 py-2.5">{ctVd.length > 1 ? 'Tổng' : 'Kết quả vận động'}</th><th className="px-3 py-2.5">Ghi chú</th>
              </tr></thead>
              <tbody>
                {[...bangVd].sort((a, b) => b.tong - a.tong).map((x, i) => (
                  <tr key={x.to.ma} className="border-t border-vien">
                    <td className="px-3 py-2 text-center text-mo">{i + 1}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-bold text-do">{tenNganTo(x.to.ten)}</td>
                    {ctVd.length > 1 && ctVd.map((t) => <td key={t.c.ma} className="so px-3 py-2 text-right">{soVN(x.theo[t.c.ma] ?? 0)}</td>)}
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-[#F1ECEA]">
                          {ctVd.map((t) => <div key={t.c.ma} className="thanh-chay h-full" style={{ width: `${((x.theo[t.c.ma] ?? 0) / (maxTong)) * 100}%`, background: t.mauSac }} />)}
                        </div>
                        <b className="so w-12 text-right">{soVN(x.tong)}</b>
                      </div>
                    </td>
                    <td className={cx('min-w-[200px] px-3 py-2 text-xs', x.ghi && /chưa có báo cáo/i.test(x.ghi) ? 'font-semibold text-nguy' : 'text-mo')}>{x.ghi ?? ''}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-vien bg-[#FAF5F4] font-extrabold text-do">
                <td /><td className="px-3 py-2.5">Tổng cộng</td>
                {ctVd.length > 1 && ctVd.map((t) => <td key={t.c.ma} className="so px-3 py-2.5 text-right">{soVN(bangVd.reduce((a, x) => a + (x.theo[t.c.ma] ?? 0), 0))}</td>)}
                <td className="so px-3 py-2.5">{soVN(bangVd.reduce((a, x) => a + x.tong, 0))}</td><td />
              </tr></tfoot>
            </table>
          </div>
        </section>
      </>}

      {/* Tỷ lệ theo danh sách rà soát của tổ (chỉ khi xem 1 chỉ tiêu) */}
      {dsCt.length === 1 && (() => {
        const ma = dsCt[0].ma;
        const dRs = [...new Set(soLieu.filter((x) => x.chi_tieu === ma && x.ngay <= ngay).map((x) => x.ngay))].sort().pop();
        if (!dRs) return null;
        const theo = new Map(soLieu.filter((x) => x.chi_tieu === ma && x.ngay === dRs).map((x) => [x.to_dan_pho, x]));
        const dong = dsTo.map((to) => { const v = theo.get(to.ma); return { to, v, tl: v && v.mau_so ? (v.da_lam / v.mau_so) * 100 : null }; });
        const M = dong.reduce((a, x) => a + (x.v?.mau_so ?? 0), 0), D = dong.reduce((a, x) => a + (x.v?.da_lam ?? 0), 0);
        const TL = M ? (D / M) * 100 : 0, muc = dsCt[0].nguong * 100;
        const mau = (p: number) => (p >= muc ? 'bg-[#16A34A] text-[#15803D]' : p >= TL ? 'bg-[#D97706] text-[#B45309]' : 'bg-nguy text-nguy');
        return <>
          <div className="flex flex-wrap items-end gap-2">
            <h3 className="m-0 flex-1 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Tỷ lệ theo danh sách rà soát của tổ dân phố · {nd(dRs)}</h3>
            <span className="text-xs text-mo">Tính trên danh sách tổ rà soát, không phải số toàn phường trên hệ thống</span>
          </div>
          <section className="overflow-hidden rounded-2xl border border-vien bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-[0.8125rem]">
                <thead className="bg-[#FAF5F4] text-left text-[0.75rem] text-mo"><tr>
                  <th className="px-3 py-2.5 text-center">#</th><th className="px-3 py-2.5">Tổ dân phố</th><th className="px-3 py-2.5 text-right">Danh sách</th><th className="px-3 py-2.5 text-right">Đã thực hiện</th><th className="px-3 py-2.5 text-right">Chưa</th><th className="w-[260px] px-3 py-2.5">Tỷ lệ</th>
                </tr></thead>
                <tbody>
                  {[...dong].sort((a, b) => (b.tl ?? -1) - (a.tl ?? -1)).map((x, i) => (
                    <tr key={x.to.ma} className="border-t border-vien">
                      <td className="px-3 py-2 text-center text-mo">{i + 1}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-bold text-do">{tenNganTo(x.to.ten)}</td>
                      <td className="so px-3 py-2 text-right">{x.v ? soVN(x.v.mau_so) : '—'}</td>
                      <td className="so px-3 py-2 text-right">{x.v ? soVN(x.v.da_lam) : '—'}</td>
                      <td className="so px-3 py-2 text-right">{x.v ? soVN(Math.max(0, x.v.mau_so - x.v.da_lam)) : '—'}</td>
                      <td className="px-3 py-2">{x.tl != null ? <div className="flex items-center gap-2"><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#F1ECEA]"><div className={cx('thanh-chay h-full rounded-full', mau(x.tl).split(' ')[0])} style={{ width: `${Math.min(100, x.tl)}%` }} /></div><b className={cx('so w-14 text-right', mau(x.tl).split(' ')[1])}>{ptVN(x.tl)}</b></div> : <span className="text-xs text-mo">Chưa nhập</span>}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr className="border-t border-vien bg-[#FAF5F4] font-extrabold text-do">
                  <td /><td className="px-3 py-2.5">Tổng các tổ</td><td className="so px-3 py-2.5 text-right">{soVN(M)}</td><td className="so px-3 py-2.5 text-right">{soVN(D)}</td><td className="so px-3 py-2.5 text-right">{soVN(Math.max(0, M - D))}</td><td className="so px-3 py-2.5">{ptVN(TL)}</td>
                </tr></tfoot>
              </table>
            </div>
          </section>
        </>;
      })()}

      {/* Xu hướng toàn phường */}
      <XuHuongNhieu the={the.filter((t) => t.nay)} cacNgay={cacNgay} toanPhuong={toanPhuong} />
    </div>
  );
}

function XuHuongNhieu({ the, cacNgay, toanPhuong }: { the: { c: THCt; mauSac: string }[]; cacNgay: string[]; toanPhuong: (ma: string, d: string) => { mau: number; da: number } | null }) {
  const duong = the.map((t) => ({ ...t, diem: cacNgay.map((d) => { const v = toanPhuong(t.c.ma, d); return v && v.mau ? { d, tl: (v.da / v.mau) * 100 } : null; }).filter((x): x is { d: string; tl: number } => !!x) })).filter((x) => x.diem.length >= 2);
  if (!duong.length) return null;
  const ngayCo = [...new Set(duong.flatMap((x) => x.diem.map((p) => p.d)))].sort();
  const W = 1000, H = 230, L0 = 44, R = 70, T = 14, B = 30;
  const X = (d: string) => L0 + (ngayCo.length === 1 ? 0 : (ngayCo.indexOf(d) * (W - L0 - R)) / (ngayCo.length - 1));
  const Y = (v: number) => T + ((100 - v) * (H - T - B)) / 100;
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-vien bg-white p-4">
      <div className="flex flex-wrap items-center gap-3"><div className="flex-1 text-sm font-bold">Diễn biến tỷ lệ toàn phường</div>
        {duong.map((x) => <span key={x.c.ma} className="text-xs text-mo"><i className="mr-1 inline-block h-2 w-4 rounded-sm align-middle" style={{ background: x.mauSac }} />{tenNganCt(x.c.ma, x.c.ten)}</span>)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {[0, 25, 50, 75, 100].map((v) => <g key={v}><line x1={L0} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="#EDE9E1" /><text x={L0 - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#5B6170">{v}%</text></g>)}
        {duong.map((x) => <g key={x.c.ma}>
          <line x1={L0} x2={W - R} y1={Y(x.c.nguong * 100)} y2={Y(x.c.nguong * 100)} stroke={x.mauSac} strokeOpacity=".35" strokeDasharray="5 5" />
          <polyline fill="none" stroke={x.mauSac} strokeWidth="3" points={x.diem.map((p) => `${X(p.d)},${Y(p.tl)}`).join(' ')} />
          {x.diem.map((p) => <circle key={p.d} cx={X(p.d)} cy={Y(p.tl)} r="4" fill="#fff" stroke={x.mauSac} strokeWidth="2"><title>{`${nd(p.d)}: ${ptVN(p.tl, 2)}`}</title></circle>)}
          <text x={X(x.diem[x.diem.length - 1].d) + 8} y={Y(x.diem[x.diem.length - 1].tl) + 4} fontSize="12" fontWeight="700" fill={x.mauSac}>{ptVN(x.diem[x.diem.length - 1].tl)}</text>
        </g>)}
        {ngayCo.map((d) => <text key={d} x={X(d)} y={H - 8} textAnchor="middle" fontSize="11" fill="#5B6170">{nd(d).slice(0, 5)}</text>)}
      </svg>
    </section>
  );
}
