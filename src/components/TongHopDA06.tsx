// Trang "Tổng hợp các chỉ tiêu Đề án 06": dùng chung cho trang trong hệ thống và trang theo dõi nhanh.
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ngay as nd } from '../lib/dinhDang';
import { mucMau, ptVN, soVN, tenNganTo, VongTyLe } from './ChiTieuDA06';
import { cx, DangTai } from './ui';
import type { DiemBanDo } from './BanDoTdp';

const BanDoTdp = lazy(() => import('./BanDoTdp'));

export type THCt = { ma: string; ten: string; nguong: number; nguong_toi_thieu?: number | null };
export type THTo = { ma: string; ten: string; thu_tu: number; vi_do?: number | null; kinh_do?: number | null };
export type THSo = { chi_tieu: string; ngay: string; to_dan_pho: string; mau_so: number; da_lam: number };
export type THTinh = { chi_tieu: string; ngay: string; mau_so: number | null; da_lam: number | null };
export type THVd = { chi_tieu: string; ngay: string; to_dan_pho: string; so_luong: number };
export type THGhi = { ngay: string; to_dan_pho: string; ghi_chu: string };
export type DuLieuTH = { dsCt: THCt[]; dsTo: THTo[]; soLieu: THSo[]; tinh: THTinh[]; vanDong: THVd[]; ghiChu: THGhi[] };

const MAU_CT = ['#8E1B22', '#1E6FC4', '#D97706', '#15803D', '#7C3AED', '#0E7490'];
const tenGon = (t: string) => t.replace(/^Tích hợp /, '').replace(/^Cài đặt, đăng ký /, '').replace(/^./, (x) => x.toUpperCase());
const viecCan = (mau: number, da: number, muc: number) => Math.max(0, Math.ceil(mau * muc - da));

export default function TongHopDA06({ du, suaBanDo = false, luuViTri }: { du: DuLieuTH; suaBanDo?: boolean; luuViTri?: (ma: string, viDo: number, kinhDo: number) => Promise<void> }) {
  const { dsCt, dsTo, soLieu, tinh, vanDong, ghiChu } = du;
  const cacNgay = useMemo(() => [...new Set([...tinh.map((x) => x.ngay), ...vanDong.map((x) => x.ngay), ...soLieu.map((x) => x.ngay)])].sort(), [tinh, vanDong, soLieu]);
  const [ngay, setNgay] = useState('');
  useEffect(() => { setNgay(cacNgay[cacNgay.length - 1] ?? ''); }, [cacNgay]);
  const [lopBd, setLopBd] = useState('van_dong');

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

  // Lớp bản đồ
  const ngaySo = (ma: string) => [...new Set(soLieu.filter((x) => x.chi_tieu === ma && x.ngay <= ngay).map((x) => x.ngay))].sort().pop() ?? null;
  const ctTyLe = the.filter((t) => ngaySo(t.c.ma));
  const cacLop = [...(ctVd.length ? [{ k: 'van_dong', ten: 'Kết quả vận động (tổng)' }] : []), ...ctVd.map((t) => ({ k: 'vd:' + t.c.ma, ten: `Vận động · ${tenGon(t.c.ten)}` })), ...ctTyLe.map((t) => ({ k: 'tl:' + t.c.ma, ten: `Tỷ lệ · ${tenGon(t.c.ten)}` }))];
  const lop = cacLop.find((l) => l.k === lopBd) ?? cacLop[0];
  const diem: DiemBanDo[] = dsTo.map((to) => {
    const ten = tenNganTo(to.ten);
    const base = { ma: to.ma, ten, viDo: to.vi_do ?? null, kinhDo: to.kinh_do ?? null };
    if (!lop) return { ...base, mau: '#9CA3AF', nhan: '', co: 22, chiTiet: ten };
    if (lop.k.startsWith('tl:')) {
      const ma = lop.k.slice(3), dS = ngaySo(ma), s = soLieu.find((x) => x.chi_tieu === ma && x.ngay === dS && x.to_dan_pho === to.ma);
      const c = dsCt.find((x) => x.ma === ma)!, tp = dS ? toanPhuong(ma, dS) : null;
      if (!s || !s.mau_so) return { ...base, mau: '#9CA3AF', nhan: '—', co: 30, chiTiet: `${ten}\nChưa có số liệu` };
      const v = (s.da_lam / s.mau_so) * 100;
      return { ...base, mau: mucMau(v, c.nguong * 100, tp && tp.mau ? (tp.da / tp.mau) * 100 : 0).hex, nhan: Math.round(v) + '%', co: 38, chiTiet: `${ten}\n${tenGon(c.ten)}: ${soVN(s.da_lam)}/${soVN(s.mau_so)} (${ptVN(v)})` };
    }
    const dong = bangVd.find((x) => x.to.ma === to.ma)!;
    const v = lop.k === 'van_dong' ? dong.tong : dong.theo[lop.k.slice(3)] ?? 0;
    const mx = lop.k === 'van_dong' ? maxTong : Math.max(1, ...bangVd.map((x) => x.theo[lop.k.slice(3)] ?? 0));
    const ti = v / mx;
    const mau = ti >= 0.66 ? '#16A34A' : ti >= 0.33 ? '#D97706' : '#B91C1C';
    return { ...base, mau, nhan: soVN(v), co: 26 + ti * 26, chiTiet: `${ten}\n${ctVd.map((t) => `${tenGon(t.c.ten)}: ${soVN(dong.theo[t.c.ma] ?? 0)}`).join('\n')}${dong.ghi ? `\nGhi chú: ${dong.ghi}` : ''}` };
  });

  return (
    <div className="flex flex-col gap-4">
      {/* Hero */}
      <section className="noi-len-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#6E1212] via-[#8B1A1A] to-[#B23A22] p-5 text-white sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(232,178,58,.35),transparent_65%)]" />
        <div className="relative flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F0C9C4]">◉ Ban Chỉ đạo 57 · Phường Nam Đông Hà</div>
            <h2 className="m-0 mt-1.5 text-[1.375rem] font-extrabold leading-tight sm:text-[1.75rem]">Tổng hợp kết quả các chỉ tiêu Đề án 06</h2>
          </div>
          <select value={ngay} onChange={(e) => setNgay(e.target.value)} className="min-h-10 rounded-xl border border-white/30 bg-white/15 px-3 text-sm font-semibold text-white [&>option]:text-den">
            {[...cacNgay].reverse().map((d) => <option key={d} value={d}>Ngày {nd(d)}</option>)}
          </select>
        </div>
        <div className="relative mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {the.filter((t) => t.tl != null).map((t) => {
            const muc = t.c.nguong * 100;
            return (
              <div key={t.c.ma} className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                <VongTyLe tl={t.tl!} mau={t.tl! >= muc ? '#86EFAC' : '#F5C542'} nen="rgba(255,255,255,.16)" co={104} day={12}>
                  <span className="so text-[1.125rem] font-extrabold leading-none">{ptVN(t.tl!)}</span>
                </VongTyLe>
                <div className="min-w-0 flex-1">
                  <div className="text-[0.875rem] font-bold leading-snug">{tenGon(t.c.ten)}</div>
                  <div className="so mt-0.5 text-xs text-[#F6DCD8]">{soVN(t.nay!.da)} / {soVN(t.nay!.mau)}</div>
                  <div className="mt-1 text-xs">Chỉ tiêu <b className="text-[#FFD56A]">{ptVN(muc, 0)}</b>{t.c.nguong_toi_thieu ? <> · tối thiểu <b className="text-[#FFD56A]">{ptVN(t.c.nguong_toi_thieu * 100, 0)}</b></> : null}</div>
                  {t.dN && t.dN !== ngay && <div className="mt-0.5 text-[11px] text-[#F0C9C4]">Số liệu ngày {nd(t.dN)}</div>}
                  {t.tang != null && <div className={cx('mt-0.5 text-xs font-bold', t.tang >= 0 ? 'text-[#BBF7D0]' : 'text-[#FECACA]')}>{t.tang >= 0 ? '▲' : '▼'} {soVN(Math.abs(t.tang))} so với {nd(t.dT!)}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Cần hoàn thành */}
      {the.some((t) => t.nay) && <>
        <h3 className="m-0 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Các chỉ tiêu cần hoàn thành</h3>
        <div className="xep-hang grid gap-3 lg:grid-cols-3">
          {the.filter((t) => t.nay).map((t) => {
            const { mau, da } = t.nay!;
            const muc = t.c.nguong, toiThieu = t.c.nguong_toi_thieu ?? null, tl = t.tl ?? 0;
            const dat = tl >= muc * 100;
            return (
              <div key={t.c.ma} className="the-noi flex flex-col gap-2.5 rounded-2xl border border-vien bg-white p-4">
                <div className="flex items-start gap-2">
                  <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: t.mauSac }} />
                  <div className="min-w-0 flex-1 text-[0.9375rem] font-bold leading-snug">{tenGon(t.c.ten)}</div>
                  <span className={cx('rounded-lg px-2 py-0.5 text-[11px] font-bold', dat ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-nguy-nhat text-nguy')}>{dat ? 'Đạt' : 'Chưa đạt'}</span>
                </div>
                <div className="flex items-end gap-2"><span className="so text-[1.75rem] font-extrabold leading-none" style={{ color: t.mauSac }}>{ptVN(tl, 2)}</span><span className="so pb-0.5 text-sm text-mo">{soVN(da)}/{soVN(mau)}</span></div>
                <div className="relative h-3 rounded-full bg-[#F1ECEA]">
                  <div className="thanh-chay h-full rounded-full" style={{ width: `${Math.min(100, tl)}%`, background: t.mauSac }} />
                  <span className="absolute -top-1 h-5 w-0.5 bg-den" style={{ left: `${muc * 100}%` }} title={`Chỉ tiêu ${ptVN(muc * 100, 0)}`} />
                  {toiThieu != null && <span className="absolute -top-1 h-5 border-l-2 border-dotted border-mo" style={{ left: `${toiThieu * 100}%` }} title={`Tối thiểu ${ptVN(toiThieu * 100, 0)}`} />}
                </div>
                <div className="flex flex-col gap-1 text-[0.8125rem]">
                  {[...(toiThieu != null ? [[toiThieu, 'tối thiểu']] : []), [muc, 'chỉ tiêu'], ...(muc < 1 ? [[1, '']] : [])].map(([m, nhan]) => {
                    const can = viecCan(mau, da, m as number);
                    return <div key={String(m)} className="flex justify-between gap-2"><span className="text-mo">Để đạt {ptVN((m as number) * 100, 0)}{nhan ? ` (${nhan})` : ''}</span><b className={cx('so', can ? 'text-nguy' : 'text-[#15803D]')}>{can ? `cần thêm ${soVN(can)}` : 'đã đạt'}</b></div>;
                  })}
                </div>
                {t.tang != null && <div className="border-t border-vien pt-2 text-xs text-mo">{t.dN ? `Ngày ${nd(t.dN)} · ` : ''}Tăng <b className="text-den">{soVN(t.tang)}</b> so với {nd(t.dT!)}{t.tangTl != null && <> ({t.tangTl >= 0 ? '+' : ''}{t.tangTl.toFixed(2).replace('.', ',')} điểm %)</>} · nguồn {t.nay!.nguon === 'he_thong' ? 'hệ thống' : 'cộng các tổ'}</div>}
              </div>
            );
          })}
        </div>
      </>}

      {/* Bản đồ */}
      <div className="flex flex-wrap items-end gap-2">
        <h3 className="m-0 flex-1 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Bản đồ {dsTo.length} tổ dân phố</h3>
        {cacLop.length > 1 && <select value={lop?.k} onChange={(e) => setLopBd(e.target.value)} className="min-h-9 rounded-xl border border-vien-2 bg-white px-3 text-[0.8125rem] font-semibold">{cacLop.map((l) => <option key={l.k} value={l.k}>{l.ten}</option>)}</select>}
      </div>
      <Suspense fallback={<div className="h-[460px] rounded-2xl border border-vien bg-white"><DangTai chu="Đang tải bản đồ…" /></div>}>
        <BanDoTdp diem={diem} suaDuoc={suaBanDo} luuViTri={luuViTri} />
      </Suspense>
      <div className="flex flex-wrap gap-3 text-[11px] text-mo">
        {lop?.k.startsWith('tl:') ? <>
          <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#16A34A] align-middle" />Đạt chỉ tiêu</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#D97706] align-middle" />Từ TB phường</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#B91C1C] align-middle" />Dưới TB phường</span>
        </> : <>
          <span>Chấm càng lớn, kết quả vận động càng nhiều ·</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#16A34A] align-middle" />Nhóm cao</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#D97706] align-middle" />Trung bình</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#B91C1C] align-middle" />Nhóm thấp</span>
        </>}
      </div>

      {/* Vận động theo tổ */}
      {ctVd.length > 0 && <>
        <div className="flex flex-wrap items-end gap-2">
          <h3 className="m-0 flex-1 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Kết quả vận động cộng dồn theo tổ dân phố{dVd ? ` · ${nd(dVd)}` : ''}</h3>
          <div className="flex flex-wrap gap-3 text-[11px] text-mo">{ctVd.map((t) => <span key={t.c.ma}><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: t.mauSac }} />{tenGon(t.c.ten)}</span>)}</div>
        </div>
        {thieuBc.length > 0 && <div className="rounded-xl border border-[#FCA5A5] bg-nguy-nhat px-4 py-2.5 text-[0.8125rem] text-nguy"><b>{thieuBc.length}/{dsTo.length}</b> tổ chưa báo cáo đủ: {thieuBc.map((x) => tenNganTo(x.to.ten)).join(', ')}.</div>}
        <section className="overflow-hidden rounded-2xl border border-vien bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-[0.8125rem]">
              <thead className="bg-[#FAF5F4] text-left text-[0.75rem] text-mo"><tr>
                <th className="px-3 py-2.5 text-center">#</th><th className="px-3 py-2.5">Tổ dân phố</th>
                {ctVd.map((t) => <th key={t.c.ma} className="px-3 py-2.5 text-right">{tenGon(t.c.ten)}</th>)}
                <th className="w-[240px] px-3 py-2.5">Tổng</th><th className="px-3 py-2.5">Ghi chú</th>
              </tr></thead>
              <tbody>
                {[...bangVd].sort((a, b) => b.tong - a.tong).map((x, i) => (
                  <tr key={x.to.ma} className="border-t border-vien">
                    <td className="px-3 py-2 text-center text-mo">{i + 1}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-bold text-do">{tenNganTo(x.to.ten)}</td>
                    {ctVd.map((t) => <td key={t.c.ma} className="so px-3 py-2 text-right">{soVN(x.theo[t.c.ma] ?? 0)}</td>)}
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
                {ctVd.map((t) => <td key={t.c.ma} className="so px-3 py-2.5 text-right">{soVN(bangVd.reduce((a, x) => a + (x.theo[t.c.ma] ?? 0), 0))}</td>)}
                <td className="so px-3 py-2.5">{soVN(bangVd.reduce((a, x) => a + x.tong, 0))}</td><td />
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
  const duong = the.map((t) => ({ ...t, diem: cacNgay.map((d) => { const v = toanPhuong(t.c.ma, d); return v && v.mau ? { d, tl: (v.da / v.mau) * 100 } : null; }).filter((x): x is { d: string; tl: number } => !!x) })).filter((x) => x.diem.length >= 2);
  if (!duong.length) return null;
  const ngayCo = [...new Set(duong.flatMap((x) => x.diem.map((p) => p.d)))].sort();
  const W = 1000, H = 230, L0 = 44, R = 70, T = 14, B = 30;
  const X = (d: string) => L0 + (ngayCo.length === 1 ? 0 : (ngayCo.indexOf(d) * (W - L0 - R)) / (ngayCo.length - 1));
  const Y = (v: number) => T + ((100 - v) * (H - T - B)) / 100;
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-vien bg-white p-4">
      <div className="flex flex-wrap items-center gap-3"><div className="flex-1 text-sm font-bold">Diễn biến tỷ lệ toàn phường</div>
        {duong.map((x) => <span key={x.c.ma} className="text-xs text-mo"><i className="mr-1 inline-block h-2 w-4 rounded-sm align-middle" style={{ background: x.mauSac }} />{tenGon(x.c.ten)}</span>)}</div>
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
