// Nhập số liệu chỉ tiêu Đề án 06 trực tiếp trên web (cơ quan chủ trì) và theo dõi việc nhập hằng ngày.
import { useEffect, useMemo, useState } from 'react';
import { Bell, Save } from 'lucide-react';
import { loiDe, supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { homNayVN, ngay as nd } from '../lib/dinhDang';
import { soVN, tenNganCt, tenNganTo } from './ChiTieuDA06';
import { cx, DangTai, HopLoi, Nut } from './ui';
import type { THGhi, THGiao, THTinh, THVd } from './TongHopDA06';

type Ct = { ma: string; ten: string; nguong: number; chu_tri_id: string | null; hoat_dong: boolean };
type To = { ma: string; ten: string; so_ho: number; thu_tu: number };
type DuLieu = { tinh: THTinh[]; vanDong: THVd[]; ghiChu: THGhi[]; giao: THGiao[] };
const so = (s: string) => (s === '' ? null : Number(s));
const pt = (n: number) => n.toFixed(1).replace('.', ',') + '%';
const oSo = 'h-9 w-full rounded-md border px-2 text-right font-semibold outline-none focus:border-do';

// ===== Nhập trực tiếp =====
export function NhapTrucTiep<C extends Ct>({ dsCt, dsTo, du, nhapDuoc, xong }: { dsCt: C[]; dsTo: To[]; du: DuLieu; nhapDuoc: (c: C) => boolean; xong: () => Promise<void> }) {
  const duocNhap = dsCt.filter((c) => c.hoat_dong && nhapDuoc(c));
  const [maCt, setMaCt] = useState(duocNhap[0]?.ma ?? '');
  const [ngayN, setNgayN] = useState(homNayVN());
  const [ht, setHt] = useState({ mau: '', da: '' });
  const [o, setO] = useState<Record<string, { da: string; ghi: string }>>({});
  const [ghiGoc, setGhiGoc] = useState<Record<string, string>>({});
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [daLuu, setDaLuu] = useState(false);
  const ct = duocNhap.find((c) => c.ma === maCt) ?? null;

  // Ngày liền trước có số liệu của chỉ tiêu (để so sánh, tính số trong ngày)
  const truoc = useMemo(() => {
    const vd = du.vanDong.filter((v) => v.chi_tieu === maCt && v.ngay < ngayN);
    const d = [...new Set(vd.map((v) => v.ngay))].sort().pop() ?? null;
    const htT = du.tinh.filter((t) => t.chi_tieu === maCt && t.ngay < ngayN && t.da_lam != null).sort((a, b) => a.ngay.localeCompare(b.ngay)).pop() ?? null;
    return { d, vd: new Map(vd.filter((v) => v.ngay === d).map((v) => [v.to_dan_pho, v.so_luong])), ht: htT };
  }, [du, maCt, ngayN]);

  // Nạp số đã có của ngày đang chọn
  useEffect(() => {
    const htN = du.tinh.find((t) => t.chi_tieu === maCt && t.ngay === ngayN);
    const mauGanNhat = du.tinh.filter((t) => t.chi_tieu === maCt && t.mau_so && t.ngay <= ngayN).sort((a, b) => a.ngay.localeCompare(b.ngay)).pop()?.mau_so;
    setHt({ mau: String(htN?.mau_so ?? mauGanNhat ?? ''), da: htN?.da_lam != null ? String(htN.da_lam) : '' });
    const g: Record<string, string> = {};
    const m: Record<string, { da: string; ghi: string }> = {};
    dsTo.forEach((t) => {
      const v = du.vanDong.find((x) => x.chi_tieu === maCt && x.ngay === ngayN && x.to_dan_pho === t.ma);
      const gc = du.ghiChu.find((x) => x.ngay === ngayN && x.to_dan_pho === t.ma)?.ghi_chu ?? '';
      g[t.ma] = gc; m[t.ma] = { da: v ? String(v.so_luong) : '', ghi: gc };
    });
    setO(m); setGhiGoc(g); setLoi(null); setDaLuu(false);
  }, [du, maCt, ngayN, dsTo]);

  if (!duocNhap.length) return <div className="rounded-xl border border-vien bg-white p-5 text-sm text-mo">Tài khoản chưa được giao chủ trì chỉ tiêu nào. Cơ quan Thường trực giao ở mục Thiết lập.</div>;

  const M = so(ht.mau), D = so(ht.da);
  const tl = M && D != null ? (D / M) * 100 : null;
  const tangHt = D != null && truoc.ht?.da_lam != null ? D - truoc.ht.da_lam : null;
  const giaoTo = new Map(du.giao.filter((g) => g.chi_tieu === maCt).map((g) => [g.to_dan_pho, g.so_phai]));
  const tongHo = dsTo.reduce((a, t) => a + t.so_ho, 0);
  const dong = dsTo.map((t) => {
    const v = o[t.ma] ?? { da: '', ghi: '' };
    const da = so(v.da), tr = truoc.vd.get(t.ma) ?? null;
    const phai = giaoTo.get(t.ma) ?? (giaoTo.size === 0 && M && tongHo ? Math.round((M * t.so_ho) / tongHo) : null);
    return { t, v, da, tr, phai, tang: da != null && tr != null ? da - tr : null, tl: da != null && phai ? (da / phai) * 100 : null };
  });
  const daNhap = dong.filter((x) => x.da != null).length;
  const giam = dong.filter((x) => x.tang != null && x.tang < 0);
  const tongDa = dong.reduce((a, x) => a + (x.da ?? 0), 0), tongTang = dong.reduce((a, x) => a + (x.tang ?? 0), 0);
  const daCo = du.vanDong.some((v) => v.chi_tieu === maCt && v.ngay === ngayN) || du.tinh.some((t) => t.chi_tieu === maCt && t.ngay === ngayN);
  const sua = (ma: string, k: 'da' | 'ghi', val: string) => setO((s) => ({ ...s, [ma]: { ...s[ma], [k]: k === 'da' ? val.replace(/[^\d]/g, '') : val } }));

  const luu = async () => {
    if (!ct) return;
    if (D != null && !M) { setLoi('Nhập "Tổng số phải thực hiện" của toàn phường.'); return; }
    if (D == null && daNhap === 0) { setLoi('Chưa có số liệu nào để lưu.'); return; }
    setDang(true); setLoi(null);
    try {
      const { error } = await supabase.rpc('luu_ct_tdp_tong_hop', {
        p_ngay: ngayN, p_cach: 'truc_tiep',
        p_van_dong: dsTo.map((t) => ({ chi_tieu: ct.ma, to_dan_pho: t.ma, so_luong: o[t.ma]?.da ?? '' })),
        p_he_thong: D != null || M ? [{ chi_tieu: ct.ma, mau_so: ht.mau, da_lam: ht.da, vd_tang_ngay: truoc.d && daNhap ? String(tongTang) : '' }] : [],
        p_ghi_chu: dsTo.filter((t) => (o[t.ma]?.ghi ?? '') !== (ghiGoc[t.ma] ?? '')).map((t) => ({ to_dan_pho: t.ma, ghi_chu: o[t.ma]?.ghi ?? '' })),
      });
      if (error) throw error;
      await xong(); setDaLuu(true);
    } catch (e) { setLoi(loiDe(e)); } finally { setDang(false); }
  };

  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-vien bg-white px-4 py-3 text-[0.8125rem]">
        <label className="flex items-center gap-2 text-mo">Chỉ tiêu
          <select value={maCt} onChange={(e) => setMaCt(e.target.value)} className="h-9 rounded-md border border-vien-2 bg-white px-2 font-semibold text-den">
            {duocNhap.map((c) => <option key={c.ma} value={c.ma}>{tenNganCt(c.ma, c.ten)}</option>)}
          </select></label>
        <label className="flex items-center gap-2 text-mo">Ngày số liệu
          <input type="date" value={ngayN} max={homNayVN()} onChange={(e) => e.target.value && setNgayN(e.target.value)} className="h-9 rounded-md border border-vien-2 bg-white px-2 font-semibold text-den" /></label>
        <span className={cx('rounded px-2 py-0.5 text-xs font-semibold', daCo ? 'bg-[#DBEAFE] text-[#1D4ED8]' : 'bg-[#FEF3C7] text-[#B45309]')}>{daCo ? 'Đã có số liệu ngày này – lưu sẽ cập nhật' : 'Chưa nhập ngày này'}</span>
        <span className="text-mo sm:ml-auto">{truoc.d ? `So sánh với ngày ${nd(truoc.d)}` : 'Chưa có ngày trước để so sánh'}</span>
      </section>

      <section className="overflow-hidden rounded-xl border border-vien bg-white">
        <div className="px-4 py-3"><div className="text-[0.9375rem] font-semibold">1. Số liệu toàn phường (hệ thống)</div><div className="text-xs text-mo">Theo hệ thống/ báo cáo của tỉnh; dùng để đánh giá đạt, chưa đạt.</div></div>
        <div className="grid grid-cols-2 gap-px border-t border-vien bg-vien lg:grid-cols-4">
          <label className="bg-white px-4 py-3 text-xs text-mo">Tổng số phải thực hiện<input inputMode="numeric" value={ht.mau} onChange={(e) => setHt({ ...ht, mau: e.target.value.replace(/[^\d]/g, '') })} className={cx(oSo, 'mt-1 border-vien-2 text-den')} /></label>
          <label className="bg-white px-4 py-3 text-xs text-mo">Đã thực hiện (cộng dồn)<input inputMode="numeric" value={ht.da} onChange={(e) => setHt({ ...ht, da: e.target.value.replace(/[^\d]/g, '') })} className={cx(oSo, 'mt-1 border-[#E9CF7A] bg-[#FFFBEA] text-den')} /></label>
          <div className="bg-white px-4 py-3"><div className="text-xs text-mo">Tỷ lệ hoàn thành · tự tính</div><b className={cx('so text-[1.375rem]', tl == null ? 'text-mo' : ct && tl >= ct.nguong * 100 ? 'text-[#15803D]' : 'text-nguy')}>{tl != null ? pt(tl) : '—'}</b>{ct && <span className="ml-1 text-xs text-mo">mức giao {Math.round(ct.nguong * 100)}%</span>}</div>
          <div className="bg-white px-4 py-3"><div className="text-xs text-mo">Thực hiện trong ngày · tự tính</div><b className={cx('so text-[1.375rem]', tangHt == null ? 'text-mo' : tangHt >= 0 ? 'text-[#15803D]' : 'text-nguy')}>{tangHt != null ? (tangHt > 0 ? '+' : '') + soVN(tangHt) : '—'}</b></div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-vien bg-white">
        <div className="flex flex-wrap items-end justify-between gap-2 px-4 py-3">
          <div><div className="text-[0.9375rem] font-semibold">2. Số liệu theo tổ dân phố</div><div className="text-xs text-mo">Nhập số <b>đã thực hiện cộng dồn</b> đến ngày; số trong ngày và tỷ lệ tự tính. Để trống nếu tổ chưa báo cáo.</div></div>
          <span className="text-xs text-mo">Đã nhập <b className="text-den">{daNhap}/{dsTo.length}</b> tổ</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-[0.8125rem]">
            <thead className="bg-nen-2 text-left text-[0.75rem] text-mo"><tr>
              <th className="px-3 py-2">Tổ dân phố</th><th className="px-3 py-2 text-right">Phải thực hiện{giaoTo.size ? '' : ' (≈)'}</th><th className="px-3 py-2 text-right">{truoc.d ? `Đã thực hiện ${nd(truoc.d).slice(0, 5)}` : 'Ngày trước'}</th>
              <th className="w-[130px] px-3 py-2 text-right">Đã thực hiện {nd(ngayN).slice(0, 5)}</th><th className="px-3 py-2 text-right">Trong ngày</th><th className="px-3 py-2 text-right">Tỷ lệ</th><th className="w-[30%] px-3 py-2">Ghi chú</th>
            </tr></thead>
            <tbody>{dong.map((x) => (
              <tr key={x.t.ma} className="border-t border-vien">
                <td className="whitespace-nowrap px-3 py-1.5 font-semibold">{tenNganTo(x.t.ten)}</td>
                <td className="so px-3 py-1.5 text-right text-mo">{x.phai != null ? soVN(x.phai) : '—'}</td>
                <td className="so px-3 py-1.5 text-right text-mo">{x.tr != null ? soVN(x.tr) : '—'}</td>
                <td className="px-3 py-1.5"><input inputMode="numeric" value={x.v.da} placeholder="chưa nhập" onChange={(e) => sua(x.t.ma, 'da', e.target.value)}
                  className={cx(oSo, x.tang != null && x.tang < 0 ? 'border-nguy bg-nguy-nhat' : 'border-[#E9CF7A] bg-[#FFFBEA]', 'placeholder:font-normal placeholder:text-[#B9AFA9]')} /></td>
                <td className={cx('so px-3 py-1.5 text-right font-semibold', x.tang == null ? 'text-mo' : x.tang < 0 ? 'text-nguy' : 'text-[#15803D]')}>{x.tang != null ? (x.tang > 0 ? '+' : '') + soVN(x.tang) : '—'}</td>
                <td className="so px-3 py-1.5 text-right">{x.tl != null ? pt(x.tl) : '—'}</td>
                <td className="px-3 py-1.5"><input value={x.v.ghi} placeholder="Ghi chú, khó khăn…" onChange={(e) => sua(x.t.ma, 'ghi', e.target.value)} className="h-9 w-full rounded-md border border-vien-2 px-2 outline-none focus:border-do" /></td>
              </tr>
            ))}</tbody>
            <tfoot><tr className="border-t border-vien bg-nen-2 font-bold"><td className="px-3 py-2">Cộng các tổ</td><td /><td className="so px-3 py-2 text-right">{soVN(dong.reduce((a, x) => a + (x.tr ?? 0), 0))}</td><td className="so px-3 py-2 text-right">{soVN(tongDa)}</td><td className="so px-3 py-2 text-right">{truoc.d ? (tongTang > 0 ? '+' : '') + soVN(tongTang) : '—'}</td><td /><td className="px-3 py-2 text-xs font-normal text-mo">{dsTo.length - daNhap} tổ chưa nhập</td></tr></tfoot>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-vien px-4 py-3">
          <div className="text-xs">
            {giam.length > 0 && <div className="text-nguy">⚠ {giam.map((x) => `${tenNganTo(x.t.ten)} (${soVN(x.tr!)} → ${soVN(x.da!)})`).join(', ')}: số mới thấp hơn ngày trước, kiểm tra lại.</div>}
            {loi && <div className="text-nguy">{loi}</div>}
            {daLuu && !loi && <div className="font-semibold text-[#15803D]">Đã lưu số liệu ngày {nd(ngayN)}.</div>}
          </div>
          <Nut kieu="chinh" icon={<Save className="h-4 w-4" />} dangChay={dang} onClick={luu}>Lưu số liệu ngày {nd(ngayN)}</Nut>
        </div>
      </section>
    </div>
  );
}

// ===== Theo dõi nhập liệu =====
type NhatKy = { chi_tieu: string; ngay: string; cach: 'file' | 'truc_tiep'; so_to: number; co_he_thong: boolean; luc: string; nguoi: string | null; don_vi: string | null };
const gioVN = (iso: string) => new Date(iso).toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).slice(0, 16); // "YYYY-MM-DD HH:mm"

export function TheoDoiNhap({ dsCt, dv, quanTri }: { dsCt: Ct[]; dv: { id: string; ten: string }[]; quanTri: boolean }) {
  const homNay = homNayVN();
  const [thang, setThang] = useState(homNay.slice(0, 7));
  const tu = `${thang}-01`;
  const soNgay = new Date(Number(thang.slice(0, 4)), Number(thang.slice(5, 7)), 0).getDate();
  const den = `${thang}-${String(soNgay).padStart(2, '0')}`;
  const dl = useDuLieu(async () => {
    const { data, error } = await supabase.rpc('ct_tdp_theo_doi_nhap', { p_tu: tu, p_den: den });
    if (error) throw error;
    return data as { han: string; nhat_ky: NhatKy[] };
  }, [tu, den]);
  const [han, setHan] = useState('');
  useEffect(() => { if (dl.data) setHan(dl.data.han); }, [dl.data]);
  const [tb, setTb] = useState<string | null>(null);
  const [dang, setDang] = useState(false);

  if (dl.loi) return <HopLoi loi={dl.loi} taiLai={dl.taiLai} />;
  if (!dl.data) return <DangTai />;
  const { nhat_ky: nk } = dl.data;
  const hanNhap = dl.data.han;
  const cts = dsCt.filter((c) => c.hoat_dong);
  const gioNay = gioVN(new Date().toISOString());

  // Trạng thái từng ngày: d = đúng hạn, t = trễ hạn, c = không nhập, x = chưa tới/ nghỉ
  const ngayCua = (i: number) => `${thang}-${String(i).padStart(2, '0')}`;
  // Chỉ tính từ ngày chỉ tiêu bắt đầu có nhật ký (trước đó chưa theo dõi)
  const batDau = (ma: string) => nk.filter((k) => k.chi_tieu === ma).map((k) => k.ngay).sort()[0] ?? null;
  const trangThai = (ma: string, d: string) => {
    const bd = batDau(ma);
    if (!bd || d < bd) return 'x';
    const ds = nk.filter((k) => k.chi_tieu === ma && k.ngay === d);
    if (ds.length) { const som = ds.map((k) => gioVN(k.luc)).sort()[0]; return som <= `${d} ${hanNhap}` ? 'd' : 't'; }
    const thu = new Date(d + 'T00:00:00').getDay();
    if (d > homNay || (d === homNay && gioNay <= `${d} ${hanNhap}`)) return 'x';
    if (thu === 0 || thu === 6) return 'x';
    return 'c';
  };
  const bang = cts.map((c) => {
    const tt = Array.from({ length: soNgay }, (_, i) => trangThai(c.ma, ngayCua(i + 1)));
    const cuoi = nk.find((k) => k.chi_tieu === c.ma);
    return { c, tt, dung: tt.filter((x) => x === 'd').length, tre: tt.filter((x) => x === 't').length, bo: tt.filter((x) => x === 'c').length, cuoi, homNay: nk.some((k) => k.chi_tieu === c.ma && k.ngay === homNay) };
  });
  const tong = bang.reduce((a, b) => ({ d: a.d + b.dung, t: a.t + b.tre, c: a.c + b.bo }), { d: 0, t: 0, c: 0 });
  const tlDung = tong.d + tong.t + tong.c ? (tong.d / (tong.d + tong.t + tong.c)) * 100 : null;
  const tenDv = (id: string | null) => dv.find((d) => d.id === id)?.ten ?? 'Chưa giao';
  const MAU: Record<string, string> = { d: 'bg-[#16A34A] text-white', t: 'bg-[#F59E0B] text-white', c: 'bg-[#FECACA] text-[#991B1B]', x: 'bg-[#F3EFEC] text-transparent' };

  const nhac = async () => {
    setDang(true); setTb(null);
    try { const { data, error } = await supabase.rpc('ct_tdp_nhac_nhap', { p_ngay: homNay }); if (error) throw error; setTb(data ? `Đã gửi nhắc tới ${data} đơn vị (chuông thông báo).` : 'Không có đơn vị nào cần nhắc (đã nhập hoặc đã nhắc hôm nay).'); }
    catch (e) { setTb(loiDe(e)); } finally { setDang(false); }
  };
  const luuHan = async () => {
    setDang(true); setTb(null);
    try { const { error } = await supabase.rpc('ct_tdp_dat_han', { p_gio: han }); if (error) throw error; setTb(`Đã đặt hạn nhập ${han} hằng ngày.`); await dl.taiLai(); }
    catch (e) { setTb(loiDe(e)); } finally { setDang(false); }
  };

  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-vien bg-white px-4 py-3 text-[0.8125rem]">
        <label className="flex items-center gap-2 text-mo">Tháng<input type="month" value={thang} max={homNay.slice(0, 7)} onChange={(e) => e.target.value && setThang(e.target.value)} className="h-9 rounded-md border border-vien-2 bg-white px-2 font-semibold text-den" /></label>
        {quanTri ? <label className="flex items-center gap-2 text-mo">Hạn nhập hằng ngày<input type="time" value={han} onChange={(e) => setHan(e.target.value)} className="h-9 rounded-md border border-vien-2 bg-white px-2 font-semibold text-den" />{han !== hanNhap && <Nut onClick={luuHan} dangChay={dang}>Lưu hạn</Nut>}</label>
          : <span className="text-mo">Hạn nhập hằng ngày: <b className="text-den">{hanNhap}</b></span>}
        {quanTri && <Nut kieu="chinh" className="sm:ml-auto" icon={<Bell className="h-4 w-4" />} dangChay={dang} onClick={nhac}>Nhắc đơn vị chưa nhập hôm nay</Nut>}
        {tb && <div className="w-full text-xs font-semibold text-do">{tb}</div>}
      </section>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-vien bg-vien lg:grid-cols-4">
        <div className="bg-white px-4 py-3"><div className="text-xs text-mo">Hôm nay {nd(homNay).slice(0, 5)} (hạn {hanNhap})</div><b className="so text-[1.375rem]">{bang.filter((b) => b.homNay).length}/{bang.length}</b> <span className="text-xs text-mo">chỉ tiêu đã nhập</span></div>
        <div className="bg-white px-4 py-3"><div className="text-xs text-mo">Tỷ lệ nhập đúng hạn trong tháng</div><b className="so text-[1.375rem] text-[#15803D]">{tlDung != null ? tlDung.toFixed(0) + '%' : '—'}</b> <span className="text-xs text-mo">{tong.d}/{tong.d + tong.t + tong.c} lượt</span></div>
        <div className="bg-white px-4 py-3"><div className="text-xs text-mo">Lượt nhập trễ hạn</div><b className="so text-[1.375rem] text-[#B45309]">{tong.t}</b></div>
        <div className="bg-white px-4 py-3"><div className="text-xs text-mo">Ngày làm việc không nhập</div><b className="so text-[1.375rem] text-nguy">{tong.c}</b></div>
      </section>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="overflow-hidden rounded-xl border border-vien bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div className="text-[0.9375rem] font-semibold">Tình trạng nhập theo ngày</div>
            <div className="flex flex-wrap gap-3 text-[11px] text-mo">{[['d', 'Đúng hạn'], ['t', 'Trễ hạn'], ['c', 'Không nhập'], ['x', 'Chưa tới/ nghỉ']].map(([k, t]) => <span key={k} className="flex items-center gap-1"><i className={cx('inline-block h-2.5 w-2.5 rounded-sm', MAU[k].split(' ')[0])} />{t}</span>)}</div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-[0.8125rem]">
              <thead className="bg-nen-2 text-[0.6875rem] text-mo"><tr><th className="px-3 py-2 text-left">Chỉ tiêu · cơ quan chủ trì</th><th className="px-2 py-2 text-right">Đúng hạn</th>
                {Array.from({ length: soNgay }, (_, i) => <th key={i} className={cx('px-0 py-2 text-center font-semibold', ngayCua(i + 1) === homNay && 'text-do')}>{i + 1}</th>)}</tr></thead>
              <tbody>{bang.map((b) => (
                <tr key={b.c.ma} className="border-t border-vien">
                  <td className="px-3 py-1.5"><div className="font-semibold">{tenNganCt(b.c.ma, b.c.ten)}</div><div className="text-[11px] text-mo">{tenDv(b.c.chu_tri_id)}</div></td>
                  <td className="so px-2 py-1.5 text-right font-semibold">{b.dung}/{b.dung + b.tre + b.bo}</td>
                  {b.tt.map((t, i) => <td key={i} className="px-px py-1.5"><div title={`${nd(ngayCua(i + 1))}: ${{ d: 'đúng hạn', t: 'trễ hạn', c: 'không nhập', x: 'chưa tới/ nghỉ' }[t]}`} className={cx('mx-auto flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold', MAU[t], ngayCua(i + 1) === homNay && 'ring-2 ring-do ring-offset-1')}>{t === 'd' ? '✓' : t === 't' ? '!' : t === 'c' ? '✕' : ''}</div></td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="overflow-x-auto border-t border-vien">
            <table className="w-full min-w-[760px] text-[0.8125rem]">
              <thead className="bg-nen-2 text-left text-[0.75rem] text-mo"><tr><th className="px-3 py-2">Chỉ tiêu</th><th className="px-3 py-2">Cơ quan chủ trì</th><th className="px-3 py-2">Lần nhập gần nhất</th><th className="px-3 py-2">Người nhập</th><th className="px-3 py-2">Cách nhập</th><th className="px-3 py-2 text-center">Tổ có số</th><th className="px-3 py-2 text-center">Hôm nay</th></tr></thead>
              <tbody>{bang.map((b) => (
                <tr key={b.c.ma} className="border-t border-vien">
                  <td className="px-3 py-2 font-semibold">{tenNganCt(b.c.ma, b.c.ten)}</td>
                  <td className={cx('px-3 py-2', !b.c.chu_tri_id && 'text-nguy')}>{tenDv(b.c.chu_tri_id)}</td>
                  <td className="px-3 py-2">{b.cuoi ? <>{nd(b.cuoi.ngay)} <span className="text-mo">· lưu {gioVN(b.cuoi.luc).slice(11)} {gioVN(b.cuoi.luc).slice(8, 10)}/{gioVN(b.cuoi.luc).slice(5, 7)}</span></> : '—'}</td>
                  <td className="px-3 py-2">{b.cuoi?.nguoi ?? '—'}</td>
                  <td className="px-3 py-2">{b.cuoi ? (b.cuoi.cach === 'truc_tiep' ? 'Nhập trực tiếp' : 'Nhập từ file') : '—'}</td>
                  <td className="so px-3 py-2 text-center">{b.cuoi ? `${b.cuoi.so_to}/16` : '—'}</td>
                  <td className="px-3 py-2 text-center">{b.homNay ? <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 text-[11px] font-semibold text-[#15803D]">Đã nhập</span> : <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-semibold text-[#B45309]">Chưa nhập</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
        <section className="rounded-xl border border-vien bg-white px-4 py-3">
          <div className="text-[0.9375rem] font-semibold">Nhật ký nhập liệu</div>
          <div className="mb-1 text-xs text-mo">Mỗi lần lưu: người nhập, thời điểm, cách nhập</div>
          {nk.length === 0 && <div className="py-4 text-center text-xs text-mo">Chưa có lần nhập nào trong tháng.</div>}
          {nk.slice(0, 40).map((k, i) => {
            const tre = gioVN(k.luc) > `${k.ngay} ${hanNhap}`;
            return (
              <div key={i} className="grid grid-cols-[84px_minmax(0,1fr)] gap-2 border-t border-[#F0EBE7] py-1.5 text-[0.8125rem]">
                <span className="text-[11px] text-mo">{gioVN(k.luc).slice(8, 10)}/{gioVN(k.luc).slice(5, 7)} {gioVN(k.luc).slice(11)}</span>
                <div className="min-w-0"><b>{tenNganCt(k.chi_tieu, dsCt.find((c) => c.ma === k.chi_tieu)?.ten ?? k.chi_tieu)}</b> <span className="text-mo">· số liệu ngày {nd(k.ngay).slice(0, 5)}</span>
                  <div className={cx('text-xs', tre ? 'text-[#B45309]' : 'text-mo-2')}>{k.nguoi ?? '—'}{k.don_vi ? ` (${k.don_vi})` : ''} · {k.cach === 'truc_tiep' ? 'nhập trực tiếp' : 'nhập từ file'} · {k.so_to} tổ{k.co_he_thong ? ' + toàn phường' : ''}{tre ? ' · sau hạn' : ''}</div></div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}

// ===== Theo dõi tổ dân phố gửi số liệu qua liên kết riêng =====
type ToGui = { to_dan_pho: string; ngay: string; nguoi: string | null; so_lieu: Record<string, number>; ghi_chu: string | null; luc: string };
type LienKet = { han: string; to: { ma: string; ten: string; khoa: string | null }[] };
export function TheoDoiTo({ dsTo, du }: { dsTo: To[]; du: DuLieu | null }) {
  const homNay = homNayVN();
  const [thang, setThang] = useState(homNay.slice(0, 7));
  const soNgay = new Date(Number(thang.slice(0, 4)), Number(thang.slice(5, 7)), 0).getDate();
  const tu = `${thang}-01`, den = `${thang}-${String(soNgay).padStart(2, '0')}`;
  const gui = useDuLieu(async () => {
    const { data, error } = await supabase.from('ct_tdp_to_gui').select('to_dan_pho,ngay,nguoi,so_lieu,ghi_chu,luc').gte('ngay', tu).lte('ngay', den).order('luc', { ascending: false });
    if (error) throw error;
    return data as ToGui[];
  }, [tu, den]);
  const lk = useDuLieu(async () => {
    const { data, error } = await supabase.rpc('ct_tdp_to_lien_ket', { p_hanh_dong: 'xem', p_to: null, p_gia_tri: null });
    if (error) throw error;
    return data as LienKet;
  }, []);
  const [han, setHan] = useState('');
  useEffect(() => { if (lk.data) setHan(lk.data.han); }, [lk.data]);
  const [tb, setTb] = useState<string | null>(null);
  const [dang, setDang] = useState(false);

  if (gui.loi) return <HopLoi loi={gui.loi} taiLai={gui.taiLai} />;
  if (!gui.data) return <DangTai />;
  const hanTo = lk.data?.han ?? '15:00';
  const coLk = !!lk.data;
  const ds = gui.data;
  const gioNay = gioVN(new Date().toISOString());
  const url = (khoa: string | null) => (khoa ? `${window.location.origin}/to/${khoa}` : '');
  const ngayCua = (i: number) => `${thang}-${String(i).padStart(2, '0')}`;
  const tt = (ma: string, d: string) => {
    const g = ds.filter((x) => x.to_dan_pho === ma && x.ngay === d);
    if (g.length) { const som = g.map((x) => gioVN(x.luc)).sort()[0]; return som <= `${d} ${hanTo}` ? 'd' : 't'; }
    const thu = new Date(d + 'T00:00:00').getDay();
    if (d > homNay || (d === homNay && gioNay <= `${d} ${hanTo}`) || thu === 0 || thu === 6) return 'x';
    // Chỉ tính từ ngày phường bắt đầu dùng liên kết (lần gửi đầu tiên của bất kỳ tổ nào)
    const dau = ds.map((x) => x.ngay).sort()[0];
    return !dau || d < dau ? 'x' : 'c';
  };
  const to = [...dsTo].sort((a, b) => a.thu_tu - b.thu_tu);
  const bang = to.map((t) => {
    const o = Array.from({ length: soNgay }, (_, i) => tt(t.ma, ngayCua(i + 1)));
    return { t, o, cuoi: ds.find((x) => x.to_dan_pho === t.ma) ?? null, homNay: ds.some((x) => x.to_dan_pho === t.ma && x.ngay === homNay), dung: o.filter((x) => x === 'd').length, tong: o.filter((x) => x !== 'x').length };
  });
  const daGui = bang.filter((b) => b.homNay).length;
  const tongD = bang.reduce((a, b) => a + b.dung, 0), tongL = bang.reduce((a, b) => a + b.tong, 0);
  // Tổng tăng trong ngày của các tổ đã gửi hôm nay (so với số trước đó)
  const tangHomNay = (() => {
    if (!du) return null;
    let s = 0;
    du.vanDong.filter((v) => v.ngay === homNay).forEach((v) => {
      const tr = du.vanDong.filter((x) => x.chi_tieu === v.chi_tieu && x.to_dan_pho === v.to_dan_pho && x.ngay < homNay).sort((a, b) => b.ngay.localeCompare(a.ngay))[0];
      s += v.so_luong - (tr?.so_luong ?? 0);
    });
    return s;
  })();
  const MAU: Record<string, string> = { d: 'bg-[#16A34A] text-white', t: 'bg-[#F59E0B] text-white', c: 'bg-[#FECACA] text-[#991B1B]', x: 'bg-[#F3EFEC] text-transparent' };
  const chep = async (s: string, bao: string) => { try { await navigator.clipboard.writeText(s); setTb(bao); } catch { window.prompt('Sao chép nội dung:', s); } };
  const chuaGui = bang.filter((b) => !b.homNay);
  const tinNhac = `Đề nghị các tổ dân phố sau gửi số liệu Đề án 06 ngày ${nd(homNay)} trước ${hanTo.replace(':', 'h')}:\n` +
    chuaGui.map((b) => `- ${b.t.ten}: ${url(lk.data?.to.find((x) => x.ma === b.t.ma)?.khoa ?? null) || '(liên kết)'}`).join('\n');
  const doi = async (ma: string) => {
    if (!window.confirm('Đổi liên kết của tổ này? Liên kết cũ sẽ không dùng được nữa.')) return;
    setDang(true); setTb(null);
    try { const { error } = await supabase.rpc('ct_tdp_to_lien_ket', { p_hanh_dong: 'doi', p_to: ma, p_gia_tri: null }); if (error) throw error; await lk.taiLai(); setTb('Đã tạo liên kết mới — gửi lại cho tổ.'); }
    catch (e) { setTb(loiDe(e)); } finally { setDang(false); }
  };
  const luuHan = async () => {
    setDang(true); setTb(null);
    try { const { error } = await supabase.rpc('ct_tdp_to_lien_ket', { p_hanh_dong: 'han', p_to: null, p_gia_tri: han }); if (error) throw error; await lk.taiLai(); setTb(`Đã đặt hạn tổ gửi ${han} hằng ngày.`); }
    catch (e) { setTb(loiDe(e)); } finally { setDang(false); }
  };

  return (
    <div className="flex flex-col gap-3">
      <section className="overflow-hidden rounded-xl border border-vien bg-white">
        <div className="bg-gradient-to-r from-[#6E1212] to-[#B23A22] px-4 py-3 text-white">
          <div className="text-[0.9375rem] font-bold">Tổ dân phố gửi số liệu qua liên kết riêng</div>
          <div className="text-xs text-[#F6DCD8]">Mỗi tổ một liên kết, mở trên điện thoại, không cần tài khoản · số tổ gửi tự vào bảng tổng hợp</div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[0.8125rem]">
          <label className="flex items-center gap-2 text-mo">Tháng<input type="month" value={thang} max={homNay.slice(0, 7)} onChange={(e) => e.target.value && setThang(e.target.value)} className="h-9 rounded-md border border-vien-2 bg-white px-2 font-semibold text-den" /></label>
          {coLk ? <label className="flex items-center gap-2 text-mo">Hạn tổ gửi hằng ngày<input type="time" value={han} onChange={(e) => setHan(e.target.value)} className="h-9 rounded-md border border-vien-2 bg-white px-2 font-semibold text-den" />{han !== hanTo && <Nut onClick={luuHan} dangChay={dang}>Lưu hạn</Nut>}</label>
            : <span className="text-mo">Hạn tổ gửi: <b className="text-den">{hanTo}</b></span>}
          {coLk && chuaGui.length > 0 && <Nut kieu="chinh" className="sm:ml-auto" onClick={() => chep(tinNhac, `Đã sao chép tin nhắc ${chuaGui.length} tổ chưa gửi — dán vào nhóm Zalo.`)}>Sao chép tin nhắc tổ chưa gửi</Nut>}
          {tb && <div className="w-full text-xs font-semibold text-do">{tb}</div>}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-vien bg-vien lg:grid-cols-4">
        <div className="bg-[#F0FDF4] px-4 py-3"><div className="text-xs text-mo">Tổ đã gửi hôm nay {nd(homNay).slice(0, 5)}</div><b className="so text-[1.5rem] text-[#15803D]">{daGui}/{bang.length}</b></div>
        <div className="bg-[#FEF2F2] px-4 py-3"><div className="text-xs text-mo">Chưa gửi (hạn {hanTo})</div><b className="so text-[1.5rem] text-nguy">{bang.length - daGui}</b></div>
        <div className="bg-[#FFFBEB] px-4 py-3"><div className="text-xs text-mo">Gửi đúng hạn trong tháng</div><b className="so text-[1.5rem] text-[#B45309]">{tongL ? Math.round((tongD / tongL) * 100) + '%' : '—'}</b> <span className="text-xs text-mo">{tongD}/{tongL} lượt</span></div>
        <div className="bg-[#EFF6FF] px-4 py-3"><div className="text-xs text-mo">Tăng trong ngày (các chỉ tiêu)</div><b className="so text-[1.5rem] text-[#1D4ED8]">{tangHomNay != null ? '+' + soVN(Math.max(0, tangHomNay)) : '—'}</b> <span className="text-xs text-mo">người</span></div>
      </section>

      <section className="overflow-hidden rounded-xl border border-vien bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="text-[0.9375rem] font-semibold">16 tổ dân phố · tình trạng gửi theo ngày</div>
          <div className="flex flex-wrap gap-3 text-[11px] text-mo">{[['d', 'Đúng hạn'], ['t', 'Trễ hạn'], ['c', 'Không gửi'], ['x', 'Chưa tới/ nghỉ']].map(([k, t]) => <span key={k} className="flex items-center gap-1"><i className={cx('inline-block h-2.5 w-2.5 rounded-sm', MAU[k].split(' ')[0])} />{t}</span>)}</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-[0.8125rem]">
            <thead className="bg-nen-2 text-[0.6875rem] text-mo"><tr><th className="px-3 py-2 text-left">Tổ dân phố</th><th className="px-2 py-2 text-left">Lần gửi gần nhất</th>{coLk && <th className="px-2 py-2 text-left">Liên kết</th>}
              {Array.from({ length: soNgay }, (_, i) => <th key={i} className={cx('px-0 py-2 text-center font-semibold', ngayCua(i + 1) === homNay && 'text-do')}>{i + 1}</th>)}
</tr></thead>
            <tbody>{bang.map((b) => {
              const khoa = lk.data?.to.find((x) => x.ma === b.t.ma)?.khoa ?? null;
              return (
                <tr key={b.t.ma} className="border-t border-vien">
                  <td className="whitespace-nowrap px-3 py-1.5"><div className="font-semibold">{tenNganTo(b.t.ten)}</div><div className="text-[11px] text-mo">{b.homNay ? <span className="text-[#15803D]">Đã gửi hôm nay</span> : <span className="text-nguy">Chưa gửi hôm nay</span>}</div></td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-[11px]">{b.cuoi ? <><b>{gioVN(b.cuoi.luc).slice(8, 10)}/{gioVN(b.cuoi.luc).slice(5, 7)} {gioVN(b.cuoi.luc).slice(11)}</b><div className="max-w-[140px] truncate text-mo">{b.cuoi.nguoi ?? '—'}</div></> : <span className="text-mo">—</span>}</td>
                  {coLk && <td className="whitespace-nowrap px-2 py-1.5">{khoa ? <div className="flex gap-1.5">
                    <button className="rounded-md border border-vien-2 px-2 py-1 text-xs font-semibold hover:border-do" onClick={() => chep(url(khoa), `Đã sao chép liên kết ${b.t.ten}.`)}>Sao chép</button>
                    <a className="rounded-md border border-vien-2 px-2 py-1 text-xs font-semibold hover:border-do" href={url(khoa)} target="_blank" rel="noreferrer">Mở</a>
                    <button className="rounded-md border border-vien-2 px-2 py-1 text-xs text-mo hover:border-do" disabled={dang} onClick={() => doi(b.t.ma)}>Đổi</button></div> : '—'}</td>}
                  {b.o.map((t, i) => <td key={i} className="px-px py-1.5"><div title={`${nd(ngayCua(i + 1))}: ${{ d: 'đúng hạn', t: 'trễ hạn', c: 'không gửi', x: 'chưa tới/ nghỉ' }[t]}`} className={cx('mx-auto flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold', MAU[t], ngayCua(i + 1) === homNay && 'ring-2 ring-do ring-offset-1')}>{t === 'd' ? '✓' : t === 't' ? '!' : t === 'c' ? '✕' : ''}</div></td>)}
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      </section>

      {ds.some((x) => x.ghi_chu) && <section className="rounded-xl border border-vien bg-white px-4 py-3">
        <div className="mb-1 text-[0.9375rem] font-semibold">Ghi chú, khó khăn tổ gửi lên</div>
        {ds.filter((x) => x.ghi_chu).slice(0, 15).map((x, i) => <div key={i} className="border-t border-[#F0EBE7] py-1.5 text-[0.8125rem]"><b>{tenNganTo(dsTo.find((t) => t.ma === x.to_dan_pho)?.ten ?? x.to_dan_pho)}</b> <span className="text-mo">· ngày {nd(x.ngay).slice(0, 5)}</span><div>{x.ghi_chu}</div></div>)}
      </section>}
    </div>
  );
}
