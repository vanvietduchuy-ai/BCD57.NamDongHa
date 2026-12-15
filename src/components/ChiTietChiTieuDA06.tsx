// Thẻ một chỉ tiêu Đề án 06 — bố cục theo bản demo đã duyệt + biểu đồ kiểu trang theo dõi của tỉnh.
// Một nguồn: file kết quả hằng ngày. Số toàn phường trên hệ thống là số chính; vận động tổ báo cáo chỉ để xếp hạng tổ.
// Tối đa 3 biểu đồ, không trùng nội dung: vòng kết quả hiện tại · diễn biến theo ngày · xếp hạng tổ.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, Flag, Hourglass, Target, TrendingUp } from 'lucide-react';
import { ngay as nd } from '../lib/dinhDang';
import { mauKetQua, ranh3D, thanh3D, ptVN, soVN, tachGhiChu, tenNganTo, useBeRong, VongTyLe, type MauKQ } from './ChiTieuDA06';
import { cx } from './ui';
import type { DuLieuTH } from './TongHopDA06';

const HUY = ['#D4A017', '#9AA3AD', '#B5733A'];
const canThem = (mau: number, da: number, muc: number) => Math.max(0, Math.ceil(mau * muc - da));
const dau = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + soVN(Math.abs(n));

export default function ChiTietChiTieuDA06({ du }: { du: DuLieuTH }) {
  const { dsCt, dsTo, tinh, vanDong, ghiChu, giao = [] } = du;
  const c = dsCt[0];
  const cacNgay = useMemo(() => [...new Set([...tinh.map((x) => x.ngay), ...vanDong.map((x) => x.ngay)])].sort(), [tinh, vanDong]);
  const [ngay, setNgay] = useState('');
  useEffect(() => { setNgay(cacNgay[cacNgay.length - 1] ?? ''); }, [cacNgay]);
  if (!cacNgay.length) return <div className="rounded-2xl border border-vien bg-white p-6 text-center text-sm text-mo"><div className="text-base font-bold text-do">{c.ten}</div><div className="mt-1">Chỉ tiêu {ptVN(c.nguong * 100, 0)} · chưa có số liệu. Số liệu cập nhật khi cơ quan chủ trì nhập file kết quả hằng ngày.</div></div>;
  if (!ngay) return null;

  const muc = c.nguong, toiThieu = c.nguong_toi_thieu ?? null;
  const ganNhat = <T extends { ngay: string }>(ds: T[], toi: string, nghiem = false) => [...new Set(ds.map((x) => x.ngay))].filter((d) => (nghiem ? d < toi : d <= toi)).sort().pop() ?? null;

  // --- Số toàn phường trên hệ thống: số chính để đánh giá
  const heThong = tinh.filter((x) => x.mau_so && x.da_lam != null);
  const tp = (d: string | null) => { const h = d ? heThong.find((x) => x.ngay === d) : null; return h ? { mau: h.mau_so!, da: h.da_lam! } : null; };
  const dN = ganNhat(heThong, ngay), nay = tp(dN);
  const dT = dN ? ganNhat(heThong, dN, true) : null, truoc = tp(dT);
  const M = nay?.mau ?? 0, D = nay?.da ?? 0, TL = M ? (D / M) * 100 : 0;
  const tang = nay && truoc ? D - truoc.da : null;
  const tangTl = nay && truoc && truoc.mau ? TL - (truoc.da / truoc.mau) * 100 : null;
  const chuoi = heThong.map((x) => x.ngay).sort().map((d, i, ds) => { const v = tp(d)!, t = i ? tp(ds[i - 1]) : null; return { d, tl: (v.da / v.mau) * 100, tang: t ? v.da - t.da : null }; });

  // --- Kết quả vận động do tổ báo cáo: chỉ dùng để xếp hạng tổ
  const dVd = ganNhat(vanDong, ngay), dVdT = dVd ? ganNhat(vanDong, dVd, true) : null;
  const vdTo = (d: string | null) => new Map(vanDong.filter((x) => x.ngay === d).map((x) => [x.to_dan_pho, x.so_luong]));
  const vdNay = vdTo(dVd), vdTruoc = vdTo(dVdT);
  const ghi = new Map(ghiChu.filter((g) => g.ngay === dVd).map((g) => [g.to_dan_pho, g.ghi_chu]));
  // Số phải thực hiện của tổ: số giao chính thức; chưa giao thì tạm phân bổ tổng số phải thực hiện toàn phường theo số hộ
  const giaoTo = new Map(giao.map((g) => [g.to_dan_pho, g.so_phai]));
  const coGiao = giaoTo.size > 0;
  const tongHo = dsTo.reduce((a, t) => a + (t.so_ho ?? 0), 0);
  const phaiCua = (t: (typeof dsTo)[number]) => giaoTo.get(t.ma) ?? (!coGiao && M && tongHo && t.so_ho ? Math.round((M * t.so_ho) / tongHo) : null);
  const dong = dsTo.map((to) => {
    const v = vdNay.get(to.ma), vT = vdTruoc.get(to.ma);
    const phai = phaiCua(to);
    return { to, ten: tenNganTo(to.ten), vd: v ?? null, ngayTang: v != null && vT != null ? v - vT : null, ghi: ghi.get(to.ma) ?? null, phai, tl: v != null && phai ? (v / phai) * 100 : null, ...tachGhiChu(ghi.get(to.ma)) };
  });
  const tongPhai = dong.reduce((a, x) => a + (x.phai ?? 0), 0);
  const coVd = dong.some((x) => x.vd != null);
  const tongVd = dong.reduce((a, x) => a + (x.vd ?? 0), 0);
  const tangVd = tinh.find((x) => x.ngay === dVd)?.vd_tang_ngay ?? (dVdT ? dong.reduce((a, x) => a + (x.ngayTang ?? 0), 0) : null);
  const chuaBc = dong.filter((x) => x.ghi && /chưa có báo cáo/i.test(x.ghi));
  const xepVd = [...dong].filter((x) => x.vd != null).sort((a, b) => (b.tl ?? -1) - (a.tl ?? -1) || b.vd! - a.vd!);
  const maxVd = Math.max(1, ...xepVd.map((x) => x.vd!));
  const hang = [...xepVd, ...dong.filter((x) => x.vd == null)];
  // Màu thanh của tổ: so với mức bình quân các tổ (trên bình quân – từ 70% bình quân – thấp)
  const mkTo = (x: { vd: number | null; tl: number | null }): MauKQ => x.tl != null && tlPhuong ? mauKetQua(x.tl, tlPhuong, tlPhuong * 0.7) : mauKetQua(x.vd ?? 0, maxVd * 0.66, maxVd * 0.33);
  const tlPhuong = tongPhai ? (tongVd / tongPhai) * 100 : null;
  const maxTl = Math.max(0.0001, ...dong.map((x) => x.tl ?? 0));
  const doDai = (x: { vd: number | null; tl: number | null }) => (x.tl != null ? (x.tl / maxTl) * 100 : x.vd != null ? (x.vd / maxVd) * 100 : 0);
  const soBcDu = dong.filter((x) => x.vd != null && !x.thieu).length;
  const ChipBc = ({ x }: { x: (typeof dong)[number] }) => x.thieu
    ? <span className="inline-block whitespace-nowrap rounded-md bg-nguy-nhat px-1.5 py-0.5 text-[11px] font-bold text-nguy" title={x.ngayThieu ? `Chưa báo cáo ngày ${x.ngayThieu}` : undefined}>Thiếu {x.thieu} ngày</span>
    : x.vd != null ? <span className="inline-block whitespace-nowrap rounded-md bg-[#DCFCE7] px-1.5 py-0.5 text-[11px] font-bold text-[#15803D]">Đủ</span> : <span className="text-mo">—</span>;

  const cacMuc = [...(toiThieu != null ? [[toiThieu, 'tối thiểu']] : []), [muc, 'chỉ tiêu'], ...(muc < 1 ? [[1, '']] : [])] as [number, string][];
  const mucGan = cacMuc.find(([m]) => canThem(M, D, m) > 0);
  const chiTieuNguoi = Math.ceil(M * muc);
  const mk = mauKetQua(TL, muc * 100, toiThieu != null ? toiThieu * 100 : null);

  const nhanXet: ReactNode = (
    <>
      <b>Nhận xét ngày {nd(dN ?? ngay)}:</b> toàn phường đạt <b>{soVN(D)}/{soVN(M)} ({ptVN(TL, 2)})</b>
      {tang != null && dT ? <>, {tang >= 0 ? 'tăng' : 'giảm'} <b>{soVN(Math.abs(tang))}</b> so với ngày {nd(dT)}</> : null}
      {mucGan ? <>; để đạt {ptVN(mucGan[0] * 100, 0)}{mucGan[1] ? ` (${mucGan[1]})` : ''} cần thêm <b>{soVN(canThem(M, D, mucGan[0]))}</b></> : <>; <b>đã đạt chỉ tiêu</b></>}.
      {coVd && xepVd.length > 1 && <> Theo báo cáo vận động của tổ: {xepVd[0].ten} có tỷ lệ cao nhất, {xepVd[xepVd.length - 1].ten} thấp nhất.</>}
      {chuaBc.length > 0 && <> <b>{chuaBc.length}/{dsTo.length}</b> tổ chưa báo cáo đủ: {chuaBc.map((x) => x.ten).join(', ')}.</>}
    </>
  );

  const the = [
    { n: 'Tổng số phải thực hiện', v: soVN(M), p: 'Số liệu hệ thống', i: <Target className="h-5 w-5" />, c: 'bg-do/10 text-do', vc: 'text-do' },
    { n: `Chỉ tiêu giao (${ptVN(muc * 100, 0)})`, v: soVN(chiTieuNguoi), p: toiThieu != null ? `Tối thiểu ${ptVN(toiThieu * 100, 0)} = ${soVN(Math.ceil(M * toiThieu))}` : 'Số người cần đạt', i: <Flag className="h-5 w-5" />, c: 'bg-[#FFF6DD] text-[#B98A12]', vc: 'text-[#B98A12]' },
    { n: 'Đã thực hiện', v: soVN(D), p: `${ptVN(TL, 2)} tổng số`, i: <CheckCircle2 className="h-5 w-5" />, c: 'bg-[#E6F5EC] text-[#1E9E5A]', vc: 'text-[#1E9E5A]' },
    { n: 'Chưa thực hiện', v: soVN(Math.max(0, M - D)), p: mucGan ? `Cần thêm ${soVN(canThem(M, D, mucGan[0]))} để đạt ${ptVN(mucGan[0] * 100, 0)}` : 'Đã đạt chỉ tiêu', i: <Hourglass className="h-5 w-5" />, c: 'bg-[#FDF0E1] text-[#D9822B]', vc: 'text-[#D9822B]' },
    { n: 'Thực hiện trong ngày', v: tang != null ? dau(tang) : '—', p: tang != null && dT ? `So với ${nd(dT)}` : 'Cần số liệu 2 ngày', i: <TrendingUp className="h-5 w-5" />, c: 'bg-[#E9F1FB] text-[#2E6FC4]', vc: 'text-[#2E6FC4]' },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Banner */}
      <section className="noi-len-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#6E1212] via-[#8B1A1A] to-[#B23A22] p-5 text-white sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(232,178,58,.38),transparent_65%)]" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F0C9C4]">◉ Ban Chỉ đạo 57 · Phường Nam Đông Hà</div>
            <h2 className="m-0 mt-2 max-w-[640px] text-[1.375rem] font-extrabold leading-tight sm:text-[2rem]">Tiến độ {c.ten.charAt(0).toLowerCase() + c.ten.slice(1)}</h2>
            <p className="mt-2 text-[0.875rem] text-[#F6DCD8]">Chỉ tiêu <b className="text-[#FFD56A]">{ptVN(muc * 100, 0)}</b>{toiThieu != null && <> · tối thiểu <b className="text-[#FFD56A]">{ptVN(toiThieu * 100, 0)}</b></>} · số liệu hệ thống</p>
            <div className="mt-3 flex flex-wrap gap-2 text-[0.8125rem]">
              <select value={ngay} onChange={(e) => setNgay(e.target.value)} className="min-h-9 rounded-lg border border-white/30 bg-white/15 px-2.5 font-semibold text-white [&>option]:text-den">
                {[...cacNgay].reverse().map((d) => <option key={d} value={d}>📅 {nd(d)}</option>)}
              </select>
              {dT && <span className="rounded-lg border border-white/25 bg-white/15 px-2.5 py-1.5 font-semibold">So với {nd(dT)}</span>}
              {nay && <span className="rounded-lg px-2.5 py-1.5 font-bold shadow-sm" style={{ background: mk.nen, color: mk.dam }}>{TL >= muc * 100 ? 'Đạt chỉ tiêu' : mk.nhan}</span>}
            </div>
          </div>
          <div className="shrink-0 text-left md:text-right">
            <div className="so text-[3.25rem] font-extrabold leading-none sm:text-[4rem]" style={{ color: TL >= muc * 100 ? '#86EFAC' : '#FFD56A', textShadow: '0 4px 18px rgba(0,0,0,.35)' }}>{nay ? ptVN(TL) : '—'}</div>
            <div className="mt-1 text-sm text-[#F6DCD8]">Toàn phường hoàn thành</div>
            {tang != null && <div className={cx('mt-1 text-xs font-bold', tang >= 0 ? 'text-[#BBF7D0]' : 'text-[#FECACA]')}>{tang >= 0 ? '▲' : '▼'} {soVN(Math.abs(tang))} · {tangTl != null ? `${tangTl >= 0 ? '+' : ''}${tangTl.toFixed(2).replace('.', ',')} điểm %` : ''}</div>}
          </div>
        </div>
      </section>

      {/* Thẻ số — toàn bộ là số liệu hệ thống */}
      <div className="xep-hang grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {the.map((k, i) => (
          <div key={k.n} className={cx('flex items-center gap-2.5 rounded-2xl border border-vien bg-white p-3 sm:gap-3 sm:p-3.5', i === 4 && 'col-span-2 sm:col-span-1')}>
            <span className={cx('flex h-9 w-9 shrink-0 sm:h-10 sm:w-10 items-center justify-center rounded-xl', k.c)}>{k.i}</span>
            <div className="min-w-0">
              <div className="text-xs leading-tight text-mo">{k.n}</div>
              <div className={cx('so text-[1.375rem] font-extrabold leading-tight sm:text-[1.5rem]', k.vc)}>{k.v}</div>
              <div className="text-[11px] leading-tight text-mo">{k.p}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-[#F2DFA8] bg-[#FFF8E6] px-4 py-3 text-[0.875rem] leading-relaxed text-[#5a4610]">{nhanXet}</div>

      {/* Biểu đồ 1: cơ cấu hiện tại · Biểu đồ 2: diễn biến theo ngày */}
      <div className="grid gap-4 md:grid-cols-[280px_minmax(0,1fr)] lg:grid-cols-[320px_minmax(0,1fr)]">
        <section className="flex flex-col rounded-2xl border border-vien bg-white p-4 sm:p-5">
          <h3 className="m-0 text-[0.9375rem] font-bold">Kết quả thực hiện</h3>
          <div className="flex justify-center py-4">
            <VongTyLe tl={TL} mau={mk.chinh} mau2={mk.nhat} mau3={mk.dam} nen={mk.nen} co={176} day={24}>
              <span className="so text-[1.75rem] font-extrabold leading-none" style={{ color: mk.dam }}>{ptVN(TL)}</span>
              <span className="mt-1 text-xs font-semibold" style={{ color: mk.chinh }}>{TL >= muc * 100 ? 'Đạt chỉ tiêu' : mk.nhan}</span>
            </VongTyLe>
          </div>
          {cacMuc.map(([m, nhan]) => {
            const can = canThem(M, D, m);
            return <div key={m} className="flex items-center justify-between border-t border-vien py-2.5 text-sm"><span>Để đạt {ptVN(m * 100, 0)}{nhan ? ` (${nhan})` : ''}</span><b className={cx('so', can ? 'text-nguy' : 'text-[#15803D]')}>{can ? `cần thêm ${soVN(can)}` : 'đã đạt'}</b></div>;
          })}
        </section>
        <DienBien ds={chuoi} muc={muc * 100} toiThieu={toiThieu != null ? toiThieu * 100 : null} mk={mk} />
      </div>

      {/* Biểu đồ 3: xếp hạng tổ theo báo cáo vận động + bảng chi tiết */}
      {coVd && <>
        <h3 className="m-0 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Tổ dân phố báo cáo vận động · {nd(dVd!)}<span className="ml-2 font-semibold normal-case tracking-normal text-mo sm:hidden">(cộng dồn · trong ngày)</span></h3>
        {chuaBc.length > 0 && <div className="rounded-xl border border-[#FCA5A5] bg-nguy-nhat px-4 py-2.5 text-[0.8125rem] text-nguy"><b>{chuaBc.length}/{dsTo.length}</b> tổ chưa báo cáo đủ: {chuaBc.map((x) => x.ten).join(', ')}.</div>}
        <section className="overflow-hidden rounded-2xl border border-vien bg-white">
          {/* Điện thoại: danh sách gọn */}
          <div className="divide-y divide-vien sm:hidden">
            {hang.map((x, i) => {
              const m = mkTo(x);
              return (
                <div key={x.to.ma} className="flex flex-col gap-1.5 px-3 py-2.5">
                  <div className="flex items-center gap-2 text-[0.875rem]">
                    {i < 3 && x.vd != null ? <span className="inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white shadow" style={{ background: HUY[i] }}>{i + 1}</span> : <span className="w-[22px] shrink-0 text-center text-xs font-semibold text-mo">{i + 1}</span>}
                    <span className="min-w-0 flex-1 truncate font-bold text-do">{x.ten}</span>
                    <b className="so" style={{ color: m.dam }}>{x.vd != null ? soVN(x.vd) : '—'}</b>
                    {x.phai != null && <span className="so text-xs text-mo">/{soVN(x.phai)}</span>}
                  </div>
                  <div className="ml-[30px] flex items-center gap-2"><Thanh pt={doDai(x)} m={m} /><b className="so w-12 text-right text-xs" style={{ color: m.dam }}>{x.tl != null ? ptVN(x.tl) : ''}</b></div>
                  <div className="ml-[30px] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mo">
                    {x.ngayTang != null && <span>Trong ngày <b className={cx('so', x.ngayTang > 0 ? 'text-[#15803D]' : 'text-nguy')}>{dau(x.ngayTang)}</b></span>}
                    <ChipBc x={x} />
                    {x.ngayThieu && <span className="text-nguy">Chưa BC ngày {x.ngayThieu}</span>}
                    {x.khac && <span>{x.khac}</span>}
                  </div>
                </div>
              );
            })}
            <div className="flex items-center gap-2 bg-[#FAF5F4] px-3 py-2.5 text-[0.875rem] font-extrabold text-do"><span className="flex-1 pl-[30px]">Cộng các tổ</span><span className="so">{soVN(tongVd)}{tongPhai ? <span className="text-xs font-semibold text-mo">/{soVN(tongPhai)}</span> : null}</span><span className="so w-12 text-right text-xs">{tangVd != null ? dau(tangVd) : ''}</span></div>
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[900px] border-collapse text-[0.8125rem]">
              <thead className="bg-[#FAF5F4] text-left text-[0.75rem] text-mo"><tr>
                <th className="w-12 px-2.5 py-2.5 text-center">Hạng</th><th className="px-2.5 py-2.5">Tổ dân phố</th>
                <th className="px-2.5 py-2.5 text-right">Phải thực hiện{!coGiao && <span className="font-normal"> (≈)</span>}</th>
                <th className="px-2.5 py-2.5 text-right">Vận động cộng dồn</th><th className="w-[30%] px-2.5 py-2.5">Tỷ lệ vận động</th>
                <th className="px-2.5 py-2.5 text-right">Trong ngày</th><th className="px-2.5 py-2.5 text-center">Báo cáo</th><th className="px-2.5 py-2.5">Ghi chú</th>
              </tr></thead>
              <tbody>
                {hang.map((x, i) => {
                  const m = mkTo(x);
                  return (
                    <tr key={x.to.ma} className="border-t border-vien">
                      <td className="px-2.5 py-2 text-center">{i < 3 && x.vd != null ? <span className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full text-[11px] font-extrabold text-white shadow" style={{ background: HUY[i] }}>{i + 1}</span> : <span className="font-semibold text-mo">{i + 1}</span>}</td>
                      <td className="whitespace-nowrap px-2.5 py-2 font-bold text-do">{x.ten}</td>
                      <td className="so px-2.5 py-2 text-right">{x.phai != null ? soVN(x.phai) : '—'}</td>
                      <td className="so px-2.5 py-2 text-right font-semibold">{x.vd != null ? soVN(x.vd) : '—'}</td>
                      <td className="px-2.5 py-2"><div className="flex items-center gap-2"><Thanh pt={doDai(x)} m={m} /><b className="so w-14 text-right" style={{ color: m.dam }}>{x.tl != null ? ptVN(x.tl) : '—'}</b></div></td>
                      <td className={cx('so px-2.5 py-2 text-right font-semibold', x.ngayTang == null ? 'text-mo' : x.ngayTang > 0 ? 'text-[#15803D]' : 'text-nguy')}>{x.ngayTang != null ? dau(x.ngayTang) : '—'}</td>
                      <td className="px-2.5 py-2 text-center"><ChipBc x={x} /></td>
                      <td className="min-w-[170px] px-2.5 py-2 text-xs text-mo">{x.ngayThieu && <div className="text-nguy">Chưa BC ngày {x.ngayThieu}</div>}{x.khac}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot><tr className="border-t border-vien bg-[#FAF5F4] font-extrabold text-do">
                <td /><td className="px-2.5 py-2.5">Cộng các tổ</td>
                <td className="so px-2.5 py-2.5 text-right">{tongPhai ? soVN(tongPhai) : '—'}</td>
                <td className="so px-2.5 py-2.5 text-right">{soVN(tongVd)}</td>
                <td className="so px-2.5 py-2.5">{tlPhuong != null ? `Bình quân ${ptVN(tlPhuong)}` : '—'}</td>
                <td className="so px-2.5 py-2.5 text-right">{tangVd != null ? dau(tangVd) : '—'}</td>
                <td className="px-2.5 py-2.5 text-center text-xs">{soBcDu}/{dsTo.length} đủ</td><td />
              </tr></tfoot>
            </table>
          </div>
          <div className="px-3 py-2 text-xs text-mo">
            Vận động: số tổ tự báo cáo, dùng để xếp hạng tổ; đánh giá đạt/chưa đạt theo số toàn phường trên hệ thống. Tỷ lệ = vận động cộng dồn / số phải thực hiện của tổ; màu: xanh trên bình quân các tổ, cam từ 70% bình quân, đỏ thấp hơn.
            {!coGiao && ' Số phải thực hiện (≈) đang tạm phân bổ tổng số toàn phường theo số hộ, chờ cơ quan chủ trì giao số cho từng tổ ở mục Thiết lập.'}
            {!dVdT && ' Cột "Trong ngày" theo tổ tự tính khi có file của 2 ngày liên tiếp.'}
          </div>
        </section>
      </>}
    </div>
  );
}

// Thanh tiến độ 3D tô theo kết quả
function Thanh({ pt, m }: { pt: number; m: MauKQ }) {
  return (
    <div className="h-3 min-w-[72px] flex-1 rounded-full" style={ranh3D}>
      <div className="thanh-chay h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pt))}%`, ...thanh3D(m.nhat, m.chinh, m.dam) }} />
    </div>
  );
}

// Biểu đồ kết hợp: cột = số tăng trong ngày (hệ thống), đường = tỷ lệ toàn phường, vạch đứt = mức giao
function DienBien({ ds, muc, toiThieu, mk }: { ds: { d: string; tl: number; tang: number | null }[]; muc: number; toiThieu: number | null; mk: MauKQ }) {
  const [ref, rong] = useBeRong<HTMLElement>();
  const [id] = useState(() => 'db' + Math.random().toString(36).slice(2, 8));
  // Mỗi điểm tô theo kết quả của ngày đó so với mức giao
  const mDiem = (tl: number) => mauKetQua(tl, muc, toiThieu);
  const W = Math.max(280, rong), H = W < 500 ? 220 : 260, L = 38, R = 44, T = 22, B = 26;
  const gt = [...ds.map((x) => x.tl), muc, ...(toiThieu != null ? [toiThieu] : [])];
  const lo = Math.max(0, Math.floor((Math.min(...gt) - 8) / 10) * 10), hi = Math.min(120, Math.ceil((Math.max(...gt) + 4) / 10) * 10);
  const buocX = (W - L - R) / Math.max(ds.length, 1);
  const X = (i: number) => L + buocX * i + buocX / 2;
  const Y = (v: number) => T + ((hi - v) * (H - T - B)) / (hi - lo || 1);
  const luoi = Array.from({ length: Math.round((hi - lo) / 10) + 1 }, (_, i) => lo + i * 10);
  const mxTang = Math.max(1, ...ds.map((x) => Math.abs(x.tang ?? 0)));
  const caoCot = (H - T - B) * 0.45;
  const buoc = Math.ceil(ds.length / Math.max(3, Math.floor(W / 70)));
  return (
    <section ref={ref} className="flex min-w-0 flex-col gap-1 rounded-2xl border border-vien bg-white p-4">
      <div className="text-sm font-bold">Diễn biến theo ngày</div>
      <div className="flex flex-wrap gap-3 text-xs text-mo">
        <span><i className="mr-1 inline-block h-0.5 w-4 align-middle" style={{ background: mk.chinh }} />Tỷ lệ toàn phường</span>
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-gradient-to-b from-[#4ADE80] to-[#16A34A] align-middle" />Thực hiện trong ngày</span>
        <span><i className="mr-1 inline-block w-4 border-t-2 border-dashed border-[#D4A017] align-middle" />Mức giao</span>
      </div>
      {ds.length === 0 ? <div className="py-10 text-center text-xs text-mo">Chưa có số liệu</div> : (
        <div className="w-full"><svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full">
          <defs>
            <linearGradient id={`${id}v`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={mk.chinh} stopOpacity=".32" /><stop offset="100%" stopColor={mk.chinh} stopOpacity="0" /></linearGradient>
            <linearGradient id={`${id}x`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4ADE80" /><stop offset="100%" stopColor="#16A34A" /></linearGradient>
            <linearGradient id={`${id}d`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#F87171" /><stop offset="100%" stopColor="#C8323A" /></linearGradient>
            <filter id={`${id}b`} x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3" floodColor={mk.chinh} floodOpacity=".35" /></filter>
            <filter id={`${id}c`} x="-30%" y="-10%" width="160%" height="130%"><feDropShadow dx="2" dy="3" stdDeviation="2.5" floodColor="#000" floodOpacity=".18" /></filter>
            <linearGradient id={`${id}xf`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#4ADE80" /><stop offset="45%" stopColor="#22C55E" /><stop offset="100%" stopColor="#15803D" /></linearGradient>
            <linearGradient id={`${id}df`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#F87171" /><stop offset="45%" stopColor="#DC2626" /><stop offset="100%" stopColor="#991B1B" /></linearGradient>
            <radialGradient id={`${id}q`} cx="35%" cy="30%" r="70%"><stop offset="0%" stopColor="#fff" /><stop offset="35%" stopColor={mk.nhat} /><stop offset="100%" stopColor={mk.dam} /></radialGradient>
          </defs>
          {luoi.map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="#EDE9E1" /><text x={L - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#7A6E6C">{v}%</text></g>)}
          {ds.map((x, i) => {
            if (x.tang == null) return null;
            const h = Math.max(3, (Math.abs(x.tang) / mxTang) * caoCot), bw = Math.min(40, buocX * 0.5), dd = Math.min(9, bw * 0.25);
            const x0 = X(i) - bw / 2 - dd / 2, y0 = H - B - h, day0 = H - B, duong = x.tang >= 0;
            return <g key={'c' + x.d} filter={`url(#${id}c)`}>
              <polygon points={`${x0 + bw},${y0} ${x0 + bw + dd},${y0 - dd} ${x0 + bw + dd},${day0 - dd} ${x0 + bw},${day0}`} fill={duong ? '#166534' : '#7F1D1D'} />
              <polygon points={`${x0},${y0} ${x0 + dd},${y0 - dd} ${x0 + bw + dd},${y0 - dd} ${x0 + bw},${y0}`} fill={duong ? '#86EFAC' : '#FCA5A5'} />
              <rect x={x0} y={y0} width={bw} height={h} fill={`url(#${id}${duong ? 'xf' : 'df'})`}><title>{`${nd(x.d)}: ${dau(x.tang)}`}</title></rect>
              <rect x={x0 + 3} y={y0 + 2} width={Math.max(2, bw * 0.18)} height={Math.max(0, h - 4)} fill="rgba(255,255,255,.35)" rx="2" />
              <text x={X(i)} y={y0 - dd - 5} textAnchor="middle" fontSize="11" fontWeight="700" fill={duong ? '#15803D' : '#C8323A'}>{dau(x.tang)}</text>
            </g>;
          })}
          {muc >= lo && muc <= hi && <><line x1={L} x2={W - R} y1={Y(muc)} y2={Y(muc)} stroke="#D4A017" strokeDasharray="6 5" strokeWidth="1.5" /><text x={W - R + 4} y={Y(muc) + 4} fontSize="11" fill="#B98A12">{ptVN(muc, 0)}</text></>}
          {toiThieu != null && toiThieu >= lo && toiThieu <= hi && <><line x1={L} x2={W - R} y1={Y(toiThieu)} y2={Y(toiThieu)} stroke="#9CA3AF" strokeDasharray="3 4" /><text x={W - R + 4} y={Y(toiThieu) + 4} fontSize="11" fill="#7A6E6C">{ptVN(toiThieu, 0)}</text></>}
          {ds.length > 1 && <polygon fill={`url(#${id}v)`} points={`${X(0)},${H - B} ${ds.map((x, i) => `${X(i)},${Y(x.tl)}`).join(' ')} ${X(ds.length - 1)},${H - B}`} />}
          {ds.length > 1 && <polyline fill="none" stroke={mk.dam} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" transform="translate(0 3)" points={ds.map((x, i) => `${X(i)},${Y(x.tl)}`).join(' ')} />}
          {ds.length > 1 && <polyline fill="none" stroke={mk.chinh} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" filter={`url(#${id}b)`} points={ds.map((x, i) => `${X(i)},${Y(x.tl)}`).join(' ')} />}
          {ds.length > 1 && <polyline fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round" transform="translate(0 -1)" points={ds.map((x, i) => `${X(i)},${Y(x.tl)}`).join(' ')} />}
          {ds.map((x, i) => { const md = mDiem(x.tl); return <g key={x.d}><circle cx={X(i)} cy={Y(x.tl)} r="7" fill={md === mk ? `url(#${id}q)` : md.chinh} stroke="#fff" strokeWidth="1.5" filter={`url(#${id}b)`}><title>{`${nd(x.d)}: ${ptVN(x.tl, 2)} · ${md.nhan}`}</title></circle>
            {(i % buoc === 0 || i === ds.length - 1) && <text x={X(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#7A6E6C">{nd(x.d).slice(0, 5)}</text>}</g>; })}
          <text x={X(ds.length - 1)} y={Math.min(Y(ds[ds.length - 1].tl), ds[ds.length - 1].tang != null ? H - B - Math.max(2, (Math.abs(ds[ds.length - 1].tang!) / mxTang) * caoCot) - 16 : 9999) - 12} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={mk.dam}>{ptVN(ds[ds.length - 1].tl, 2)}</text>
        </svg></div>
      )}
    </section>
  );
}
