// Trang theo dõi nhanh chỉ tiêu Đề án 06 — mở bằng liên kết riêng /xem/<khoa>, không cần đăng nhập.
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Clock3, Hourglass, Target, TrendingUp, Trophy } from 'lucide-react';
import { loiDe, supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { ngay as nd, ngayGio } from '../lib/dinhDang';
import { mucMau, ptVN, soVN, tenNganCt, tenNganTo, VongTyLe } from '../components/ChiTieuDA06';
import { cx, DangTai } from '../components/ui';
import TongHopDA06, { type THGhi, type THVd } from '../components/TongHopDA06';

type Ct = { ma: string; ten: string; nguong: number; nguong_toi_thieu?: number | null; chu_tri: string | null };
type To = { ma: string; ten: string; so_ho: number; thu_tu: number; vi_do?: number | null; kinh_do?: number | null };
type So = { chi_tieu: string; ngay: string; to_dan_pho: string; mau_so: number; da_lam: number; cap_nhat: string };
type Tinh = { chi_tieu: string; ngay: string; mau_so: number | null; da_lam: number | null; tb_tinh: number | null; danh_gia: string | null };
type GoiDuLieu = { chi_tieu: Ct[]; to_dan_pho: To[]; so_lieu: So[]; tinh: Tinh[]; van_dong?: THVd[]; ghi_chu?: THGhi[] };
const TONG_HOP = '__tong_hop';

export default function TheoDoiCongKhai() {
  const { khoa = '' } = useParams();
  const { data, loi, dangTai } = useDuLieu(async () => {
    const { data: d, error } = await supabase.rpc('ct_tdp_xem_cong_khai', { p_khoa: khoa });
    if (error) throw error;
    return d as GoiDuLieu;
  }, [khoa]);
  const [maCt, setMaCt] = useState('');
  const [ngayChon, setNgayChon] = useState('');

  useEffect(() => { document.title = 'Theo dõi chỉ tiêu Đề án 06 – Phường Nam Đông Hà'; }, []);
  const coSo = useMemo(() => (data?.chi_tieu ?? []).filter((c) => data?.so_lieu.some((s) => s.chi_tieu === c.ma)), [data]);
  // Thẻ theo từng chỉ tiêu: mọi chỉ tiêu có số liệu (tỷ lệ theo tổ, số toàn phường hoặc kết quả vận động)
  const coThe = useMemo(() => (data?.chi_tieu ?? []).filter((c) => data?.so_lieu.some((s) => s.chi_tieu === c.ma) || data?.tinh.some((s) => s.chi_tieu === c.ma) || (data?.van_dong ?? []).some((s) => s.chi_tieu === c.ma)), [data]);
  // Mặc định mở chỉ tiêu có ngày trích xuất mới nhất, cùng ngày thì chỉ tiêu có nhiều kết quả hơn
  useEffect(() => {
    if (maCt || !data) return;
    if ((data.van_dong ?? []).length || data.tinh.length || coSo.length > 1) { setMaCt(TONG_HOP); return; }
    if (!coSo.length) return;
    const diem = (ma: string) => { const s = data.so_lieu.filter((x) => x.chi_tieu === ma); const d = s.reduce((m, x) => (x.ngay > m ? x.ngay : m), ''); return { d, l: s.filter((x) => x.ngay === d).reduce((t, x) => t + x.da_lam, 0) }; };
    setMaCt([...coSo].sort((a, b) => { const x = diem(a.ma), y = diem(b.ma); return y.d.localeCompare(x.d) || y.l - x.l; })[0].ma);
  }, [coSo, maCt, data]);
  const cacNgay = useMemo(() => [...new Set((data?.so_lieu ?? []).filter((s) => s.chi_tieu === maCt).map((s) => s.ngay))].sort(), [data, maCt]);
  useEffect(() => { setNgayChon(cacNgay[cacNgay.length - 1] ?? ''); }, [cacNgay]);

  if (dangTai && !data) return <div className="min-h-dvh bg-nen"><DangTai chu="Đang tải số liệu…" /></div>;
  if (loi) return (
    <div className="flex min-h-dvh items-center justify-center bg-nen p-6">
      <div className="max-w-md rounded-3xl border border-vien bg-white p-6 text-center">
        <img src="/logo.jpg" alt="" className="mx-auto mb-3 h-14 w-14 rounded-2xl" />
        <h1 className="m-0 text-lg font-bold">Không mở được trang theo dõi</h1>
        <p className="mt-2 text-sm text-mo">{loiDe(loi)}. Liên hệ Cơ quan Thường trực BCĐ 57 để được cấp liên kết mới.</p>
      </div>
    </div>
  );
  if (!data) return null;

  const ct = data.chi_tieu.find((c) => c.ma === maCt) ?? null;
  const coHeThong = !!ct && (data.tinh.some((x) => x.chi_tieu === ct.ma) || (data.van_dong ?? []).some((x) => x.chi_tieu === ct.ma));
  const vt = cacNgay.indexOf(ngayChon);
  const ngayTruoc = vt > 0 ? cacNgay[vt - 1] : null;
  const lay = (d: string | null) => new Map(data.so_lieu.filter((s) => s.chi_tieu === maCt && s.ngay === d).map((s) => [s.to_dan_pho, s]));
  const nay = lay(ngayChon), truoc = lay(ngayTruoc);
  const ds = data.to_dan_pho.map((t) => {
    const a = nay.get(t.ma), b = truoc.get(t.ma);
    const mau = a?.mau_so ?? 0, lam = a?.da_lam ?? 0;
    return { ...t, co: !!a, mau, lam, tl: mau ? (lam / mau) * 100 : 0, tang: a && b ? lam - b.da_lam : null, capNhat: a?.cap_nhat ?? null };
  });
  const co = ds.filter((x) => x.co);
  const M = co.reduce((s, x) => s + x.mau, 0), L = co.reduce((s, x) => s + x.lam, 0), TL = M ? (L / M) * 100 : 0;
  const tangTong = co.reduce((s, x) => s + (x.tang ?? 0), 0);
  const nguong = (ct?.nguong ?? 1) * 100;
  const dat = co.filter((x) => x.tl >= nguong).length;
  const xep = [...co].sort((a, b) => b.tl - a.tl);
  const chuaNhap = ds.filter((x) => !x.co);
  const tinh = data.tinh.find((x) => x.chi_tieu === maCt && x.ngay === ngayChon);
  const tinhTl = tinh?.mau_so && tinh.da_lam != null ? (tinh.da_lam / tinh.mau_so) * 100 : null;
  const capNhatCuoi = co.reduce<string | null>((m, x) => (x.capNhat && (!m || x.capNhat > m) ? x.capNhat : m), null);
  const huy = ['#D4A017', '#9AA3AD', '#B5733A'];

  return (
    <div className="min-h-dvh bg-nen pb-10 text-den">
      {/* Thanh trên */}
      <header className="sticky top-0 z-20 border-b border-vien bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-4 py-2.5 sm:px-6">
          <img src="/logo.jpg" alt="" className="h-9 w-9 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[0.9375rem] font-extrabold text-do">BCĐ 57 · Phường Nam Đông Hà</div>
            <div className="truncate text-[11px] text-mo">Theo dõi nhanh chỉ tiêu Đề án 06 · chỉ xem</div>
          </div>
          {capNhatCuoi && <span className="hidden rounded-full bg-nen-2 px-3 py-1 text-xs text-mo sm:inline">Cập nhật {ngayGio(capNhatCuoi)}</span>}
        </div>
      </header>

      <main className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 pt-4 sm:px-6 sm:pt-5">
        {/* Chọn chỉ tiêu + ngày */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="-mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 pb-1">
            <button onClick={() => setMaCt(TONG_HOP)}
              className={cx('shrink-0 rounded-xl border px-3.5 py-2 text-sm font-semibold transition', maCt === TONG_HOP ? 'border-do bg-do text-white shadow-sm shadow-do/20' : 'border-vien-2 bg-white text-mo-2 hover:bg-nen-2')}>
              Tổng hợp
            </button>
            {coThe.map((c) => (
              <button key={c.ma} onClick={() => setMaCt(c.ma)}
                className={cx('shrink-0 rounded-xl border px-3.5 py-2 text-sm font-semibold transition', c.ma === maCt ? 'border-do bg-do text-white shadow-sm shadow-do/20' : 'border-vien-2 bg-white text-mo-2 hover:bg-nen-2')}>
                {tenNganCt(c.ma, c.ten)}
              </button>
            ))}
          </div>
          {maCt !== TONG_HOP && !coHeThong && cacNgay.length > 0 && (
            <select value={ngayChon} onChange={(e) => setNgayChon(e.target.value)} className="min-h-10 rounded-xl border border-vien-2 bg-white px-3 text-sm font-semibold">
              {[...cacNgay].reverse().map((d) => <option key={d} value={d}>Ngày {nd(d)}</option>)}
            </select>
          )}
        </div>

        {maCt === TONG_HOP ? (
          <TongHopDA06 du={{ dsCt: data.chi_tieu, dsTo: data.to_dan_pho, soLieu: data.so_lieu, tinh: data.tinh, vanDong: data.van_dong ?? [], ghiChu: data.ghi_chu ?? [] }} />
        ) : !ct ? null : <>
          {coHeThong && (
            <TongHopDA06 tieuDe={ct.ten} du={{ dsCt: [ct], dsTo: data.to_dan_pho, soLieu: data.so_lieu.filter((x) => x.chi_tieu === ct.ma), tinh: data.tinh.filter((x) => x.chi_tieu === ct.ma), vanDong: (data.van_dong ?? []).filter((x) => x.chi_tieu === ct.ma), ghiChu: data.ghi_chu ?? [] }} />
          )}
          {ngayChon && <>
          {coHeThong ? (
            <section className="mt-2 flex flex-wrap items-center gap-3 rounded-2xl border border-vien bg-white p-4">
              <div className="min-w-0 flex-1">
                <h2 className="m-0 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Tỷ lệ theo danh sách rà soát của các tổ dân phố</h2>
                <div className="mt-1 text-[0.8125rem] text-mo">Tính trên danh sách rà soát của tổ (khác số toàn phường trên hệ thống ở trên) · <b className="so text-den">{soVN(L)}/{soVN(M)}</b> · <b className="so text-do">{ptVN(TL)}</b></div>
              </div>
              <select value={ngayChon} onChange={(e) => setNgayChon(e.target.value)} className="min-h-10 rounded-xl border border-vien-2 bg-white px-3 text-sm font-semibold">
                {[...cacNgay].reverse().map((d) => <option key={d} value={d}>Ngày {nd(d)}</option>)}
              </select>
            </section>
          ) : <section className="noi-len-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#6E1212] via-[#8B1A1A] to-[#B23A22] p-5 text-white sm:p-7">
            <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(232,178,58,.38),transparent_65%)]" />
            <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F0C9C4]">◉ Ban Chỉ đạo 57 · Phường Nam Đông Hà</div>
                <h1 className="m-0 mt-2 max-w-[640px] text-[1.5rem] font-extrabold leading-tight sm:text-[2rem]">Tiến độ {ct.ten.charAt(0).toLowerCase() + ct.ten.slice(1)}</h1>
                <p className="mt-2 text-[0.875rem] text-[#F6DCD8]">{ct.chu_tri ? <>Chỉ tiêu do <b className="text-white">{ct.chu_tri}</b> chủ trì theo dõi · </> : null}phấn đấu đạt <b className="text-[#FFD56A]">{ptVN(nguong, 0)}</b></p>
                <div className="mt-3 flex flex-wrap gap-2 text-[0.8125rem]">
                  <span className="rounded-lg border border-white/25 bg-white/15 px-2.5 py-1 font-semibold">📅 Ngày trích xuất {nd(ngayChon)}</span>
                  <span className="rounded-lg border border-white/25 bg-white/15 px-2.5 py-1 font-semibold">{co.length}/{ds.length} tổ dân phố</span>
                  {ngayTruoc && <span className="rounded-lg border border-white/25 bg-white/15 px-2.5 py-1 font-semibold">So với {nd(ngayTruoc)}</span>}
                </div>
              </div>
              <div className="shrink-0 text-left md:text-right">
                <div className="so text-[3.25rem] font-extrabold leading-none text-[#FFD56A] sm:text-[4rem]">{ptVN(TL)}</div>
                <div className="mt-1 text-sm text-[#F6DCD8]">Toàn phường hoàn thành</div>
                {tinhTl != null && <div className="mt-2 text-xs text-[#F6DCD8]">Hệ thống: <b className="text-white">{ptVN(tinhTl, 2)}</b>{tinh?.tb_tinh != null && <> · TB tỉnh <b className="text-white">{ptVN(Number(tinh.tb_tinh), 2)}</b></>}</div>}
              </div>
            </div>
          </section>}

          {/* Thẻ số */}
          <div className="xep-hang grid grid-cols-2 gap-3 md:grid-cols-5">
            {[
              { n: 'Tổng chỉ tiêu', v: soVN(M), i: <Target className="h-5 w-5" />, c: 'bg-do/10 text-do', vc: 'text-do' },
              { n: 'Đã thực hiện', v: soVN(L), i: <CheckCircle2 className="h-5 w-5" />, c: 'bg-[#E6F5EC] text-[#1E9E5A]', vc: 'text-[#1E9E5A]' },
              { n: 'Chưa thực hiện', v: soVN(Math.max(0, M - L)), i: <Hourglass className="h-5 w-5" />, c: 'bg-[#FDF0E1] text-[#D9822B]', vc: 'text-[#D9822B]' },
              { n: 'Tăng so kỳ trước', v: ngayTruoc ? (tangTong >= 0 ? '+' : '') + soVN(tangTong) : '—', i: <TrendingUp className="h-5 w-5" />, c: 'bg-[#E9F1FB] text-[#2E6FC4]', vc: 'text-[#2E6FC4]' },
              { n: `TDP đạt ≥ ${ptVN(nguong, 0)}`, v: <>{dat}<span className="text-base text-mo">/{ds.length}</span></>, i: <Trophy className="h-5 w-5" />, c: 'bg-[#FFF6DD] text-[#B98A12]', vc: 'text-[#B98A12]' },
            ].map((k, i) => (
              <div key={k.n} className={cx('flex items-center gap-3 rounded-2xl border border-vien bg-white p-3.5', i === 4 && 'col-span-2 md:col-span-1')}>
                <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', k.c)}>{k.i}</span>
                <div className="min-w-0"><div className="truncate text-xs text-mo">{k.n}</div><div className={cx('so text-[1.5rem] font-extrabold leading-tight', k.vc)}>{k.v}</div></div>
              </div>
            ))}
          </div>

          {/* Nhận xét tự động */}
          {xep.length > 0 && (
            <div className="rounded-2xl border border-[#F2DFA8] bg-[#FFF8E6] px-4 py-3 text-[0.875rem] leading-relaxed text-[#5a4610]">
              <b>Nhận xét ngày {nd(ngayChon)}:</b> toàn phường đạt {soVN(L)}/{soVN(M)} ({ptVN(TL)}){ngayTruoc ? <>, {tangTong >= 0 ? 'tăng' : 'giảm'} {soVN(Math.abs(tangTong))} so với ngày {nd(ngayTruoc)}</> : null}. {tenNganTo(xep[0].ten)} dẫn đầu ({ptVN(xep[0].tl)}); {tenNganTo(xep[xep.length - 1].ten)} thấp nhất ({ptVN(xep[xep.length - 1].tl)}), còn {soVN(Math.max(0, xep[xep.length - 1].mau - xep[xep.length - 1].lam))} trường hợp.
              {chuaNhap.length > 0 && <> <b>{chuaNhap.length}/{ds.length}</b> tổ dân phố chưa có số liệu ({chuaNhap.map((x) => tenNganTo(x.ten)).join(', ')}).</>}
            </div>
          )}

          {/* Vòng + xếp hạng */}
          <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
            <section className="flex flex-col rounded-2xl border border-vien bg-white p-4 sm:p-5">
              <h2 className="m-0 text-[0.9375rem] font-bold">Kết quả thực hiện</h2>
              <div className="flex justify-center py-5">
                <VongTyLe tl={TL} mau="#8B1A1A" nen="#F0C98A" co={190} day={26}>
                  <span className="so text-[2rem] font-extrabold leading-none">{ptVN(TL)}</span>
                  <span className="mt-1 text-xs text-mo">Hoàn thành</span>
                </VongTyLe>
              </div>
              {[['Đã thực hiện', soVN(L), ptVN(TL), '#8B1A1A'], ['Chưa thực hiện', soVN(Math.max(0, M - L)), ptVN(Math.max(0, 100 - TL)), '#F0C98A'], ['Số tổ có số liệu', `${co.length}/${ds.length}`, '', '']].map(([a, b, c, m]) => (
                <div key={a} className="flex items-center justify-between border-t border-vien py-2.5 text-sm">
                  <span className="flex items-center gap-2">{m && <i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: m }} />}{a}</span>
                  <span><b className="so">{b}</b>{c && <span className="so ml-2 text-mo">{c}</span>}</span>
                </div>
              ))}
            </section>
            <section className="flex min-w-0 flex-col rounded-2xl border border-vien bg-white p-4 sm:p-5">
              <h2 className="m-0 mb-3 text-[0.9375rem] font-bold">Xếp hạng {ds.length} tổ dân phố</h2>
              <div className="xep-hang flex flex-col gap-2">
                {xep.map((x, i) => {
                  const m = mucMau(x.tl, nguong, TL);
                  return (
                    <div key={x.ma} className="grid grid-cols-[26px_minmax(92px,150px)_1fr_56px] items-center gap-2 text-[0.8125rem] sm:gap-3">
                      {i < 3 ? <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full text-[11px] font-extrabold text-white" style={{ background: huy[i] }}>{i + 1}</span> : <span className="text-center font-semibold text-mo">{i + 1}</span>}
                      <span className="truncate font-semibold">{tenNganTo(x.ten)}{x.tl < TL && <span className="ml-1 text-nguy">⚠</span>}</span>
                      <div className="h-2.5 overflow-hidden rounded-full bg-[#F1ECEA]"><div className={cx('thanh-chay h-full rounded-full', m.nen)} style={{ width: `${Math.min(100, x.tl)}%` }} /></div>
                      <b className={cx('so text-right', m.chu)}>{ptVN(x.tl)}</b>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-4 text-[11px] text-mo">
                <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-nguy align-middle" />Dưới TB phường</span>
                <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#D97706] align-middle" />Từ TB phường</span>
                <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#16A34A] align-middle" />Đạt {ptVN(nguong, 0)}</span>
              </div>
            </section>
          </div>

          {/* Bảng */}
          <section className="overflow-hidden rounded-2xl border border-vien bg-white">
            <h2 className="m-0 px-4 pb-2 pt-4 text-[0.9375rem] font-bold">Danh sách theo tổ dân phố</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-[0.8125rem]">
                <thead className="bg-[#FAF5F4] text-left text-[0.75rem] text-mo"><tr>
                  <th className="px-3 py-2.5 text-center">STT</th><th className="px-3 py-2.5">Tổ dân phố</th><th className="px-3 py-2.5 text-right">Chỉ tiêu</th><th className="px-3 py-2.5 text-right">Đã thực hiện</th><th className="px-3 py-2.5 text-right">Chưa</th><th className="px-3 py-2.5 text-right">+ kỳ này</th><th className="w-[220px] px-3 py-2.5">Tỷ lệ</th><th className="px-3 py-2.5">Cập nhật</th>
                </tr></thead>
                <tbody>
                  {[...xep, ...chuaNhap].map((x, i) => {
                    const m = mucMau(x.tl, nguong, TL);
                    return (
                      <tr key={x.ma} className="border-t border-vien">
                        <td className="px-3 py-2.5 text-center text-mo">{i + 1}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-bold text-do">{tenNganTo(x.ten)}</td>
                        <td className="so px-3 py-2.5 text-right">{x.co ? soVN(x.mau) : '—'}</td>
                        <td className="so px-3 py-2.5 text-right font-semibold text-[#1E9E5A]">{x.co ? soVN(x.lam) : '—'}</td>
                        <td className="so px-3 py-2.5 text-right font-semibold text-[#D9822B]">{x.co ? soVN(Math.max(0, x.mau - x.lam)) : '—'}</td>
                        <td className="so px-3 py-2.5 text-right">{x.tang == null ? '—' : (x.tang > 0 ? '+' : '') + soVN(x.tang)}</td>
                        <td className="px-3 py-2.5">{x.co ? <div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F1ECEA]"><div className={cx('h-full rounded-full', m.nen)} style={{ width: `${Math.min(100, x.tl)}%` }} /></div><b className={cx('so w-14 text-right', m.chu)}>{ptVN(x.tl)}</b></div> : <span className="rounded-md bg-nguy-nhat px-2 py-0.5 text-[11px] font-semibold text-nguy">Chưa nhập</span>}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs text-mo">{x.capNhat ? ngayGio(x.capNhat) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot><tr className="border-t border-vien bg-[#FAF5F4] font-extrabold text-do">
                  <td /><td className="px-3 py-2.5">Toàn phường</td><td className="so px-3 py-2.5 text-right">{soVN(M)}</td><td className="so px-3 py-2.5 text-right">{soVN(L)}</td><td className="so px-3 py-2.5 text-right">{soVN(Math.max(0, M - L))}</td><td className="so px-3 py-2.5 text-right">{ngayTruoc ? (tangTong >= 0 ? '+' : '') + soVN(tangTong) : '—'}</td><td className="so px-3 py-2.5">{ptVN(TL)}</td><td />
                </tr></tfoot>
              </table>
            </div>
          </section>
          </>}
        </>}

        <footer className="flex items-center justify-center gap-1.5 pt-2 text-center text-xs text-mo">
          <Clock3 className="h-3.5 w-3.5" /> Trang chỉ xem · số liệu do cơ quan chủ trì cập nhật trên hệ thống điều hành BCĐ 57
        </footer>
      </main>
    </div>
  );
}
