// Thẻ một chỉ tiêu Đề án 06 — bố cục theo bản demo đã duyệt + biểu đồ kiểu trang theo dõi của tỉnh.
// Một nguồn: file kết quả hằng ngày. Số toàn phường trên hệ thống là số chính; vận động tổ báo cáo chỉ để xếp hạng tổ.
// Tối đa 3 biểu đồ, không trùng nội dung: vòng kết quả hiện tại · diễn biến theo ngày · xếp hạng tổ.
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, Flag, Hourglass, Target, TrendingUp } from 'lucide-react';
import { ngay as nd } from '../lib/dinhDang';
import { DemSo, mauKetQua, NenDong, ranh3D, thanh3D, ptVN, soVN, tachGhiChu, tenNganTo, useBeRong, VongTyLe, type MauKQ } from './ChiTieuDA06';
import { cx } from './ui';
import type { DuLieuTH } from './TongHopDA06';
const BanDo3D = lazy(() => import('./BanDo3D'));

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
  // Số cộng dồn của tổ tại ngày d = lần cập nhật gần nhất tính đến ngày đó (các tổ cập nhật vào ngày khác nhau)
  const vdTo = (d: string | null) => {
    const m = new Map<string, { n: string; v: number }>();
    if (d) vanDong.forEach((x) => { if (x.ngay <= d) { const c = m.get(x.to_dan_pho); if (!c || x.ngay > c.n) m.set(x.to_dan_pho, { n: x.ngay, v: x.so_luong }); } });
    return new Map([...m].map(([k, x]) => [k, x.v]));
  };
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
  // Màu thanh của tổ theo mức hoàn thành so với mức giao (cùng quy ước toàn trang), không theo thứ hạng
  const mkTo = (x: { vd: number | null; tl: number | null }): MauKQ => mauKetQua(x.tl ?? 0, muc * 100, toiThieu != null ? toiThieu * 100 : null);
  const tlPhuong = tongPhai ? (tongVd / tongPhai) * 100 : null;
  // Thanh vẽ theo thang tuyệt đối 0–100%: 8,2% thì dài 8,2%; vạch đứng là mức giao
  const doDai = (x: { vd: number | null; tl: number | null }) => (x.tl != null ? x.tl : x.vd != null ? (x.vd / maxVd) * 100 : 0);
  const vachGiao = coVd && dong.some((x) => x.tl != null) ? muc * 100 : null;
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
      {coVd && xepVd.length > 1 && <> Theo báo cáo của tổ: {xepVd[0].ten} có tỷ lệ hoàn thành cao nhất, {xepVd[xepVd.length - 1].ten} thấp nhất.</>}
      {chuaBc.length > 0 && <> <b>{chuaBc.length}/{dsTo.length}</b> tổ chưa báo cáo đủ: {chuaBc.map((x) => x.ten).join(', ')}.</>}
    </>
  );

  const the = [
    { n: 'Tổng số phải thực hiện', v: <DemSo n={M} />, p: 'Số liệu hệ thống', i: <Target className="h-5 w-5" />, c: 'bg-do/10 text-do', vc: 'text-do' },
    { n: `Chỉ tiêu giao (${ptVN(muc * 100, 0)})`, v: <DemSo n={chiTieuNguoi} />, p: toiThieu != null ? `Tối thiểu ${ptVN(toiThieu * 100, 0)} = ${soVN(Math.ceil(M * toiThieu))}` : 'Số người cần đạt', i: <Flag className="h-5 w-5" />, c: 'bg-[#FFF6DD] text-[#B98A12]', vc: 'text-[#B98A12]' },
    { n: 'Đã thực hiện', v: <DemSo n={D} />, p: `${ptVN(TL, 2)} tổng số`, i: <CheckCircle2 className="h-5 w-5" />, c: 'bg-[#E6F5EC] text-[#1E9E5A]', vc: 'text-[#1E9E5A]' },
    { n: 'Chưa thực hiện', v: <DemSo n={Math.max(0, M - D)} />, p: mucGan ? `Cần thêm ${soVN(canThem(M, D, mucGan[0]))} để đạt ${ptVN(mucGan[0] * 100, 0)}` : 'Đã đạt chỉ tiêu', i: <Hourglass className="h-5 w-5" />, c: 'bg-[#FDF0E1] text-[#D9822B]', vc: 'text-[#D9822B]' },
    { n: 'Thực hiện trong ngày', v: tang != null ? <DemSo n={tang} kieu="dau" /> : '—', p: tang != null && dT ? `So với ${nd(dT)}` : 'Cần số liệu 2 ngày', i: <TrendingUp className="h-5 w-5" />, c: 'bg-[#E9F1FB] text-[#2E6FC4]', vc: 'text-[#2E6FC4]' },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Banner */}
      <section className="noi-len-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#6E1212] via-[#8B1A1A] to-[#B23A22] p-5 text-white sm:p-7">
        <NenDong />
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
            <div className="so text-[3.25rem] font-extrabold leading-none sm:text-[4rem]" style={{ color: TL >= muc * 100 ? '#86EFAC' : '#FFD56A', textShadow: '0 4px 18px rgba(0,0,0,.35)' }}>{nay ? <DemSo n={TL} kieu="pt" /> : '—'}</div>
            <div className="mt-1 text-sm text-[#F6DCD8]">Toàn phường hoàn thành</div>
            {tang != null && <div className={cx('mt-1 text-xs font-bold', tang >= 0 ? 'text-[#BBF7D0]' : 'text-[#FECACA]')}>{tang >= 0 ? '▲' : '▼'} {soVN(Math.abs(tang))} · {tangTl != null ? `${tangTl >= 0 ? '+' : ''}${tangTl.toFixed(2).replace('.', ',')} điểm %` : ''}</div>}
          </div>
        </div>
      </section>

      {/* Thẻ số — toàn bộ là số liệu hệ thống */}
      <div className="xep-hang grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {the.map((k, i) => (
          <div key={k.n} className={cx('bg-white flex items-center gap-2.5 rounded-2xl border border-vien p-3 sm:gap-3 sm:p-3.5', i === 4 && 'col-span-2 sm:col-span-1')}>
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
        <section className="bg-white flex flex-col rounded-2xl border border-vien p-4 sm:p-5">
          <h3 className="m-0 text-[0.9375rem] font-bold">Kết quả thực hiện</h3>
          <div className="flex justify-center py-4">
            <VongTyLe tl={TL} mau={mk.chinh} nen="#EEE9E6" co={168} day={12}>
              <span className="so text-[1.75rem] font-extrabold leading-none" style={{ color: mk.dam }}><DemSo n={TL} kieu="pt" /></span>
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

      {/* Bản đồ 3D của chỉ tiêu này */}
      {coVd && <>
        <h3 className="m-0 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Bản đồ 3D 16 tổ dân phố</h3>
        <Suspense fallback={<div className="flex h-[440px] items-center justify-center rounded-xl border border-vien bg-white text-sm text-mo sm:h-[520px]">Đang tải bản đồ…</div>}>
          <BanDo3D du={du} gon />
        </Suspense>
      </>}

      {/* Biểu đồ 3: xếp hạng tổ theo báo cáo vận động + bảng chi tiết */}
      {coVd && <>
        <h3 className="m-0 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Kết quả theo tổ dân phố · {nd(dVd!)}<span className="ml-2 font-semibold normal-case tracking-normal text-mo sm:hidden">(đã thực hiện/phải thực hiện)</span></h3>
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
                  <div className="ml-[30px] flex items-center gap-2"><Thanh pt={doDai(x)} m={m} vach={vachGiao} /><b className="so w-12 text-right text-xs" style={{ color: m.dam }}>{x.tl != null ? ptVN(x.tl) : ''}</b></div>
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
                <th className="px-2.5 py-2.5 text-right">Đã thực hiện</th><th className="w-[30%] px-2.5 py-2.5">Tỷ lệ hoàn thành{vachGiao != null && <span className="ml-1 font-normal">(vạch: mức giao {ptVN(vachGiao, 0)})</span>}</th>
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
                      <td className="px-2.5 py-2"><div className="flex items-center gap-2"><Thanh pt={doDai(x)} m={m} vach={vachGiao} /><b className="so w-14 text-right" style={{ color: m.dam }}>{x.tl != null ? ptVN(x.tl) : '—'}</b></div></td>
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
            Đã thực hiện: số tổ báo cáo (cộng dồn). Tỷ lệ hoàn thành = đã thực hiện / phải thực hiện của tổ; thanh vẽ theo thang 0–100%, vạch đứng là mức giao; màu theo mức hoàn thành: xanh đạt mức giao, cam gần đạt (từ mức tối thiểu hoặc 75% mức giao), đỏ chưa đạt. Đánh giá đạt/chưa đạt của phường theo số trên hệ thống.
            {!coGiao && ' Số phải thực hiện (≈) đang tạm phân bổ tổng số toàn phường theo số hộ, chờ cơ quan chủ trì giao số cho từng tổ ở mục Thiết lập.'}
            {!dVdT && ' Cột "Trong ngày" theo tổ tự tính khi có file của 2 ngày liên tiếp.'}
          </div>
        </section>
      </>}
    </div>
  );
}

// Thanh tiến độ mảnh, màu theo kết quả
function Thanh({ pt, m, vach }: { pt: number; m: MauKQ; vach?: number | null }) {
  return (
    <div className="relative h-1.5 min-w-[96px] flex-1 rounded-full" style={ranh3D}>
      <div className="thanh-chay h-full rounded-full" style={{ width: `${Math.max(pt > 0 ? 0.8 : 0, Math.min(100, pt))}%`, ...thanh3D(m.nhat, m.chinh, m.dam) }} />
      {vach != null && <span className="absolute -top-1 h-3.5 w-px bg-[#B98A12]" style={{ left: `${Math.min(100, vach)}%` }} title={`Mức giao ${ptVN(vach, 0)}`} />}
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
    <section ref={ref} className="bg-white flex min-w-0 flex-col gap-1 rounded-2xl border border-vien p-4">
      <div className="text-sm font-bold">Diễn biến theo ngày</div>
      <div className="flex flex-wrap gap-3 text-xs text-mo">
        <span><i className="mr-1 inline-block h-0.5 w-4 align-middle" style={{ background: mk.chinh }} />Tỷ lệ toàn phường</span>
        <span><i className="mr-1 inline-block h-2.5 w-1.5 rounded-sm bg-[#16A34A]/60 align-middle" />Thực hiện trong ngày</span>
        <span><i className="mr-1 inline-block w-4 border-t-2 border-dashed border-[#D4A017] align-middle" />Mức giao</span>
      </div>
      {ds.length === 0 ? <div className="py-10 text-center text-xs text-mo">Chưa có số liệu</div> : (
        <div className="w-full"><svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full">
          <defs>
            <linearGradient id={`${id}v`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={mk.chinh} stopOpacity=".16" /><stop offset="100%" stopColor={mk.chinh} stopOpacity="0" /></linearGradient>
            <linearGradient id={`${id}x`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4ADE80" /><stop offset="100%" stopColor="#16A34A" /></linearGradient>
            <linearGradient id={`${id}d`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#F87171" /><stop offset="100%" stopColor="#C8323A" /></linearGradient>
            <filter id={`${id}b`} x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3" floodColor={mk.chinh} floodOpacity=".35" /></filter>
            <filter id={`${id}c`} x="-40%" y="-20%" width="180%" height="140%"><feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#16A34A" floodOpacity=".35" /></filter>
            <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={mk.nhat} /><stop offset="100%" stopColor={mk.dam} /></linearGradient>
            <linearGradient id={`${id}xf`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#86EFAC" /><stop offset="40%" stopColor="#22C55E" /><stop offset="100%" stopColor="#15803D" /></linearGradient>
            <linearGradient id={`${id}df`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FCA5A5" /><stop offset="40%" stopColor="#DC2626" /><stop offset="100%" stopColor="#991B1B" /></linearGradient>
            <radialGradient id={`${id}q`} cx="35%" cy="30%" r="70%"><stop offset="0%" stopColor="#fff" /><stop offset="35%" stopColor={mk.nhat} /><stop offset="100%" stopColor={mk.dam} /></radialGradient>
          </defs>
          {luoi.map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="#EDE9E1" /><text x={L - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#7A6E6C">{v}%</text></g>)}
          {ds.map((x, i) => {
            if (x.tang == null) return null;
            const h = Math.max(2, (Math.abs(x.tang) / mxTang) * caoCot), bw = Math.min(14, buocX * 0.3);
            const y0 = H - B - h, duong = x.tang >= 0;
            return <g key={'c' + x.d}>
              <rect x={X(i) - bw / 2} y={y0} width={bw} height={h} rx="2" fill={duong ? '#16A34A' : '#C8323A'} fillOpacity=".55" className="moc-cot" style={{ animationDelay: `${0.15 + i * 0.06}s` }}><title>{`${nd(x.d)}: ${dau(x.tang)}`}</title></rect>
              <text x={X(i)} y={y0 - 5} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={duong ? '#15803D' : '#C8323A'}>{dau(x.tang)}</text>
            </g>;
          })}
          {muc >= lo && muc <= hi && <><line x1={L} x2={W - R} y1={Y(muc)} y2={Y(muc)} stroke="#D4A017" strokeDasharray="6 5" strokeWidth="1.5" /><text x={W - R + 4} y={Y(muc) + 4} fontSize="11" fill="#B98A12">{ptVN(muc, 0)}</text></>}
          {toiThieu != null && toiThieu >= lo && toiThieu <= hi && <><line x1={L} x2={W - R} y1={Y(toiThieu)} y2={Y(toiThieu)} stroke="#9CA3AF" strokeDasharray="3 4" /><text x={W - R + 4} y={Y(toiThieu) + 4} fontSize="11" fill="#7A6E6C">{ptVN(toiThieu, 0)}</text></>}
          {ds.length > 1 && <polygon className="hien-vung" fill={`url(#${id}v)`} points={`${X(0)},${H - B} ${ds.map((x, i) => `${X(i)},${Y(x.tl)}`).join(' ')} ${X(ds.length - 1)},${H - B}`} />}
          {ds.length > 1 && <polyline pathLength={1} className="ve-duong" fill="none" stroke={mk.chinh} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" points={ds.map((x, i) => `${X(i)},${Y(x.tl)}`).join(' ')} />}
          {ds.map((x, i) => { const md = mDiem(x.tl); return <g key={x.d}><circle cx={X(i)} cy={Y(x.tl)} r="3.5" fill="#fff" stroke={md.chinh} strokeWidth="2" className="no-diem" style={{ animationDelay: `${0.3 + (i / Math.max(1, ds.length - 1)) * 1.2}s` }}><title>{`${nd(x.d)}: ${ptVN(x.tl, 2)} · ${md.nhan}`}</title></circle>
            {(i % buoc === 0 || i === ds.length - 1) && <text x={X(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#7A6E6C">{nd(x.d).slice(0, 5)}</text>}</g>; })}
          <text x={X(ds.length - 1)} y={Math.min(Y(ds[ds.length - 1].tl), ds[ds.length - 1].tang != null ? H - B - Math.max(2, (Math.abs(ds[ds.length - 1].tang!) / mxTang) * caoCot) - 16 : 9999) - 12} textAnchor="middle" fontSize="12" fontWeight="700" fill={mk.dam}>{ptVN(ds[ds.length - 1].tl, 2)}</text>
        </svg></div>
      )}
    </section>
  );
}
