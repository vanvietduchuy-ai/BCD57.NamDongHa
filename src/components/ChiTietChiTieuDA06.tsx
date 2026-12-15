// Thẻ một chỉ tiêu Đề án 06 — bố cục theo bản demo đã duyệt + biểu đồ kiểu trang theo dõi của tỉnh.
// Mọi số liệu tự tính từ: số toàn phường trên hệ thống (theo ngày), kết quả vận động cộng dồn của tổ, danh sách rà soát của tổ.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, Hourglass, Target, TrendingUp, Users } from 'lucide-react';
import { ngay as nd } from '../lib/dinhDang';
import { ptVN, soVN, tenNganTo, VongTyLe } from './ChiTieuDA06';
import { cx } from './ui';
import type { DuLieuTH } from './TongHopDA06';

const MAU = { do: '#8B1A1A', xanh: '#1E9E5A', cam: '#D9822B', duong: '#2E6FC4', vang: '#B98A12', nhat: '#F0C98A' };
const HUY = ['#D4A017', '#9AA3AD', '#B5733A'];
const canThem = (mau: number, da: number, muc: number) => Math.max(0, Math.ceil(mau * muc - da));
const dau = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + soVN(Math.abs(n));

export default function ChiTietChiTieuDA06({ du }: { du: DuLieuTH }) {
  const { dsCt, dsTo, soLieu, tinh, vanDong, ghiChu } = du;
  const c = dsCt[0];
  const cacNgay = useMemo(() => [...new Set([...tinh.map((x) => x.ngay), ...vanDong.map((x) => x.ngay), ...soLieu.map((x) => x.ngay)])].sort(), [tinh, vanDong, soLieu]);
  const [ngay, setNgay] = useState('');
  useEffect(() => { setNgay(cacNgay[cacNgay.length - 1] ?? ''); }, [cacNgay]);
  if (!cacNgay.length) return <div className="rounded-2xl border border-vien bg-white p-6 text-center text-sm text-mo">Chưa có số liệu cho chỉ tiêu này.</div>;
  if (!ngay) return null;

  const muc = c.nguong, toiThieu = c.nguong_toi_thieu ?? null;
  const ganNhat = <T extends { ngay: string }>(ds: T[], toi: string, nghiem = false) => [...new Set(ds.map((x) => x.ngay))].filter((d) => (nghiem ? d < toi : d <= toi)).sort().pop() ?? null;

  // --- Số toàn phường: hệ thống; không có thì cộng danh sách rà soát của tổ
  const heThong = tinh.filter((x) => x.mau_so && x.da_lam != null);
  const raSoatTong = (d: string) => { const s = soLieu.filter((x) => x.ngay === d); return s.length ? { mau: s.reduce((a, x) => a + x.mau_so, 0), da: s.reduce((a, x) => a + x.da_lam, 0) } : null; };
  const dN = ganNhat(heThong, ngay) ?? ganNhat(soLieu, ngay);
  const tp = (d: string | null) => { if (!d) return null; const h = heThong.find((x) => x.ngay === d); return h ? { mau: h.mau_so!, da: h.da_lam! } : raSoatTong(d); };
  const nay = tp(dN);
  const dT = dN ? (heThong.some((x) => x.ngay === dN) ? ganNhat(heThong, dN, true) : ganNhat(soLieu, dN, true)) : null;
  const truoc = tp(dT);
  const nguon = dN && heThong.some((x) => x.ngay === dN) ? 'hệ thống' : 'tổng danh sách rà soát của tổ';
  const M = nay?.mau ?? 0, D = nay?.da ?? 0, TL = M ? (D / M) * 100 : 0;
  const tang = nay && truoc ? D - truoc.da : null;
  const tangTl = nay && truoc && truoc.mau ? TL - (truoc.da / truoc.mau) * 100 : null;

  // Chuỗi theo ngày (toàn phường)
  const ngayTp = [...new Set([...heThong.map((x) => x.ngay), ...(heThong.length ? [] : soLieu.map((x) => x.ngay))])].sort();
  const chuoi = ngayTp.map((d) => { const v = tp(d)!; return { d, tl: v.mau ? (v.da / v.mau) * 100 : 0, da: v.da }; });
  const tangTheoNgay = chuoi.slice(1).map((x, i) => ({ d: x.d, v: x.da - chuoi[i].da }));

  // --- Vận động cộng dồn của tổ
  const dVd = ganNhat(vanDong, ngay), dVdT = dVd ? ganNhat(vanDong, dVd, true) : null;
  const vdTo = (d: string | null) => new Map(vanDong.filter((x) => x.ngay === d).map((x) => [x.to_dan_pho, x.so_luong]));
  const vdNay = vdTo(dVd), vdTruoc = vdTo(dVdT);
  const ghi = new Map(ghiChu.filter((g) => g.ngay === dVd).map((g) => [g.to_dan_pho, g.ghi_chu]));
  // --- Danh sách rà soát của tổ
  const dRs = ganNhat(soLieu, ngay);
  const rs = new Map(soLieu.filter((x) => x.ngay === dRs).map((x) => [x.to_dan_pho, x]));
  const coRs = rs.size > 0;

  const dong = dsTo.map((to) => {
    const v = vdNay.get(to.ma), vT = vdTruoc.get(to.ma), r = rs.get(to.ma);
    return { to, ten: tenNganTo(to.ten), vd: v ?? null, ngayTang: v != null && vT != null ? v - vT : null, r, tl: r && r.mau_so ? (r.da_lam / r.mau_so) * 100 : null, ghi: ghi.get(to.ma) ?? null };
  });
  const coVd = dong.some((x) => x.vd != null);
  const tongVd = dong.reduce((a, x) => a + (x.vd ?? 0), 0);
  const tangVd = tinh.find((x) => x.ngay === dVd)?.vd_tang_ngay ?? (dVdT ? dong.reduce((a, x) => a + (x.ngayTang ?? 0), 0) : null);
  const chuaBc = dong.filter((x) => x.ghi && /chưa có báo cáo/i.test(x.ghi));
  const xepVd = [...dong].filter((x) => x.vd != null).sort((a, b) => b.vd! - a.vd!);
  const xepRs = [...dong].filter((x) => x.tl != null).sort((a, b) => b.tl! - a.tl!);
  const tbRs = (() => { const m = xepRs.reduce((a, x) => a + x.r!.mau_so, 0), d = xepRs.reduce((a, x) => a + x.r!.da_lam, 0); return m ? (d / m) * 100 : 0; })();
  const mauRs = (p: number) => (p >= muc * 100 ? MAU.xanh : p >= tbRs ? MAU.cam : '#C8323A');
  const mauVd = (v: number, mx: number) => (v >= mx * 0.66 ? MAU.xanh : v >= mx * 0.33 ? MAU.cam : '#C8323A');
  const maxVd = Math.max(1, ...xepVd.map((x) => x.vd!));

  const cacMuc = [...(toiThieu != null ? [[toiThieu, 'tối thiểu']] : []), [muc, 'chỉ tiêu'], ...(muc < 1 ? [[1, '']] : [])] as [number, string][];
  const mucGan = cacMuc.find(([m]) => canThem(M, D, m) > 0);

  // --- Nhận xét tự động
  const nhanXet: ReactNode = (
    <>
      <b>Nhận xét ngày {nd(dN ?? ngay)}:</b> toàn phường đạt <b>{soVN(D)}/{soVN(M)} ({ptVN(TL, 2)})</b>
      {tang != null && dT ? <>, {tang >= 0 ? 'tăng' : 'giảm'} <b>{soVN(Math.abs(tang))}</b> so với ngày {nd(dT)}</> : null}
      {mucGan ? <>; để đạt {ptVN(mucGan[0] * 100, 0)}{mucGan[1] ? ` (${mucGan[1]})` : ''} cần thêm <b>{soVN(canThem(M, D, mucGan[0]))}</b></> : <>; <b>đã đạt chỉ tiêu</b></>}.
      {coVd && xepVd.length > 1 && <> Kết quả vận động cộng dồn của các tổ <b>{soVN(tongVd)}</b>{tangVd != null ? <> (tăng <b>{soVN(tangVd)}</b> trong ngày)</> : null}; {xepVd[0].ten} dẫn đầu ({soVN(xepVd[0].vd!)}), {xepVd[xepVd.length - 1].ten} thấp nhất ({soVN(xepVd[xepVd.length - 1].vd!)}).</>}
      {chuaBc.length > 0 && <> <b>{chuaBc.length}/{dsTo.length}</b> tổ chưa báo cáo đủ: {chuaBc.map((x) => x.ten).join(', ')}.</>}
    </>
  );

  const the = [
    { n: 'Tổng chỉ tiêu', v: soVN(M), p: `Mức giao ${ptVN(muc * 100, 0)}${toiThieu != null ? ` · tối thiểu ${ptVN(toiThieu * 100, 0)}` : ''}`, i: <Target className="h-5 w-5" />, c: 'bg-do/10 text-do', vc: 'text-do' },
    { n: 'Đã thực hiện', v: soVN(D), p: tang != null && dT ? `${dau(tang)} so với ${nd(dT).slice(0, 5)}` : 'Luỹ kế', i: <CheckCircle2 className="h-5 w-5" />, c: 'bg-[#E6F5EC] text-[#1E9E5A]', vc: 'text-[#1E9E5A]' },
    { n: 'Chưa thực hiện', v: soVN(Math.max(0, M - D)), p: mucGan ? `Cần thêm ${soVN(canThem(M, D, mucGan[0]))} để đạt ${ptVN(mucGan[0] * 100, 0)}` : 'Đã đạt chỉ tiêu', i: <Hourglass className="h-5 w-5" />, c: 'bg-[#FDF0E1] text-[#D9822B]', vc: 'text-[#D9822B]' },
    { n: 'Thực hiện trong ngày', v: tang != null ? dau(tang) : '—', p: tangTl != null ? `${tangTl >= 0 ? '+' : ''}${tangTl.toFixed(2).replace('.', ',')} điểm % (hệ thống)` : 'Cần số liệu 2 ngày', i: <TrendingUp className="h-5 w-5" />, c: 'bg-[#E9F1FB] text-[#2E6FC4]', vc: 'text-[#2E6FC4]' },
    coVd
      ? { n: 'Tổ vận động trong ngày', v: tangVd != null ? dau(tangVd) : soVN(tongVd), p: tangVd != null ? `Cộng dồn ${soVN(tongVd)} · ${dsTo.length - chuaBc.length}/${dsTo.length} tổ báo cáo đủ` : `Cộng dồn · ${dsTo.length - chuaBc.length}/${dsTo.length} tổ báo cáo đủ`, i: <Users className="h-5 w-5" />, c: 'bg-[#FFF6DD] text-[#B98A12]', vc: 'text-[#B98A12]' }
      : { n: 'Tổ đạt chỉ tiêu', v: <>{xepRs.filter((x) => x.tl! >= muc * 100).length}<span className="text-base text-mo">/{dsTo.length}</span></>, p: 'Theo danh sách rà soát', i: <Users className="h-5 w-5" />, c: 'bg-[#FFF6DD] text-[#B98A12]', vc: 'text-[#B98A12]' },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Banner */}
      <section className="noi-len-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#6E1212] via-[#8B1A1A] to-[#B23A22] p-5 text-white sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(232,178,58,.38),transparent_65%)]" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F0C9C4]">◉ Ban Chỉ đạo 57 · Phường Nam Đông Hà</div>
            <h2 className="m-0 mt-2 max-w-[640px] text-[1.5rem] font-extrabold leading-tight sm:text-[2rem]">Tiến độ {c.ten.charAt(0).toLowerCase() + c.ten.slice(1)}</h2>
            <p className="mt-2 text-[0.875rem] text-[#F6DCD8]">Chỉ tiêu <b className="text-[#FFD56A]">{ptVN(muc * 100, 0)}</b>{toiThieu != null && <> · tối thiểu <b className="text-[#FFD56A]">{ptVN(toiThieu * 100, 0)}</b></>} · số liệu {nguon}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-[0.8125rem]">
              <select value={ngay} onChange={(e) => setNgay(e.target.value)} className="min-h-9 rounded-lg border border-white/30 bg-white/15 px-2.5 font-semibold text-white [&>option]:text-den">
                {[...cacNgay].reverse().map((d) => <option key={d} value={d}>📅 {nd(d)}</option>)}
              </select>
              {dT && <span className="rounded-lg border border-white/25 bg-white/15 px-2.5 py-1.5 font-semibold">So với {nd(dT)}</span>}
              <span className={cx('rounded-lg px-2.5 py-1.5 font-bold', TL >= muc * 100 ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-white text-nguy')}>{TL >= muc * 100 ? 'Đạt chỉ tiêu' : 'Chưa đạt'}</span>
            </div>
          </div>
          <div className="shrink-0 text-left md:text-right">
            <div className="so text-[3.25rem] font-extrabold leading-none text-[#FFD56A] sm:text-[4rem]">{ptVN(TL)}</div>
            <div className="mt-1 text-sm text-[#F6DCD8]">Toàn phường hoàn thành</div>
            {tang != null && <div className={cx('mt-1 text-xs font-bold', tang >= 0 ? 'text-[#BBF7D0]' : 'text-[#FECACA]')}>{tang >= 0 ? '▲' : '▼'} {soVN(Math.abs(tang))} · {tangTl != null ? `${tangTl >= 0 ? '+' : ''}${tangTl.toFixed(2).replace('.', ',')} điểm %` : ''}</div>}
          </div>
        </div>
      </section>

      {/* Thẻ số */}
      <div className="xep-hang grid grid-cols-2 gap-3 md:grid-cols-5">
        {the.map((k, i) => (
          <div key={k.n} className={cx('flex items-center gap-3 rounded-2xl border border-vien bg-white p-3.5', i === 4 && 'col-span-2 md:col-span-1')}>
            <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', k.c)}>{k.i}</span>
            <div className="min-w-0">
              <div className="truncate text-xs text-mo">{k.n}</div>
              <div className={cx('so text-[1.5rem] font-extrabold leading-tight', k.vc)}>{k.v}</div>
              <div className="truncate text-[11px] text-mo" title={k.p}>{k.p}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Nhận xét tự động */}
      <div className="rounded-2xl border border-[#F2DFA8] bg-[#FFF8E6] px-4 py-3 text-[0.875rem] leading-relaxed text-[#5a4610]">{nhanXet}</div>

      {/* Vòng kết quả + xếp hạng */}
      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <section className="flex flex-col rounded-2xl border border-vien bg-white p-4 sm:p-5">
          <h3 className="m-0 text-[0.9375rem] font-bold">Kết quả thực hiện</h3>
          <div className="flex justify-center py-5">
            <VongTyLe tl={TL} mau={MAU.do} nen={MAU.nhat} co={190} day={26}>
              <span className="so text-[2rem] font-extrabold leading-none">{ptVN(TL)}</span>
              <span className="mt-1 text-xs text-mo">Hoàn thành</span>
            </VongTyLe>
          </div>
          {([['Đã thực hiện', soVN(D), ptVN(TL), MAU.do], ['Chưa thực hiện', soVN(Math.max(0, M - D)), ptVN(Math.max(0, 100 - TL)), MAU.nhat]] as const).map(([a, b, p, m]) => (
            <div key={a} className="flex items-center justify-between border-t border-vien py-2.5 text-sm">
              <span className="flex items-center gap-2"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: m }} />{a}</span>
              <span><b className="so">{b}</b><span className="so ml-2 text-mo">{p}</span></span>
            </div>
          ))}
          {cacMuc.map(([m, nhan]) => {
            const can = canThem(M, D, m);
            return <div key={m} className="flex items-center justify-between border-t border-vien py-2.5 text-sm"><span>Để đạt {ptVN(m * 100, 0)}{nhan ? ` (${nhan})` : ''}</span><b className={cx('so', can ? 'text-nguy' : 'text-[#15803D]')}>{can ? `cần thêm ${soVN(can)}` : 'đã đạt'}</b></div>;
          })}
        </section>
        <section className="flex min-w-0 flex-col rounded-2xl border border-vien bg-white p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-baseline gap-2">
            <h3 className="m-0 flex-1 text-[0.9375rem] font-bold">Xếp hạng {dsTo.length} tổ dân phố</h3>
            <span className="text-xs text-mo">{coVd ? `Kết quả vận động cộng dồn · ${nd(dVd!)}` : `Tỷ lệ theo danh sách rà soát · ${nd(dRs!)}`}</span>
          </div>
          <div className="xep-hang flex flex-col gap-2">
            {(coVd ? xepVd : xepRs).map((x, i) => {
              const v = coVd ? x.vd! : x.tl!;
              const mau = coVd ? mauVd(v, maxVd) : mauRs(v);
              const thap = coVd ? v < maxVd * 0.33 : v < tbRs;
              return (
                <div key={x.to.ma} className="grid grid-cols-[26px_minmax(92px,150px)_1fr_64px] items-center gap-2 text-[0.8125rem] sm:gap-3">
                  {i < 3 ? <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full text-[11px] font-extrabold text-white" style={{ background: HUY[i] }}>{i + 1}</span> : <span className="text-center font-semibold text-mo">{i + 1}</span>}
                  <span className="truncate font-semibold">{x.ten}{thap && <span className="ml-1 text-nguy">⚠</span>}</span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-[#F1ECEA]"><div className="thanh-chay h-full rounded-full" style={{ width: `${Math.min(100, coVd ? (v / maxVd) * 100 : v)}%`, background: mau }} /></div>
                  <b className="so text-right" style={{ color: mau }}>{coVd ? soVN(v) : ptVN(v)}</b>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-4 text-[11px] text-mo">
            {coVd ? <><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#C8323A] align-middle" />Nhóm thấp</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#D9822B] align-middle" />Trung bình</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#1E9E5A] align-middle" />Nhóm cao</span></>
              : <><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#C8323A] align-middle" />Dưới TB phường</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#D9822B] align-middle" />Từ TB phường</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#1E9E5A] align-middle" />Đạt {ptVN(muc * 100, 0)}</span></>}
          </div>
        </section>
      </div>

      {/* Thống kê xu hướng theo thời gian (kiểu trang tỉnh) */}
      <h3 className="m-0 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Thống kê xu hướng theo thời gian</h3>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <DuongTyLe ds={chuoi} muc={muc * 100} toiThieu={toiThieu != null ? toiThieu * 100 : null} />
        <CotTheoNgay ds={tangTheoNgay} />
      </div>

      {/* Phân tích xếp hạng (kiểu trang tỉnh) */}
      {((coVd && dVdT) || coRs) && <>
        <h3 className="m-0 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Phân tích theo tổ dân phố</h3>
        <div className={cx('grid gap-4', coVd && dVdT && coRs && 'md:grid-cols-2')}>
          {coVd && dVdT && <CotNgang tieuDe="Thực hiện trong ngày" phu={`Kết quả vận động tăng so với ${nd(dVdT)}`} ds={[...dong].filter((x) => x.ngayTang != null).sort((a, b) => b.ngayTang! - a.ngayTang!).map((x) => ({ n: x.ten, v: x.ngayTang!, nhan: dau(x.ngayTang!), mau: x.ngayTang! > 0 ? MAU.xanh : '#C8323A' }))} />}
          {coRs && <CotNgang tieuDe="Tỷ lệ theo danh sách rà soát" phu={`Ngày ${nd(dRs!)} · tính trên danh sách tổ rà soát`} ds={xepRs.map((x) => ({ n: x.ten, v: x.tl!, nhan: ptVN(x.tl!), mau: mauRs(x.tl!) }))} max={100} />}
        </div>
      </>}

      {/* Bảng chi tiết */}
      <h3 className="m-0 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Bảng chi tiết theo tổ dân phố</h3>
      {chuaBc.length > 0 && <div className="rounded-xl border border-[#FCA5A5] bg-nguy-nhat px-4 py-2.5 text-[0.8125rem] text-nguy"><b>{chuaBc.length}/{dsTo.length}</b> tổ chưa báo cáo đủ: {chuaBc.map((x) => x.ten).join(', ')}.</div>}
      <section className="overflow-hidden rounded-2xl border border-vien bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-[0.8125rem]">
            <thead className="bg-[#FAF5F4] text-left text-[0.75rem] text-mo"><tr>
              <th className="px-3 py-2.5 text-center">STT</th><th className="px-3 py-2.5">Tổ dân phố</th>
              {coVd && <><th className="px-3 py-2.5 text-right">Vận động cộng dồn</th><th className="px-3 py-2.5 text-right">Thực hiện ngày</th></>}
              {coRs && <><th className="px-3 py-2.5 text-right">Danh sách</th><th className="px-3 py-2.5 text-right">Đã tích hợp</th><th className="px-3 py-2.5 text-right">Chưa</th><th className="w-[200px] px-3 py-2.5">Tỷ lệ rà soát</th></>}
              {coVd && <th className="px-3 py-2.5">Ghi chú</th>}
            </tr></thead>
            <tbody>
              {(coVd ? [...dong].sort((a, b) => (b.vd ?? -1) - (a.vd ?? -1)) : [...dong].sort((a, b) => (b.tl ?? -1) - (a.tl ?? -1))).map((x, i) => (
                <tr key={x.to.ma} className="border-t border-vien">
                  <td className="px-3 py-2.5 text-center text-mo">{i + 1}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-bold text-do">{x.ten}</td>
                  {coVd && <><td className="so px-3 py-2.5 text-right font-semibold">{x.vd != null ? soVN(x.vd) : '—'}</td>
                    <td className={cx('so px-3 py-2.5 text-right font-semibold', x.ngayTang == null ? 'text-mo' : x.ngayTang > 0 ? 'text-[#1E9E5A]' : 'text-nguy')}>{x.ngayTang != null ? dau(x.ngayTang) : '—'}</td></>}
                  {coRs && <><td className="so px-3 py-2.5 text-right">{x.r ? soVN(x.r.mau_so) : '—'}</td><td className="so px-3 py-2.5 text-right text-[#1E9E5A]">{x.r ? soVN(x.r.da_lam) : '—'}</td><td className="so px-3 py-2.5 text-right text-[#D9822B]">{x.r ? soVN(Math.max(0, x.r.mau_so - x.r.da_lam)) : '—'}</td>
                    <td className="px-3 py-2.5">{x.tl != null ? <div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F1ECEA]"><div className="h-full rounded-full" style={{ width: `${Math.min(100, x.tl)}%`, background: mauRs(x.tl) }} /></div><b className="so w-14 text-right" style={{ color: mauRs(x.tl) }}>{ptVN(x.tl)}</b></div> : <span className="rounded-md bg-nguy-nhat px-2 py-0.5 text-[11px] font-semibold text-nguy">Chưa nhập</span>}</td></>}
                  {coVd && <td className={cx('min-w-[180px] px-3 py-2.5 text-xs', x.ghi && /chưa có báo cáo/i.test(x.ghi) ? 'font-semibold text-nguy' : 'text-mo')}>{x.ghi ?? ''}</td>}
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="border-t border-vien bg-[#FAF5F4] font-extrabold text-do">
              <td /><td className="px-3 py-2.5">Toàn phường</td>
              {coVd && <><td className="so px-3 py-2.5 text-right">{soVN(tongVd)}</td><td className="so px-3 py-2.5 text-right">{tangVd != null ? dau(tangVd) : '—'}</td></>}
              {coRs && (() => { const m = xepRs.reduce((a, x) => a + x.r!.mau_so, 0), d = xepRs.reduce((a, x) => a + x.r!.da_lam, 0); return <><td className="so px-3 py-2.5 text-right">{soVN(m)}</td><td className="so px-3 py-2.5 text-right">{soVN(d)}</td><td className="so px-3 py-2.5 text-right">{soVN(Math.max(0, m - d))}</td><td className="so px-3 py-2.5">{ptVN(tbRs)}</td></>; })()}
              {coVd && <td />}
            </tr></tfoot>
          </table>
        </div>
        <div className="px-3 py-2 text-xs text-mo">
          {coVd && 'Vận động cộng dồn: số người các tổ vận động được trong đợt. '}
          {coRs && `Tỷ lệ rà soát: tính trên danh sách tổ rà soát ngày ${nd(dRs!)}, khác số toàn phường trên hệ thống. `}
          {coVd && !dVdT && 'Cột "Thực hiện ngày" theo tổ tự tính khi có số liệu 2 ngày liên tiếp; dòng toàn phường lấy theo "Số tăng trong ngày" của file.'}
        </div>
      </section>
    </div>
  );
}

// Biểu đồ đường tỷ lệ toàn phường theo ngày (vùng tô + vạch mức giao)
function DuongTyLe({ ds, muc, toiThieu }: { ds: { d: string; tl: number }[]; muc: number; toiThieu: number | null }) {
  const W = 760, H = 240, L = 42, R = 56, T = 14, B = 28;
  const gt = [...ds.map((x) => x.tl), muc, ...(toiThieu != null ? [toiThieu] : [])];
  const lo = Math.max(0, Math.floor((Math.min(...gt) - 8) / 10) * 10), hi = Math.min(120, Math.ceil((Math.max(...gt) + 4) / 10) * 10);
  const X = (i: number) => L + (ds.length <= 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (ds.length - 1));
  const Y = (v: number) => T + ((hi - v) * (H - T - B)) / (hi - lo || 1);
  const luoi = Array.from({ length: Math.round((hi - lo) / 10) + 1 }, (_, i) => lo + i * 10);
  const buoc = Math.ceil(ds.length / 10);
  return (
    <section className="flex min-w-0 flex-col gap-1 rounded-2xl border border-vien bg-white p-4">
      <div className="text-sm font-bold">Diễn biến tỷ lệ thực hiện</div>
      <div className="text-xs text-mo">Tỷ lệ toàn phường qua các ngày · vạch đứt là mức giao</div>
      {ds.length === 0 ? <div className="py-10 text-center text-xs text-mo">Chưa có số liệu</div> : (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
          {luoi.map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="#EDE9E1" /><text x={L - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#7A6E6C">{v}%</text></g>)}
          {muc >= lo && muc <= hi && <><line x1={L} x2={W - R} y1={Y(muc)} y2={Y(muc)} stroke="#D4A017" strokeDasharray="6 5" strokeWidth="1.5" /><text x={W - R + 4} y={Y(muc) + 4} fontSize="11" fill="#B98A12">{ptVN(muc, 0)}</text></>}
          {toiThieu != null && toiThieu >= lo && toiThieu <= hi && <><line x1={L} x2={W - R} y1={Y(toiThieu)} y2={Y(toiThieu)} stroke="#9CA3AF" strokeDasharray="3 4" /><text x={W - R + 4} y={Y(toiThieu) + 4} fontSize="11" fill="#7A6E6C">{ptVN(toiThieu, 0)}</text></>}
          {ds.length > 1 && <polygon fill="rgba(139,26,26,.10)" points={`${X(0)},${H - B} ${ds.map((x, i) => `${X(i)},${Y(x.tl)}`).join(' ')} ${X(ds.length - 1)},${H - B}`} />}
          {ds.length > 1 && <polyline fill="none" stroke="#8B1A1A" strokeWidth="2.5" points={ds.map((x, i) => `${X(i)},${Y(x.tl)}`).join(' ')} />}
          {ds.map((x, i) => <g key={x.d}><circle cx={X(i)} cy={Y(x.tl)} r="4.5" fill="#fff" stroke="#8B1A1A" strokeWidth="2"><title>{`${nd(x.d)}: ${ptVN(x.tl, 2)}`}</title></circle>
            {(i % buoc === 0 || i === ds.length - 1) && <text x={X(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#7A6E6C">{nd(x.d).slice(0, 5)}</text>}</g>)}
          <text x={X(ds.length - 1)} y={Y(ds[ds.length - 1].tl) - 10} textAnchor="middle" fontSize="12" fontWeight="700" fill="#8B1A1A">{ptVN(ds[ds.length - 1].tl, 2)}</text>
        </svg>
      )}
    </section>
  );
}

// Cột dọc: số thực hiện tăng thêm mỗi ngày (toàn phường, hệ thống)
function CotTheoNgay({ ds }: { ds: { d: string; v: number }[] }) {
  const W = 480, H = 240, L = 10, R = 10, T = 22, B = 28;
  const mx = Math.max(1, ...ds.map((x) => Math.abs(x.v)));
  const w = (W - L - R) / Math.max(ds.length, 1);
  return (
    <section className="flex min-w-0 flex-col gap-1 rounded-2xl border border-vien bg-white p-4">
      <div className="text-sm font-bold">Thực hiện theo ngày</div>
      <div className="text-xs text-mo">Số tăng thêm toàn phường so với ngày liền trước</div>
      {ds.length === 0 ? <div className="py-10 text-center text-xs text-mo">Cần số liệu từ 2 ngày trở lên</div> : (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
          <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="#EDE9E1" />
          {ds.map((x, i) => {
            const h = (Math.abs(x.v) / mx) * (H - T - B), bw = Math.min(56, w * 0.6), cx0 = L + w * i + w / 2;
            return <g key={x.d}>
              <rect x={cx0 - bw / 2} y={H - B - h} width={bw} height={h} rx="6" fill={x.v >= 0 ? '#1E9E5A' : '#C8323A'} className="thanh-chay"><title>{`${nd(x.d)}: ${dau(x.v)}`}</title></rect>
              <text x={cx0} y={H - B - h - 6} textAnchor="middle" fontSize="12" fontWeight="700" fill="#1F1A1A">{dau(x.v)}</text>
              <text x={cx0} y={H - 8} textAnchor="middle" fontSize="11" fill="#7A6E6C">{nd(x.d).slice(0, 5)}</text>
            </g>;
          })}
        </svg>
      )}
    </section>
  );
}

// Cột ngang xếp hạng (kiểu trang tỉnh)
function CotNgang({ tieuDe, phu, ds, max }: { tieuDe: string; phu: string; ds: { n: string; v: number; nhan: string; mau: string }[]; max?: number }) {
  const mx = max ?? Math.max(1, ...ds.map((x) => Math.abs(x.v)));
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-2xl border border-vien bg-white p-4">
      <div><div className="text-sm font-bold">{tieuDe}</div><div className="text-xs text-mo">{phu}</div></div>
      {!ds.length ? <div className="py-8 text-center text-xs text-mo">Chưa đủ số liệu</div> : (
        <div className="flex flex-col gap-1.5">
          {ds.map((x) => (
            <div key={x.n} className="grid grid-cols-[96px_1fr_52px] items-center gap-2 text-xs">
              <span className="truncate text-right text-mo-2">{x.n}</span>
              <div className="h-3 overflow-hidden rounded bg-[#F1EEE7]"><div className="thanh-chay h-full rounded" style={{ width: `${Math.max(2, Math.min(100, (Math.abs(x.v) / mx) * 100))}%`, background: x.mau }} /></div>
              <b className="so text-right">{x.nhan}</b>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
