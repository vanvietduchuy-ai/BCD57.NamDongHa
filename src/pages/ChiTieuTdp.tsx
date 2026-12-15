import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, CheckCircle2, Clock3, Download, FileSpreadsheet, History, Layers, Map as IconBanDo, Trophy, Upload, Users, LayoutGrid, Pencil, Plus, Save, Settings2, Trash2 } from 'lucide-react';
import { laQuanTri, useAuth } from '../lib/auth';
import { loiDe, supabase } from '../lib/supabase';
import { kq, useDuLieu } from '../lib/useDuLieu';
import { homNayVN, ngay as dinhNgay } from '../lib/dinhDang';
import { docFileKetQua, docFileTongHop, xuatFileTongHop, type KetQuaDoc, type KetQuaVanDong } from '../lib/fileChiTieuTdp';
import { mucMau, VongTyLe } from '../components/ChiTieuDA06';
import TongHopDA06, { type THGhi, type THSo, type THTinh, type THVd } from '../components/TongHopDA06';
const BanDoTdp = lazy(() => import('../components/BanDoTdp'));
import { Chip, cx, DangTai, HopLoi, HopThoai, lopO, Nut, O, The, TieuDeTrang } from '../components/ui';

// ===== Kiểu dữ liệu =====
type To = { ma: string; ten: string; so_ho: number; can_bo: string | null; thu_tu: number; vi_do?: number | null; kinh_do?: number | null };
type ChiTieu = { ma: string; ten: string; chu_tri_id: string | null; nguong: number; mau_so_ho: boolean; thu_tu: number; hoat_dong: boolean };
type DonVi = { id: string; ten: string };
type SoLieu = { chi_tieu: string; ngay: string; to_dan_pho: string; mau_so: number; da_lam: number; ghi_chu: string | null; cap_nhat: string };
type Tinh = { chi_tieu: string; ngay: string; mau_so: number | null; da_lam: number | null; tb_tinh: number | null; danh_gia: string | null };

const so = (n: number) => n.toLocaleString('de-DE');
const pt = (n: number, le = 2) => n.toFixed(le).replace('.', ',') + '%';
const tenNgan = (t: string) => t.replace(/^Tổ dân phố /, 'TDP ');
const nd = (d: string) => dinhNgay(d);

// ===== Tải dữ liệu chung =====
async function taiNen() {
  const [ct, to, dv] = await Promise.all([
    supabase.from('ct_tdp_chi_tieu').select('*').order('thu_tu'),
    supabase.from('ct_tdp_to_dan_pho').select('*').eq('hoat_dong', true).order('thu_tu'),
    supabase.from('don_vi').select('id, ten').eq('hoat_dong', true).order('thu_tu'),
  ]);
  if (ct.error && /does not exist|schema cache/i.test(ct.error.message)) throw new Error('Chưa khởi tạo cơ sở dữ liệu cho mục này. Quản trị hệ thống chạy tệp supabase/chi-tieu-tdp.sql trong Supabase > SQL Editor.');
  return { ct: kq(ct) as ChiTieu[], to: kq(to) as To[], dv: kq(dv) as DonVi[] };
}

type Dong = To & { mau: number; lam: number; tl: number; tang: number; tangTl: number; coSo: boolean; coTruoc: boolean; capNhat: string | null; ghiChu: string | null };

export default function ChiTieuTdp() {
  const { hoSo } = useAuth();
  const nen = useDuLieu(taiNen, []);
  const [maCt, setMaCt] = useState<string>('');
  const [tab, setTab] = useState<'tong_hop' | 'tong_quan' | 'lich_su' | 'nhap' | 'thiet_lap'>('tong_hop');
  const [ngayChon, setNgayChon] = useState<string>('');

  const dsCt = (nen.data?.ct ?? []).filter((c) => c.hoat_dong || laQuanTri(hoSo));
  useEffect(() => { if (!maCt && dsCt.length) { const q = new URLSearchParams(window.location.search).get('ct'); setMaCt(dsCt.find((c) => c.ma === q)?.ma ?? dsCt[0].ma); } }, [dsCt.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const ct = dsCt.find((c) => c.ma === maCt) ?? null;

  const sl = useDuLieu(async () => {
    if (!maCt) return { so: [] as SoLieu[], tinh: [] as Tinh[] };
    const [a, b] = await Promise.all([
      supabase.from('ct_tdp_so_lieu').select('*').eq('chi_tieu', maCt).order('ngay'),
      supabase.from('ct_tdp_tinh').select('*').eq('chi_tieu', maCt).order('ngay'),
    ]);
    return { so: kq(a) as SoLieu[], tinh: kq(b) as Tinh[] };
  }, [maCt]);

  // Dữ liệu trang Tổng hợp (mọi chỉ tiêu)
  const th = useDuLieu(async () => {
    const [a, b, c, d] = await Promise.all([
      supabase.from('ct_tdp_so_lieu').select('chi_tieu, ngay, to_dan_pho, mau_so, da_lam'),
      supabase.from('ct_tdp_tinh').select('chi_tieu, ngay, mau_so, da_lam'),
      supabase.from('ct_tdp_van_dong').select('chi_tieu, ngay, to_dan_pho, so_luong'),
      supabase.from('ct_tdp_ghi_chu').select('ngay, to_dan_pho, ghi_chu'),
    ]);
    return { soLieu: kq(a) as THSo[], tinh: kq(b) as THTinh[], vanDong: (c.error ? [] : c.data) as THVd[], ghiChu: (d.error ? [] : d.data) as THGhi[] };
  }, []);
  const luuViTri = useCallback(async (ma: string, viDo: number, kinhDo: number) => {
    const { error } = await supabase.rpc('luu_ct_tdp_to', { p: { ma, vi_do: viDo, kinh_do: kinhDo } });
    if (error) throw new Error(loiDe(error));
  }, []);
  const cacNgay = useMemo(() => [...new Set([...(sl.data?.so ?? []).map((x) => x.ngay), ...(sl.data?.tinh ?? []).map((x) => x.ngay)])].sort(), [sl.data]);
  useEffect(() => { setNgayChon(cacNgay[cacNgay.length - 1] ?? ''); }, [cacNgay]);

  const nhapDuoc = (c: ChiTieu | null | undefined) => !!c && (laQuanTri(hoSo) || (hoSo?.vai_tro === 'don_vi' && !!hoSo.don_vi_id && hoSo.don_vi_id === c.chu_tri_id));
  const duocNhap = nhapDuoc(ct);
  const coQuyenNhapFile = laQuanTri(hoSo) || dsCt.some((c) => nhapDuoc(c));
  const [moFile, setMoFile] = useState(false);
  const [dangXuat, setDangXuat] = useState(false);
  const xuatMau = async (trang: boolean) => {
    setDangXuat(true);
    try {
      const d = trang ? null : ngayChon || null;
      const cts = (nen.data?.ct ?? []).filter((c) => c.hoat_dong);
      const duLieu: Record<string, Record<string, { mau: number; da: number }>> = {};
      let dung = cts;
      if (d) {
        const r = kq(await supabase.from('ct_tdp_so_lieu').select('chi_tieu, to_dan_pho, mau_so, da_lam').eq('ngay', d)) as { chi_tieu: string; to_dan_pho: string; mau_so: number; da_lam: number }[];
        r.forEach((x) => { (duLieu[x.chi_tieu] ??= {})[x.to_dan_pho] = { mau: x.mau_so, da: x.da_lam }; });
        dung = cts.filter((c) => duLieu[c.ma]);
      }
      await xuatFileTongHop({ ngay: d, dsTo: nen.data?.to ?? [], dsCt: dung.length ? dung : cts, duLieu, tenFile: d ? `Tong hop 16 TDP ngay ${d.split('-').reverse().join('.')}.xlsx` : 'Mau tong hop 16 TDP.xlsx' });
    } catch (e) { alert(loiDe(e)); } finally { setDangXuat(false); }
  };
  const tenChuTri = ct?.chu_tri_id ? nen.data?.dv.find((d) => d.id === ct.chu_tri_id)?.ten ?? '—' : 'Chưa giao';

  if (nen.dangTai && !nen.data) return <DangTai />;
  if (nen.loi) return <HopLoi loi={nen.loi} taiLai={nen.taiLai} />;
  const { to: dsTo = [], dv = [] } = nen.data ?? {};

  const cacTab = [
    { k: 'tong_hop' as const, ten: 'Tổng hợp', icon: <Layers className="h-4 w-4" /> },
    { k: 'tong_quan' as const, ten: 'Theo chỉ tiêu', icon: <LayoutGrid className="h-4 w-4" /> },
    { k: 'lich_su' as const, ten: 'Lịch sử kỳ', icon: <History className="h-4 w-4" /> },
    ...(duocNhap ? [{ k: 'nhap' as const, ten: 'Nhập số liệu', icon: <Pencil className="h-4 w-4" /> }] : []),
    ...(laQuanTri(hoSo) ? [{ k: 'thiet_lap' as const, ten: 'Thiết lập', icon: <Settings2 className="h-4 w-4" /> }] : []),
  ];

  return (
    <>
      <TieuDeTrang tren="Đề án 06 · theo tổ dân phố" ten="Theo dõi tiến độ thực hiện chỉ tiêu" phai={<>
        <Nut icon={<FileSpreadsheet className="h-4 w-4" />} dangChay={dangXuat} onClick={() => xuatMau(false)} disabled={!ngayChon} title={ngayChon ? `Xuất số liệu ngày ${nd(ngayChon)} theo mẫu tổng hợp 16 tổ` : 'Chưa có số liệu'}>Xuất file theo mẫu</Nut>
        {coQuyenNhapFile && <Nut kieu="chinh" icon={<Upload className="h-4 w-4" />} onClick={() => setMoFile(true)}>Nhập từ file</Nut>}
      </>} />
      {moFile && <NhapFile dsCt={nen.data?.ct ?? []} dsTo={dsTo} quanTri={laQuanTri(hoSo)} nhapDuoc={nhapDuoc} taiMau={() => xuatMau(true)} dong={() => setMoFile(false)}
        xong={async (d, ma) => { setMoFile(false); await nen.taiLai(); await th.taiLai(); if (ma) { setMaCt(ma); await sl.taiLai(); setNgayChon(d); setTab('tong_quan'); } else setTab('tong_hop'); }} />}
      <div className="flex flex-wrap gap-2">
        {cacTab.map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)}
            className={cx('inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition', tab === t.k ? 'border-do bg-do text-white' : 'border-vien-2 bg-white text-mo-2 hover:bg-nen-2')}>
            {t.icon}{t.ten}
          </button>
        ))}
      </div>

      {tab !== 'thiet_lap' && tab !== 'tong_hop' && (
        <The className="grid gap-3 p-4 sm:grid-cols-[2fr_1fr] lg:grid-cols-[2.2fr_1fr_1.4fr]">
          <O nhan="Chỉ tiêu theo dõi">
            <select className={lopO} value={maCt} onChange={(e) => setMaCt(e.target.value)}>
              {dsCt.map((c) => <option key={c.ma} value={c.ma}>{c.ten}{!c.hoat_dong ? ' (tạm ẩn)' : ''}</option>)}
            </select>
          </O>
          {tab === 'tong_quan' && (
            <O nhan="Ngày trích xuất">
              <select className={lopO} value={ngayChon} onChange={(e) => setNgayChon(e.target.value)} disabled={!cacNgay.length}>
                {!cacNgay.length && <option value="">Chưa có số liệu</option>}
                {[...cacNgay].reverse().map((d) => <option key={d} value={d}>{nd(d)}</option>)}
              </select>
            </O>
          )}
          <div className="flex flex-col justify-end gap-1 text-[0.8125rem]">
            <span className="text-mo">Cơ quan chủ trì nhập số liệu</span>
            <span className="font-bold text-do">{tenChuTri}</span>
          </div>
        </The>
      )}

      {tab === 'tong_hop' && (th.loi ? <HopLoi loi={th.loi} taiLai={th.taiLai} /> : !th.data ? <DangTai /> : (
        <TongHopDA06 du={{ dsCt: dsCt.filter((c) => c.hoat_dong), dsTo, ...th.data }} suaBanDo={laQuanTri(hoSo)} luuViTri={luuViTri} />
      ))}
      {tab !== 'tong_hop' && sl.loi && <HopLoi loi={sl.loi} taiLai={sl.taiLai} />}
      {tab !== 'thiet_lap' && sl.dangTai && !sl.data && <DangTai />}
      {ct && sl.data && tab === 'tong_quan' && <TongQuanCt ct={ct} dsTo={dsTo} so={sl.data.so} tinh={sl.data.tinh} cacNgay={cacNgay} ngayChon={ngayChon} duocNhap={duocNhap} moNhap={() => setTab('nhap')} />}
      {ct && sl.data && tab === 'lich_su' && <LichSuCt ct={ct} so={sl.data.so} tinh={sl.data.tinh} cacNgay={cacNgay} duocNhap={duocNhap} xem={(d) => { setNgayChon(d); setTab('tong_quan'); }} sua={(d) => { setNgayChon(d); setTab('nhap'); }} taiLai={sl.taiLai} />}
      {ct && sl.data && tab === 'nhap' && duocNhap && <NhapCt key={ct.ma} ct={ct} dsTo={dsTo} so={sl.data.so} tinh={sl.data.tinh} ngayDau={ngayChon} xong={async (d) => { await sl.taiLai(); setNgayChon(d); setTab('tong_quan'); }} />}
      {tab === 'thiet_lap' && laQuanTri(hoSo) && <ThietLap dsCt={nen.data?.ct ?? []} dsTo={dsTo} dv={dv} taiLai={nen.taiLai} />}
      {!dsCt.length && <The className="p-5 text-sm text-mo">Chưa có chỉ tiêu nào. Cơ quan Thường trực thêm chỉ tiêu ở thẻ Thiết lập.</The>}
    </>
  );
}

// ===== Tính số liệu theo ngày =====
function tinhDong(dsTo: To[], so: SoLieu[], ngay: string, ngayTruoc: string | null, ct: ChiTieu): Dong[] {
  const theo = (d: string | null) => new Map(so.filter((x) => x.ngay === d).map((x) => [x.to_dan_pho, x]));
  const nay = theo(ngay), truoc = theo(ngayTruoc);
  return dsTo.map((t) => {
    const a = nay.get(t.ma), b = truoc.get(t.ma);
    const mau = a?.mau_so || (ct.mau_so_ho ? t.so_ho : 0);
    const lam = a?.da_lam ?? 0;
    const tl = mau ? (lam / mau) * 100 : 0;
    const tlTruoc = b && b.mau_so ? (b.da_lam / b.mau_so) * 100 : null;
    return { ...t, mau, lam, tl, tang: a && b ? lam - b.da_lam : 0, tangTl: a && tlTruoc != null ? tl - tlTruoc : 0, coSo: !!a, coTruoc: !!b, capNhat: a?.cap_nhat ?? null, ghiChu: a?.ghi_chu ?? null };
  });
}
const tong = (ds: Dong[]) => {
  const co = ds.filter((x) => x.coSo);
  const mau = co.reduce((s, x) => s + x.mau, 0), lam = co.reduce((s, x) => s + x.lam, 0);
  return { mau, lam, tl: mau ? (lam / mau) * 100 : 0, tang: co.filter((x) => x.coTruoc).reduce((s, x) => s + x.tang, 0), soTo: co.length };
};

// ===== Tổng quan =====
function TongQuanCt({ ct, dsTo, so: dsSo, tinh, cacNgay, ngayChon, duocNhap, moNhap }: { ct: ChiTieu; dsTo: To[]; so: SoLieu[]; tinh: Tinh[]; cacNgay: string[]; ngayChon: string; duocNhap: boolean; moNhap: () => void }) {
  const [sx, setSx] = useState<{ cot: keyof Dong | 'chua'; tang: boolean }>({ cot: 'tl', tang: true });
  const [tim, setTim] = useState('');
  const [cheDo, setCheDo] = useState<'o' | 'ban_do'>('o');
  if (!ngayChon) return (
    <The className="flex flex-col items-start gap-3 p-5 text-sm text-mo">
      Chỉ tiêu này chưa có số liệu.
      {duocNhap && <Nut kieu="chinh" icon={<Plus className="h-4 w-4" />} onClick={moNhap}>Nhập số liệu ngày đầu tiên</Nut>}
    </The>
  );
  const vt = cacNgay.indexOf(ngayChon);
  const ngayTruoc = vt > 0 ? cacNgay[vt - 1] : null;
  const ds = tinhDong(dsTo, dsSo, ngayChon, ngayTruoc, ct);
  const co = ds.filter((x) => x.coSo);
  const T = tong(ds);
  const Tt = ngayTruoc ? tong(tinhDong(dsTo, dsSo, ngayTruoc, null, ct)) : null;
  const nguong = ct.nguong * 100;
  const hoanThanh = co.filter((x) => x.tl >= nguong).length;
  const hoanThanhTruoc = ngayTruoc ? tinhDong(dsTo, dsSo, ngayTruoc, null, ct).filter((x) => x.coSo && x.tl >= nguong).length : null;
  const caoHon = co.filter((x) => x.tl >= T.tl).length;
  const tinhNay = tinh.find((x) => x.ngay === ngayChon) ?? null;
  const chuaNhap = ds.filter((x) => !x.coSo);
  const mau = (p: number) => (p >= nguong ? 'text-[#15803D]' : p >= T.tl ? 'text-cam' : 'text-nguy');
  const nenThanh = (p: number) => (p >= nguong ? 'bg-[#16A34A]' : p >= T.tl ? 'bg-[#D97706]' : 'bg-nguy');
  const danhGia = (x: Dong) => !x.coSo ? <Chip nen="bg-nen-3" chu="text-mo">Chưa nhập</Chip>
    : x.tl >= nguong ? <Chip nen="bg-[#DCFCE7]" chu="text-[#15803D]">Hoàn thành</Chip>
    : x.tl >= T.tl ? <Chip nen="bg-cam-nhat" chu="text-cam">Chưa hoàn thành</Chip>
    : <Chip nen="bg-nguy-nhat" chu="text-nguy">Dưới TB phường</Chip>;
  const muiTen = (n: number, le = 0, d = '') => n > 0 ? <span className="text-[#15803D]">▲ {le ? n.toFixed(le).replace('.', ',') : so(n)}{d}</span> : n < 0 ? <span className="text-nguy">▼ {le ? Math.abs(n).toFixed(le).replace('.', ',') : so(Math.abs(n))}{d}</span> : <span className="text-mo">— 0{d}</span>;

  const giaTri = (x: Dong, c: keyof Dong | 'chua') => c === 'chua' ? x.mau - x.lam : x[c];
  const bang = ds.filter((x) => !tim || x.ten.toLowerCase().includes(tim.toLowerCase()))
    .sort((a, b) => { const va = giaTri(a, sx.cot), vb = giaTri(b, sx.cot); const k = typeof va === 'string' ? String(va).localeCompare(String(vb), 'vi') : Number(va) - Number(vb); return (sx.tang ? k : -k) || a.thu_tu - b.thu_tu; });
  const Th = ({ c, ten, phai }: { c: keyof Dong | 'chua'; ten: string; phai?: boolean }) => (
    <th className={cx('whitespace-nowrap px-2.5 py-2.5 font-semibold', phai && 'text-right')}>
      <button className="inline-flex items-center gap-1 hover:text-do" onClick={() => setSx({ cot: c, tang: sx.cot === c ? !sx.tang : c === 'thu_tu' || c === 'ten' })}>
        {ten}{sx.cot === c ? (sx.tang ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
      </button>
    </th>
  );

  // Xu hướng: tỷ lệ chung của phường qua các ngày
  const xuHuong = cacNgay.map((d) => ({ d, ...tong(tinhDong(dsTo, dsSo, d, null, ct)), tb: tinh.find((x) => x.ngay === d)?.tb_tinh ?? null })).filter((x) => x.soTo);

  const xuatExcel = async () => {
    const XLSX = await import('xlsx');
    const hang = [...ds].sort((a, b) => a.thu_tu - b.thu_tu).map((x, i) => ({
      'STT': i + 1, 'Tổ dân phố': x.ten, 'Phụ trách': x.can_bo ?? '', 'Chỉ tiêu': x.mau, 'Đã thực hiện': x.coSo ? x.lam : '', 'Tỷ lệ (%)': x.coSo ? +x.tl.toFixed(2) : '',
      'Chưa thực hiện': x.coSo ? Math.max(0, x.mau - x.lam) : '', 'Biến động thực hiện': x.coSo && x.coTruoc ? x.tang : '', 'Biến động tỷ lệ (điểm %)': x.coSo && x.coTruoc ? +x.tangTl.toFixed(2) : '',
      'Đánh giá': !x.coSo ? 'Chưa nhập' : x.tl >= nguong ? 'Hoàn thành' : x.tl >= T.tl ? 'Chưa hoàn thành' : 'Chưa hoàn thành, thấp hơn TB phường', 'Ghi chú': x.ghiChu ?? '',
    }));
    hang.push({ 'STT': '' as unknown as number, 'Tổ dân phố': 'Toàn phường', 'Phụ trách': '', 'Chỉ tiêu': T.mau, 'Đã thực hiện': T.lam, 'Tỷ lệ (%)': +T.tl.toFixed(2), 'Chưa thực hiện': T.mau - T.lam, 'Biến động thực hiện': T.tang, 'Biến động tỷ lệ (điểm %)': Tt ? +(T.tl - Tt.tl).toFixed(2) : '', 'Đánh giá': '', 'Ghi chú': '' });
    const ws = XLSX.utils.json_to_sheet(hang);
    ws['!cols'] = [6, 26, 20, 10, 12, 10, 12, 14, 16, 30, 30].map((w) => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ket qua');
    XLSX.writeFile(wb, `${ct.ma} ${ngayChon}.xlsx`);
  };

  const tinhTl = tinhNay && tinhNay.mau_so && tinhNay.da_lam != null ? (tinhNay.da_lam / tinhNay.mau_so) * 100 : null;
  const the = [
    { nhan: 'Luỹ kế thực hiện', gt: so(T.lam), phu: `Mục tiêu ${so(T.mau)}`, d: Tt ? muiTen(T.tang) : null, icon: <CheckCircle2 className="h-5 w-5" />, mau: 'bg-[#DCFCE7] text-[#15803D]' },
    { nhan: 'Còn phải thực hiện', gt: so(Math.max(0, T.mau - T.lam)), phu: `${pt(Math.max(0, 100 - T.tl), 1)} chỉ tiêu`, d: null, icon: <Clock3 className="h-5 w-5" />, mau: 'bg-cam-nhat text-cam' },
    { nhan: 'TDP hoàn thành chỉ tiêu', gt: <>{hoanThanh}<span className="text-base text-mo">/{dsTo.length}</span></>, phu: `Chưa hoàn thành ${dsTo.length - hoanThanh}`, d: hoanThanhTruoc != null ? muiTen(hoanThanh - hoanThanhTruoc) : null, icon: <Trophy className="h-5 w-5" />, mau: 'bg-[#FEF3C7] text-[#B45309]' },
    { nhan: 'TDP từ trung bình phường trở lên', gt: <>{caoHon}<span className="text-base text-mo">/{co.length}</span></>, phu: `Thấp hơn trung bình ${co.length - caoHon}`, d: null, icon: <Users className="h-5 w-5" />, mau: 'bg-do/10 text-do' },
  ];
  const dauBang = [...co].sort((a, b) => b.tl - a.tl)[0];
  const cuoiBang = [...co].sort((a, b) => a.tl - b.tl)[0];

  return (
    <>
      {/* Hero: vòng tỷ lệ lớn + tóm tắt */}
      <div className="noi-len-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-3 via-ink to-ink-2 p-4 text-white sm:p-6">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-vang/20 blur-3xl" />
        <div className="relative flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-7">
          <VongTyLe tl={T.tl} mau="#F5C542" nen="rgba(255,255,255,.14)" co={168} day={16}>
            <span className="so text-[2rem] font-extrabold leading-none text-vang">{pt(T.tl, 1)}</span>
            <span className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-[#F0C9C4]">toàn phường</span>
          </VongTyLe>
          <div className="flex min-w-0 flex-1 flex-col gap-2 text-center sm:text-left">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F0C9C4]">Ngày trích xuất {nd(ngayChon)}{ngayTruoc ? ` · so với ${nd(ngayTruoc)}` : ''}</div>
            <h2 className="m-0 text-[1.25rem] font-extrabold leading-snug sm:text-[1.5rem]">{ct.ten}</h2>
            <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
              <span className="rounded-full bg-white/12 px-3 py-1 text-[0.8125rem]"><b className="so">{so(T.lam)}</b> / {so(T.mau)} đã thực hiện</span>
              {Tt && <span className={cx('rounded-full px-3 py-1 text-[0.8125rem] font-bold', T.tl - Tt.tl >= 0 ? 'bg-[#16A34A]/25 text-[#BBF7D0]' : 'bg-white/15 text-[#FECACA]')}>{T.tl - Tt.tl >= 0 ? '▲' : '▼'} {Math.abs(T.tl - Tt.tl).toFixed(2).replace('.', ',')} điểm % · {T.tang >= 0 ? '+' : ''}{so(T.tang)}</span>}
            </div>
            {dauBang && cuoiBang && dauBang !== cuoiBang && (
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[0.8125rem] text-[#F0C9C4] sm:justify-start">
                <span>🥇 Dẫn đầu: <b className="text-white">{tenNgan(dauBang.ten)}</b> {pt(dauBang.tl, 1)}</span>
                <span>⚠ Thấp nhất: <b className="text-white">{tenNgan(cuoiBang.ten)}</b> {pt(cuoiBang.tl, 1)}</span>
              </div>
            )}
          </div>
          <div className="flex shrink-0 gap-2 sm:flex-col"><Nut icon={<Download className="h-4 w-4" />} onClick={xuatExcel}>Xuất Excel</Nut></div>
        </div>
        {tinhNay && (
          <div className="relative mt-4 grid grid-cols-2 gap-2 border-t border-white/15 pt-4 lg:grid-cols-4">
            <div className="col-span-2 lg:col-span-1"><div className="text-[11px] font-bold tracking-wider text-[#F0C9C4]">ĐỐI CHIẾU TOÀN TỈNH</div><div className="text-xs text-[#F0C9C4]">Theo trang theo dõi của Công an tỉnh</div></div>
            <div><div className="text-[11px] text-[#F0C9C4]">Phường (tỉnh tính)</div><div className="so text-xl font-extrabold text-vang">{tinhTl != null ? pt(tinhTl) : '—'}</div></div>
            <div><div className="text-[11px] text-[#F0C9C4]">Trung bình tỉnh</div><div className="so text-xl font-extrabold">{tinhNay.tb_tinh != null ? pt(Number(tinhNay.tb_tinh)) : '—'}</div>
              {tinhNay.tb_tinh != null && tinhTl != null && <div className="text-[11px] text-[#F0C9C4]">{tinhTl - Number(tinhNay.tb_tinh) >= 0 ? 'Cao hơn' : 'Thấp hơn'} {Math.abs(tinhTl - Number(tinhNay.tb_tinh)).toFixed(2).replace('.', ',')} điểm</div>}</div>
            <div className="col-span-2 lg:col-span-1">{tinhNay.danh_gia && <span className={cx('inline-block rounded-lg bg-white px-2.5 py-1 text-[0.8125rem] font-bold', /chưa/i.test(tinhNay.danh_gia) ? 'text-nguy' : 'text-[#15803D]')}>{tinhNay.danh_gia}</span>}</div>
          </div>
        )}
      </div>

      <div className="xep-hang grid grid-cols-2 gap-3 lg:grid-cols-4">
        {the.map((t) => (
          <The key={t.nhan} as="div" className="the-noi flex flex-col gap-1 p-4">
            <div className="flex items-center gap-2"><span className={cx('flex h-9 w-9 items-center justify-center rounded-xl', t.mau)}>{t.icon}</span><span className="text-[0.8125rem] leading-tight text-mo">{t.nhan}</span></div>
            <span className="so mt-1 text-[1.625rem] font-extrabold leading-tight">{t.gt}</span>
            <span className="text-xs text-mo">{t.phu}</span>
            {t.d && <span className="mt-1 border-t border-vien pt-2 text-xs font-bold">{t.d}{ngayTruoc ? <span className="font-normal text-mo"> so với {nd(ngayTruoc)}</span> : null}</span>}
          </The>
        ))}
      </div>
      {chuaNhap.length > 0 && (
        <div className="rounded-xl border border-[#F2DFA8] bg-cam-nhat px-4 py-2.5 text-[0.8125rem] text-cam-dam">
          <b>{chuaNhap.length}/{dsTo.length}</b> tổ dân phố chưa có số liệu ngày {nd(ngayChon)}: {chuaNhap.map((x) => tenNgan(x.ten)).join(', ')}.
        </div>
      )}

      {/* Bức tranh 16 tổ dân phố */}
      <div className="flex flex-wrap items-end gap-2">
        <h2 className="m-0 flex-1 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Bức tranh {dsTo.length} tổ dân phố</h2>
        <div className="flex overflow-hidden rounded-xl border border-vien-2 bg-white text-[0.8125rem] font-semibold">
          <button onClick={() => setCheDo('o')} className={cx('flex items-center gap-1 px-3 py-1.5', cheDo === 'o' ? 'bg-do text-white' : 'text-mo-2')}><LayoutGrid className="h-3.5 w-3.5" />Ô</button>
          <button onClick={() => setCheDo('ban_do')} className={cx('flex items-center gap-1 px-3 py-1.5', cheDo === 'ban_do' ? 'bg-do text-white' : 'text-mo-2')}><IconBanDo className="h-3.5 w-3.5" />Bản đồ</button>
        </div>
        <div className="flex flex-wrap gap-3 text-[11px] text-mo">
          <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-[#16A34A] align-middle" />Đạt {pt(nguong, 0)}</span>
          <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-[#D97706] align-middle" />Từ TB phường</span>
          <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-nguy align-middle" />Dưới TB phường</span>
        </div>
      </div>
      {cheDo === 'ban_do' && (
        <Suspense fallback={<DangTai chu="Đang tải bản đồ…" />}>
          <BanDoTdp diem={ds.map((x) => ({ ma: x.ma, ten: tenNgan(x.ten), viDo: x.vi_do ?? null, kinhDo: x.kinh_do ?? null, mau: x.coSo ? mucMau(x.tl, nguong, T.tl).hex : '#9CA3AF', nhan: x.coSo ? Math.round(x.tl) + '%' : '—', co: 40, chiTiet: `${tenNgan(x.ten)}\n${x.coSo ? `${so(x.lam)}/${so(x.mau)} (${pt(x.tl, 1)})` : 'Chưa có số liệu'}` }))} />
        </Suspense>
      )}
      {cheDo === 'o' && <div className="xep-hang grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[...ds].sort((a, b) => a.thu_tu - b.thu_tu).map((x) => {
          const m = mucMau(x.tl, nguong, T.tl);
          return (
            <div key={x.ma} className={cx('the-noi relative flex flex-col gap-1.5 overflow-hidden rounded-2xl border bg-white p-3', x.coSo ? m.vien : 'border-vien')} title={x.ghiChu ?? undefined}>
              <div className={cx('absolute inset-x-0 top-0 h-1', x.coSo ? m.nen : 'bg-nen-3')} />
              <div className="flex items-center gap-1"><span className="min-w-0 flex-1 truncate text-[0.8125rem] font-bold">{tenNgan(x.ten)}</span>{x.coSo && x.coTruoc && x.tangTl !== 0 && <span className={cx('so text-[11px] font-bold', x.tangTl > 0 ? 'text-[#15803D]' : 'text-nguy')}>{x.tangTl > 0 ? '▲' : '▼'}{Math.abs(x.tangTl).toFixed(1).replace('.', ',')}</span>}</div>
              <div className={cx('so text-[1.5rem] font-extrabold leading-none', x.coSo ? m.chu : 'text-mo')}>{x.coSo ? pt(x.tl, 1) : '—'}</div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#F1EEE7]"><div className={cx('thanh-chay h-full rounded-full', m.nen)} style={{ width: `${Math.min(100, x.coSo ? x.tl : 0)}%` }} /></div>
              <div className="so text-[11px] text-mo">{x.coSo ? <>{so(x.lam)} / {so(x.mau)} · còn {so(Math.max(0, x.mau - x.lam))}</> : 'Chưa có số liệu'}</div>
            </div>
          );
        })}
      </div>}

      {xuHuong.length > 1 && <XuHuong ds={xuHuong} nguong={nguong} />}

      <h2 className="m-0 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Phân tích xếp hạng tổ dân phố</h2>
      <div className="grid gap-3 lg:grid-cols-3">
        <XepHang tieuDe="Xếp hạng tỷ lệ" phu="Từ thấp đến cao" ds={[...co].sort((a, b) => a.tl - b.tl)} gt={(x) => x.tl} nhan={(x) => pt(x.tl, 1)} max={Math.max(100, ...co.map((x) => x.tl))} mau={(x) => nenThanh(x.tl)} />
        <XepHang tieuDe="Biến động thực hiện" phu={ngayTruoc ? `So với ${nd(ngayTruoc)} · ít nhất trước` : 'Chưa có ngày trước để so sánh'} ds={[...co].filter((x) => x.coTruoc).sort((a, b) => a.tang - b.tang)} gt={(x) => Math.max(0, x.tang)} nhan={(x) => (x.tang > 0 ? '+' : '') + so(x.tang)} max={Math.max(1, ...co.map((x) => x.tang))} mau={(x) => (x.tang <= 0 ? 'bg-nguy' : 'bg-do')} />
        <XepHang tieuDe="Biến động tỷ lệ" phu="Chênh lệch điểm % · ít nhất trước" ds={[...co].filter((x) => x.coTruoc).sort((a, b) => a.tangTl - b.tangTl)} gt={(x) => Math.max(0, x.tangTl)} nhan={(x) => (x.tangTl > 0 ? '+' : '') + x.tangTl.toFixed(2).replace('.', ',')} max={Math.max(0.01, ...co.map((x) => x.tangTl))} mau={(x) => (x.tangTl <= 0 ? 'bg-nguy' : 'bg-[#B98A12]')} />
      </div>

      <h2 className="m-0 text-[0.8125rem] font-extrabold uppercase tracking-wide text-do">Bảng chi tiết kết quả thực hiện</h2>
      <The className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 p-3">
          <span className="flex-1 text-sm font-bold">Danh sách kết quả theo tổ dân phố</span>
          <input className={cx(lopO, 'min-h-10 w-56')} placeholder="Tìm tổ dân phố" value={tim} onChange={(e) => setTim(e.target.value)} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-[0.8125rem]">
            <thead className="bg-nen-2 text-left text-[0.75rem] text-mo">
              <tr>
                <Th c="thu_tu" ten="STT" /><Th c="ten" ten="Tổ dân phố" /><th className="px-2.5 py-2.5 font-semibold">Phụ trách</th>
                <Th c="mau" ten="Chỉ tiêu" phai /><Th c="lam" ten="Đã thực hiện" phai /><Th c="tl" ten="Tỷ lệ" phai /><Th c="chua" ten="Chưa thực hiện" phai />
                <Th c="tang" ten="Biến động TH" phai /><Th c="tangTl" ten="Biến động tỷ lệ" phai /><th className="px-2.5 py-2.5 font-semibold">Đánh giá</th>
              </tr>
            </thead>
            <tbody>
              {bang.map((x, i) => (
                <tr key={x.ma} className="border-t border-vien" title={x.ghiChu ?? undefined}>
                  <td className="px-2.5 py-2 text-mo">{i + 1}</td>
                  <td className="whitespace-nowrap px-2.5 py-2 font-bold text-do">{tenNgan(x.ten)}</td>
                  <td className="px-2.5 py-2 text-mo">{x.can_bo ?? '—'}</td>
                  <td className="so px-2.5 py-2 text-right">{x.coSo || x.mau ? so(x.mau) : '—'}</td>
                  <td className="so px-2.5 py-2 text-right">{x.coSo ? so(x.lam) : '—'}</td>
                  <td className={cx('so px-2.5 py-2 text-right font-extrabold', x.coSo ? mau(x.tl) : 'text-mo')}>{x.coSo ? pt(x.tl) : '—'}</td>
                  <td className="so px-2.5 py-2 text-right">{x.coSo ? (x.mau > x.lam ? so(x.mau - x.lam) : '-') : '—'}</td>
                  <td className="so px-2.5 py-2 text-right font-bold">{x.coSo && x.coTruoc ? muiTen(x.tang) : '—'}</td>
                  <td className="so px-2.5 py-2 text-right font-bold">{x.coSo && x.coTruoc ? muiTen(x.tangTl, 2, '%') : '—'}</td>
                  <td className="px-2.5 py-2">{danhGia(x)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-nen-2 font-extrabold text-do">
              <tr className="border-t border-vien">
                <td /><td className="whitespace-nowrap px-2.5 py-2.5">Toàn phường</td><td />
                <td className="so px-2.5 py-2.5 text-right">{so(T.mau)}</td><td className="so px-2.5 py-2.5 text-right">{so(T.lam)}</td>
                <td className="so px-2.5 py-2.5 text-right">{pt(T.tl)}</td><td className="so px-2.5 py-2.5 text-right">{so(Math.max(0, T.mau - T.lam))}</td>
                <td className="so px-2.5 py-2.5 text-right">{Tt ? muiTen(T.tang) : '—'}</td><td className="so px-2.5 py-2.5 text-right">{Tt ? muiTen(T.tl - Tt.tl, 2, '%') : '—'}</td><td />
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="px-3 py-2 text-xs text-mo">Tỷ lệ chung tính trên các tổ đã có số liệu. Đánh giá so với mức chỉ tiêu {pt(nguong, 0)} và trung bình phường ({pt(T.tl)}).</div>
      </The>
    </>
  );
}

function XepHang({ tieuDe, phu, ds, gt, nhan, max, mau }: { tieuDe: string; phu: string; ds: Dong[]; gt: (x: Dong) => number; nhan: (x: Dong) => string; max: number; mau: (x: Dong) => string }) {
  return (
    <The className="flex flex-col gap-2 p-4">
      <div><div className="text-sm font-bold">{tieuDe}</div><div className="text-xs text-mo">{phu}</div></div>
      {!ds.length && <div className="py-6 text-center text-xs text-mo">Chưa đủ số liệu</div>}
      <div className="flex flex-col gap-1.5">
        {ds.slice(0, 10).map((x) => (
          <div key={x.ma} className="grid grid-cols-[104px_1fr_52px] items-center gap-2 text-xs">
            <span className="truncate text-right text-mo-2">{tenNgan(x.ten)}</span>
            <div className="h-3 overflow-hidden rounded bg-[#F1EEE7]"><div className={cx('h-full rounded', mau(x))} style={{ width: `${Math.max(2, Math.min(100, (gt(x) / max) * 100))}%` }} /></div>
            <b className="so text-right">{nhan(x)}</b>
          </div>
        ))}
      </div>
    </The>
  );
}

function XuHuong({ ds, nguong }: { ds: { d: string; tl: number; tb: number | null }[]; nguong: number }) {
  const W = 1000, H = 220, L = 44, R = 16, Tp = 14, B = 30;
  const gtri = [...ds.map((x) => x.tl), ...ds.flatMap((x) => (x.tb != null ? [Number(x.tb)] : [])), nguong];
  const lo = Math.max(0, Math.floor((Math.min(...gtri) - 5) / 10) * 10), hi = Math.ceil((Math.max(...gtri) + 2) / 10) * 10;
  const X = (i: number) => L + (ds.length === 1 ? 0 : (i * (W - L - R)) / (ds.length - 1));
  const Y = (v: number) => Tp + ((hi - v) * (H - Tp - B)) / (hi - lo || 1);
  const luoi = Array.from({ length: (hi - lo) / 10 + 1 }, (_, i) => lo + i * 10);
  const coTb = ds.some((x) => x.tb != null);
  const buoc = Math.ceil(ds.length / 12);
  return (
    <The className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex-1"><div className="text-sm font-bold">Diễn biến tỷ lệ thực hiện</div><div className="text-xs text-mo">Tỷ lệ chung của phường qua các ngày trích xuất</div></div>
        <div className="flex gap-3 text-xs text-mo"><span><b className="text-do">—</b> Phường</span>{coTb && <span><b className="text-[#6B7280]">┅</b> TB tỉnh</span>}<span><b className="text-[#D4A017]">┅</b> Chỉ tiêu</span></div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Biểu đồ diễn biến tỷ lệ">
        {luoi.map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="#EDE9E1" /><text x={L - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#5B6170">{v}%</text></g>)}
        {nguong >= lo && nguong <= hi && <line x1={L} x2={W - R} y1={Y(nguong)} y2={Y(nguong)} stroke="#D4A017" strokeDasharray="6 5" strokeWidth="1.5" />}
        {coTb && <polyline fill="none" stroke="#9CA3AF" strokeWidth="2" strokeDasharray="5 4" points={ds.filter((x) => x.tb != null).map((x) => `${X(ds.indexOf(x))},${Y(Number(x.tb))}`).join(' ')} />}
        <polygon fill="rgba(142,27,34,.07)" points={`${X(0)},${H - B} ${ds.map((x, i) => `${X(i)},${Y(x.tl)}`).join(' ')} ${X(ds.length - 1)},${H - B}`} />
        <polyline fill="none" stroke="#8E1B22" strokeWidth="3" points={ds.map((x, i) => `${X(i)},${Y(x.tl)}`).join(' ')} />
        {ds.map((x, i) => <g key={x.d}><circle cx={X(i)} cy={Y(x.tl)} r="4" fill="#fff" stroke="#8E1B22" strokeWidth="2"><title>{`${nd(x.d)}: ${pt(x.tl)}`}</title></circle>{i % buoc === 0 || i === ds.length - 1 ? <text x={X(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="#5B6170">{nd(x.d).slice(0, 5)}</text> : null}</g>)}
        <text x={X(ds.length - 1) - 6} y={Y(ds[ds.length - 1].tl) - 10} textAnchor="end" fontSize="12" fontWeight="700" fill="#8E1B22">{pt(ds[ds.length - 1].tl)}</text>
      </svg>
    </The>
  );
}

// ===== Lịch sử =====
function LichSuCt({ ct, so: dsSo, tinh, cacNgay, duocNhap, xem, sua, taiLai }: { ct: ChiTieu; so: SoLieu[]; tinh: Tinh[]; cacNgay: string[]; duocNhap: boolean; xem: (d: string) => void; sua: (d: string) => void; taiLai: () => Promise<void> }) {
  const [xoa, setXoa] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  if (!cacNgay.length) return <The className="p-5 text-sm text-mo">Chưa có kỳ số liệu nào.</The>;
  const dong = [...cacNgay].reverse().map((d) => {
    const r = dsSo.filter((x) => x.ngay === d);
    const mau = r.reduce((s, x) => s + x.mau_so, 0), lam = r.reduce((s, x) => s + x.da_lam, 0);
    return { d, soTo: r.length, mau, lam, tl: mau ? (lam / mau) * 100 : 0, tinh: tinh.find((x) => x.ngay === d) };
  });
  const xacNhanXoa = async () => {
    if (!xoa) return; setDang(true);
    try { const { error } = await supabase.rpc('xoa_ct_tdp_ngay', { p_chi_tieu: ct.ma, p_ngay: xoa }); if (error) throw error; setXoa(null); await taiLai(); }
    catch (e) { alert(loiDe(e)); } finally { setDang(false); }
  };
  return (
    <The className="overflow-hidden">
      <div className="p-4 text-sm font-bold">Các kỳ số liệu · {ct.ten}</div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-[0.8125rem]">
          <thead className="bg-nen-2 text-left text-[0.75rem] text-mo"><tr>
            <th className="px-3 py-2.5">Ngày trích xuất</th><th className="px-3 py-2.5 text-right">Chỉ tiêu</th><th className="px-3 py-2.5 text-right">Đã thực hiện</th><th className="px-3 py-2.5 text-right">Tỷ lệ</th><th className="px-3 py-2.5 text-right">Tỉnh: TB tỉnh</th><th className="px-3 py-2.5" />
          </tr></thead>
          <tbody>
            {dong.map((x) => (
              <tr key={x.d} className="border-t border-vien">
                <td className="px-3 py-2.5"><div className="font-bold text-do">{nd(x.d)}</div><div className="text-xs text-mo">{x.soTo}/16 tổ dân phố có số liệu</div></td>
                <td className="so px-3 py-2.5 text-right">{so(x.mau)}</td>
                <td className="so px-3 py-2.5 text-right font-bold text-[#15803D]">{so(x.lam)}</td>
                <td className="so px-3 py-2.5 text-right font-extrabold">{pt(x.tl)}</td>
                <td className="so px-3 py-2.5 text-right text-mo">{x.tinh?.tb_tinh != null ? pt(Number(x.tinh.tb_tinh)) : '—'}</td>
                <td className="px-3 py-2.5"><div className="flex justify-end gap-1.5">
                  <Nut onClick={() => xem(x.d)}>Xem</Nut>
                  {duocNhap && <Nut onClick={() => sua(x.d)} icon={<Pencil className="h-4 w-4" />} ngan="">Sửa</Nut>}
                  {duocNhap && <Nut kieu="nguy" onClick={() => setXoa(x.d)} icon={<Trash2 className="h-4 w-4" />} aria-label="Xoá kỳ" />}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <HopThoai mo={!!xoa} dong={() => setXoa(null)} tieuDe="Xoá số liệu ngày này?">
        <p className="text-sm">Toàn bộ số liệu của <b>{ct.ten}</b> ngày <b>{xoa ? nd(xoa) : ''}</b> (16 tổ dân phố và số liệu tỉnh) sẽ bị xoá, không khôi phục được.</p>
        <div className="mt-4 flex justify-end gap-2"><Nut onClick={() => setXoa(null)}>Huỷ</Nut><Nut kieu="nguy" dangChay={dang} onClick={xacNhanXoa}>Xoá</Nut></div>
      </HopThoai>
    </The>
  );
}

// ===== Nhập số liệu =====
type ONhap = { mau: string; lam: string; ghi: string };
function NhapCt({ ct, dsTo, so: dsSo, tinh, ngayDau, xong }: { ct: ChiTieu; dsTo: To[]; so: SoLieu[]; tinh: Tinh[]; ngayDau: string; xong: (d: string) => Promise<void> }) {
  const [ngayN, setNgayN] = useState(ngayDau || homNayVN());
  const [o, setO] = useState<Record<string, ONhap>>({});
  const [t, setT] = useState({ mau: '', lam: '', tb: '', dg: '' });
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);

  // Nạp số liệu ngày đang chọn; chưa có thì lấy mẫu số của kỳ gần nhất trước đó (hoặc số hộ)
  useEffect(() => {
    const nay = new Map(dsSo.filter((x) => x.ngay === ngayN).map((x) => [x.to_dan_pho, x]));
    const truoc = new Map<string, SoLieu>();
    dsSo.filter((x) => x.ngay < ngayN).forEach((x) => truoc.set(x.to_dan_pho, x));
    const m: Record<string, ONhap> = {};
    dsTo.forEach((to) => {
      const a = nay.get(to.ma), b = truoc.get(to.ma);
      m[to.ma] = { mau: String(a?.mau_so ?? b?.mau_so ?? (ct.mau_so_ho ? to.so_ho : '')), lam: a ? String(a.da_lam) : '', ghi: a?.ghi_chu ?? '' };
    });
    setO(m);
    const ti = tinh.find((x) => x.ngay === ngayN);
    setT({ mau: ti?.mau_so != null ? String(ti.mau_so) : '', lam: ti?.da_lam != null ? String(ti.da_lam) : '', tb: ti?.tb_tinh != null ? String(ti.tb_tinh).replace('.', ',') : '', dg: ti?.danh_gia ?? '' });
  }, [ngayN, dsSo, tinh, dsTo, ct.mau_so_ho]);

  const truocMap = useMemo(() => { const m = new Map<string, SoLieu>(); dsSo.filter((x) => x.ngay < ngayN).forEach((x) => m.set(x.to_dan_pho, x)); return m; }, [dsSo, ngayN]);
  const sua = (ma: string, k: keyof ONhap, v: string) => setO((s) => ({ ...s, [ma]: { ...s[ma], [k]: k === 'ghi' ? v : v.replace(/[^\d]/g, '') } }));
  const daNhap = Object.values(o).filter((x) => x.lam !== '').length;
  const tongMau = dsTo.reduce((s, x) => s + (o[x.ma]?.lam !== '' ? Number(o[x.ma]?.mau || 0) : 0), 0);
  const tongLam = dsTo.reduce((s, x) => s + Number(o[x.ma]?.lam || 0), 0);
  const daCo = dsSo.some((x) => x.ngay === ngayN);

  const luu = async () => {
    setLoi(null);
    const sai = dsTo.find((x) => o[x.ma]?.lam !== '' && !Number(o[x.ma]?.mau));
    if (sai) { setLoi(`${sai.ten}: chưa có chỉ tiêu (mẫu số).`); return; }
    setDang(true);
    try {
      const { error } = await supabase.rpc('luu_ct_tdp_so_lieu', {
        p_chi_tieu: ct.ma, p_ngay: ngayN,
        p_dong: dsTo.map((x) => ({ to_dan_pho: x.ma, mau_so: o[x.ma]?.mau ?? '', da_lam: o[x.ma]?.lam ?? '', ghi_chu: o[x.ma]?.ghi ?? '' })),
        p_tinh: { mau_so: t.mau, da_lam: t.lam, tb_tinh: t.tb.replace(',', '.'), danh_gia: t.dg },
      });
      if (error) throw error;
      await xong(ngayN);
    } catch (e) { setLoi(loiDe(e)); } finally { setDang(false); }
  };

  return (
    <>
      <The className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <O nhan="Ngày trích xuất"><input type="date" className={lopO} value={ngayN} max={homNayVN()} onChange={(e) => e.target.value && setNgayN(e.target.value)} /></O>
          <div className="flex-1 text-[0.8125rem] text-mo">
            {daCo ? <Chip nen="bg-cam-nhat" chu="text-cam">Ngày này đã có số liệu – lưu sẽ ghi đè</Chip> : <Chip nen="bg-xanh-nhat" chu="text-xanh">Kỳ mới</Chip>}
            <div className="mt-1">Nhập <b>luỹ kế đã thực hiện</b> đến ngày trích xuất. Chỉ tiêu tự lấy theo kỳ trước{ct.mau_so_ho ? ' (mặc định bằng số hộ)' : ''}, sửa được khi có biến động. Để trống ô "Đã thực hiện" nếu tổ chưa có số liệu.</div>
          </div>
        </div>
      </The>
      <The className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-[0.8125rem]">
            <thead className="bg-nen-2 text-left text-[0.75rem] text-mo"><tr>
              <th className="px-2.5 py-2.5">Tổ dân phố</th><th className="px-2.5 py-2.5 text-right">Số hộ</th><th className="w-32 px-2.5 py-2.5">Chỉ tiêu (mẫu số)</th>
              <th className="px-2.5 py-2.5 text-right">Kỳ trước</th><th className="w-32 px-2.5 py-2.5">Đã thực hiện</th><th className="px-2.5 py-2.5 text-right">Tỷ lệ</th><th className="px-2.5 py-2.5">Ghi chú, khó khăn</th>
            </tr></thead>
            <tbody>
              {dsTo.map((x) => {
                const v = o[x.ma] ?? { mau: '', lam: '', ghi: '' };
                const tl = v.lam !== '' && Number(v.mau) ? (Number(v.lam) / Number(v.mau)) * 100 : null;
                const b = truocMap.get(x.ma);
                const giam = b && v.lam !== '' && Number(v.lam) < b.da_lam;
                return (
                  <tr key={x.ma} className="border-t border-vien">
                    <td className="px-2.5 py-1.5 font-semibold">{tenNgan(x.ten)}<div className="text-[11px] font-normal text-mo">{x.can_bo ?? ''}</div></td>
                    <td className="so px-2.5 py-1.5 text-right text-mo">{so(x.so_ho)}</td>
                    <td className="px-2.5 py-1.5"><input inputMode="numeric" className={cx(lopO, 'min-h-9 w-full text-right')} value={v.mau} onChange={(e) => sua(x.ma, 'mau', e.target.value)} /></td>
                    <td className="so px-2.5 py-1.5 text-right text-mo">{b ? so(b.da_lam) : '—'}</td>
                    <td className="px-2.5 py-1.5"><input inputMode="numeric" className={cx(lopO, 'min-h-9 w-full border-[#EBCF7A] bg-[#FFFBEA] text-right font-bold', giam && 'border-nguy')} value={v.lam} onChange={(e) => sua(x.ma, 'lam', e.target.value)} title={giam ? 'Thấp hơn kỳ trước' : undefined} /></td>
                    <td className="so px-2.5 py-1.5 text-right font-bold">{tl != null ? pt(tl) : '—'}{giam && <div className="text-[11px] font-normal text-nguy">thấp hơn kỳ trước</div>}</td>
                    <td className="px-2.5 py-1.5"><input className={cx(lopO, 'min-h-9 w-full')} value={v.ghi} onChange={(e) => sua(x.ma, 'ghi', e.target.value)} /></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-nen-2 font-extrabold text-do"><tr className="border-t border-vien">
              <td className="px-2.5 py-2.5">Toàn phường ({daNhap}/{dsTo.length} tổ)</td><td /><td className="so px-2.5 py-2.5 text-right">{so(tongMau)}</td><td />
              <td className="so px-2.5 py-2.5 text-right">{so(tongLam)}</td><td className="so px-2.5 py-2.5 text-right">{tongMau ? pt((tongLam / tongMau) * 100) : '—'}</td><td />
            </tr></tfoot>
          </table>
        </div>
      </The>
      <The className="flex flex-col gap-3 p-4">
        <div className="text-sm font-bold">Số liệu đối chiếu của tỉnh (không bắt buộc)</div>
        <div className="text-xs text-mo">Lấy từ trang theo dõi của Công an tỉnh cùng ngày trích xuất, để hiện dải "Đối chiếu với toàn tỉnh".</div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <O nhan="Chỉ tiêu của phường (tỉnh)"><input inputMode="numeric" className={lopO} value={t.mau} onChange={(e) => setT({ ...t, mau: e.target.value.replace(/[^\d]/g, '') })} /></O>
          <O nhan="Đã thực hiện (tỉnh)"><input inputMode="numeric" className={lopO} value={t.lam} onChange={(e) => setT({ ...t, lam: e.target.value.replace(/[^\d]/g, '') })} /></O>
          <O nhan="Trung bình toàn tỉnh (%)"><input inputMode="decimal" className={lopO} placeholder="vd 104,62" value={t.tb} onChange={(e) => setT({ ...t, tb: e.target.value.replace(/[^\d,.]/g, '') })} /></O>
          <O nhan="Đánh giá của tỉnh">
            <select className={lopO} value={t.dg} onChange={(e) => setT({ ...t, dg: e.target.value })}>
              <option value="">—</option><option>Hoàn thành</option><option>Chưa hoàn thành</option><option>Chưa hoàn thành, thấp hơn trung bình toàn tỉnh</option>
            </select>
          </O>
        </div>
      </The>
      {loi && <div className="rounded-xl bg-nguy-nhat px-4 py-2.5 text-sm text-nguy">{loi}</div>}
      <div className="flex justify-end"><Nut kieu="chinh" icon={<Save className="h-4 w-4" />} dangChay={dang} onClick={luu}>Lưu số liệu ngày {nd(ngayN)}</Nut></div>
    </>
  );
}

// ===== Thiết lập (Cơ quan Thường trực) =====
function ThietLap({ dsCt, dsTo, dv, taiLai }: { dsCt: ChiTieu[]; dsTo: To[]; dv: DonVi[]; taiLai: () => Promise<void> }) {
  const [sua, setSua] = useState<Partial<ChiTieu> & { moi?: boolean } | null>(null);
  const [suaTo, setSuaTo] = useState<To | null>(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const tenDv = (id: string | null) => dv.find((d) => d.id === id)?.ten ?? 'Chưa giao';
  const luuCt = async () => {
    if (!sua) return; setDang(true); setLoi(null);
    try {
      const { error } = await supabase.rpc('luu_ct_tdp_chi_tieu', { p: { ma: sua.ma, ten: sua.ten, chu_tri_id: sua.chu_tri_id ?? '', nguong: sua.nguong ?? 1, mau_so_ho: sua.mau_so_ho ?? true, thu_tu: sua.thu_tu ?? 99, hoat_dong: sua.hoat_dong ?? true } });
      if (error) throw error; setSua(null); await taiLai();
    } catch (e) { setLoi(loiDe(e)); } finally { setDang(false); }
  };
  const luuTo = async () => {
    if (!suaTo) return; setDang(true); setLoi(null);
    try {
      const { error } = await supabase.rpc('luu_ct_tdp_to', { p: { ma: suaTo.ma, ten: suaTo.ten, so_ho: suaTo.so_ho, can_bo: suaTo.can_bo ?? '' } });
      if (error) throw error; setSuaTo(null); await taiLai();
    } catch (e) { setLoi(loiDe(e)); } finally { setDang(false); }
  };
  return (
    <>
      <LienKetCongKhai />
      <The className="overflow-hidden">
        <div className="flex items-center gap-2 p-4"><span className="flex-1 text-sm font-bold">Chỉ tiêu và cơ quan chủ trì nhập số liệu</span>
          <Nut kieu="chinh" icon={<Plus className="h-4 w-4" />} onClick={() => setSua({ moi: true, ma: '', ten: '', nguong: 1, mau_so_ho: true, hoat_dong: true, thu_tu: dsCt.length + 1, chu_tri_id: null })}>Thêm chỉ tiêu</Nut></div>
        <table className="w-full text-[0.8125rem]">
          <thead className="bg-nen-2 text-left text-[0.75rem] text-mo"><tr><th className="px-3 py-2.5">Chỉ tiêu</th><th className="px-3 py-2.5">Cơ quan chủ trì</th><th className="px-3 py-2.5 text-right">Mức đạt</th><th className="px-3 py-2.5">Trạng thái</th><th /></tr></thead>
          <tbody>{dsCt.map((c) => (
            <tr key={c.ma} className="border-t border-vien">
              <td className="px-3 py-2.5"><div className="font-semibold">{c.ten}</div><div className="text-xs text-mo">Mã {c.ma}{c.mau_so_ho ? ' · mẫu số mặc định = số hộ' : ''}</div></td>
              <td className={cx('px-3 py-2.5 font-semibold', c.chu_tri_id ? 'text-do' : 'text-nguy')}>{tenDv(c.chu_tri_id)}</td>
              <td className="so px-3 py-2.5 text-right">{pt(c.nguong * 100, 0)}</td>
              <td className="px-3 py-2.5">{c.hoat_dong ? <Chip nen="bg-[#DCFCE7]" chu="text-[#15803D]">Đang theo dõi</Chip> : <Chip>Tạm ẩn</Chip>}</td>
              <td className="px-3 py-2.5 text-right"><Nut icon={<Pencil className="h-4 w-4" />} onClick={() => setSua({ ...c })}>Sửa</Nut></td>
            </tr>
          ))}</tbody>
        </table>
      </The>
      <The className="overflow-hidden">
        <div className="p-4 text-sm font-bold">16 tổ dân phố (từ 30/06/2026)</div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[0.8125rem]">
            <thead className="bg-nen-2 text-left text-[0.75rem] text-mo"><tr><th className="px-3 py-2.5">Tổ dân phố</th><th className="px-3 py-2.5 text-right">Số hộ</th><th className="px-3 py-2.5">Cán bộ phụ trách</th><th /></tr></thead>
            <tbody>{dsTo.map((x) => (
              <tr key={x.ma} className="border-t border-vien">
                <td className="px-3 py-2 font-semibold">{x.ten}</td><td className="so px-3 py-2 text-right">{so(x.so_ho)}</td><td className="px-3 py-2 text-mo">{x.can_bo ?? '—'}</td>
                <td className="px-3 py-2 text-right"><Nut icon={<Pencil className="h-4 w-4" />} onClick={() => setSuaTo({ ...x })}>Sửa</Nut></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </The>
      <HopThoai mo={!!sua} dong={() => setSua(null)} tieuDe={sua?.moi ? 'Thêm chỉ tiêu' : 'Sửa chỉ tiêu'}>
        {sua && <div className="flex flex-col gap-3">
          <O nhan="Mã chỉ tiêu" goiY="Chữ in hoa, không dấu, vd VNEID2"><input className={lopO} value={sua.ma ?? ''} disabled={!sua.moi} onChange={(e) => setSua({ ...sua, ma: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })} /></O>
          <O nhan="Tên chỉ tiêu"><input className={lopO} value={sua.ten ?? ''} onChange={(e) => setSua({ ...sua, ten: e.target.value })} /></O>
          <O nhan="Cơ quan chủ trì nhập số liệu" goiY="Tài khoản của đơn vị này được nhập số liệu; các đơn vị khác chỉ xem.">
            <select className={lopO} value={sua.chu_tri_id ?? ''} onChange={(e) => setSua({ ...sua, chu_tri_id: e.target.value || null })}>
              <option value="">— Chưa giao (chỉ Thường trực nhập) —</option>
              {dv.map((d) => <option key={d.id} value={d.id}>{d.ten}</option>)}
            </select>
          </O>
          <div className="grid grid-cols-2 gap-3">
            <O nhan="Mức đạt (%)"><input inputMode="numeric" className={lopO} value={Math.round((sua.nguong ?? 1) * 100)} onChange={(e) => setSua({ ...sua, nguong: Number(e.target.value.replace(/[^\d]/g, '') || 0) / 100 })} /></O>
            <O nhan="Thứ tự"><input inputMode="numeric" className={lopO} value={sua.thu_tu ?? ''} onChange={(e) => setSua({ ...sua, thu_tu: Number(e.target.value.replace(/[^\d]/g, '') || 0) })} /></O>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sua.mau_so_ho ?? true} onChange={(e) => setSua({ ...sua, mau_so_ho: e.target.checked })} /> Mẫu số mặc định bằng số hộ của tổ dân phố</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sua.hoat_dong ?? true} onChange={(e) => setSua({ ...sua, hoat_dong: e.target.checked })} /> Đang theo dõi (bỏ chọn để tạm ẩn)</label>
          {loi && <div className="text-sm text-nguy">{loi}</div>}
          <div className="flex justify-end gap-2"><Nut onClick={() => setSua(null)}>Huỷ</Nut><Nut kieu="chinh" dangChay={dang} onClick={luuCt} disabled={!sua.ma || !sua.ten}>Lưu</Nut></div>
        </div>}
      </HopThoai>
      <HopThoai mo={!!suaTo} dong={() => setSuaTo(null)} tieuDe="Sửa tổ dân phố">
        {suaTo && <div className="flex flex-col gap-3">
          <O nhan="Tên"><input className={lopO} value={suaTo.ten} onChange={(e) => setSuaTo({ ...suaTo, ten: e.target.value })} /></O>
          <O nhan="Số hộ"><input inputMode="numeric" className={lopO} value={suaTo.so_ho} onChange={(e) => setSuaTo({ ...suaTo, so_ho: Number(e.target.value.replace(/[^\d]/g, '') || 0) })} /></O>
          <O nhan="Cán bộ phụ trách" goiY="vd: Đ/c Nguyễn Văn A (CSKV)"><input className={lopO} value={suaTo.can_bo ?? ''} onChange={(e) => setSuaTo({ ...suaTo, can_bo: e.target.value })} /></O>
          {loi && <div className="text-sm text-nguy">{loi}</div>}
          <div className="flex justify-end gap-2"><Nut onClick={() => setSuaTo(null)}>Huỷ</Nut><Nut kieu="chinh" dangChay={dang} onClick={luuTo}>Lưu</Nut></div>
        </div>}
      </HopThoai>
    </>
  );
}

// ===== Nhập hàng loạt từ file Excel theo mẫu tổng hợp =====
const TEN_MAC_DINH: Record<string, string> = {
  QTS: 'Cài đặt, đăng ký tài khoản QUANGTRI-S',
  BHYT: 'Tích hợp thẻ bảo hiểm y tế vào VNeID',
  ASXH: 'Tích hợp tài khoản thanh toán, tài khoản hưởng an sinh xã hội',
};
function NhapFile({ dsCt, dsTo, quanTri, nhapDuoc, taiMau, dong, xong }: { dsCt: ChiTieu[]; dsTo: To[]; quanTri: boolean; nhapDuoc: (c: ChiTieu | undefined) => boolean; taiMau: () => void; dong: () => void; xong: (ngay: string, ma: string | null) => Promise<void> }) {
  const [kqDoc, setKqDoc] = useState<KetQuaDoc | null>(null);
  const [kqVd, setKqVd] = useState<KetQuaVanDong | null>(null);
  const [tenFile, setTenFile] = useState('');
  const [ngayN, setNgayN] = useState('');
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [keo, setKeo] = useState(false);

  const doc = async (f: File | undefined) => {
    if (!f) return;
    setLoi(null); setKqDoc(null); setKqVd(null); setTenFile(f.name);
    try {
      const vd = await docFileKetQua(f, dsTo);
      if (vd) { setKqVd(vd); setNgayN(vd.ngay ?? homNayVN()); return; }
      const r = await docFileTongHop(f, dsTo); setKqDoc(r); setNgayN(r.ngay ?? homNayVN());
    }
    catch (e) { setLoi(loiDe(e)); }
  };
  const ctCua = (ma: string) => dsCt.find((c) => c.ma === ma);
  const trangThai = (ma: string) => {
    const c = ctCua(ma);
    if (!c) return quanTri ? { ok: true, nhan: 'Sẽ tạo chỉ tiêu mới' } : { ok: false, nhan: 'Chưa có chỉ tiêu này trên web' };
    return nhapDuoc(c) ? { ok: true, nhan: c.ten } : { ok: false, nhan: 'Không phải đơn vị chủ trì – bỏ qua' };
  };
  const taoCtThieu = async (ma: string) => {
    if (ctCua(ma)) return;
    const { error } = await supabase.rpc('luu_ct_tdp_chi_tieu', { p: { ma, ten: TEN_MAC_DINH[ma] ?? `Tích hợp ${ma} vào VNeID`, chu_tri_id: '', nguong: ma === 'QTS' ? 0.6 : 1, mau_so_ho: false, thu_tu: dsCt.length + 1, hoat_dong: true } });
    if (error) throw error;
  };
  const luuVd = async () => {
    if (!kqVd || !ngayN) return;
    setDang(true); setLoi(null);
    try {
      const ok = kqVd.cacCt.filter((m) => trangThai(m).ok);
      for (const ma of ok) await taoCtThieu(ma);
      const { error } = await supabase.rpc('luu_ct_tdp_tong_hop', {
        p_ngay: ngayN,
        p_van_dong: kqVd.dong.filter((d) => d.ma).flatMap((d) => ok.filter((ma) => d.theoCt[ma] != null).map((ma) => ({ chi_tieu: ma, to_dan_pho: d.ma, so_luong: d.theoCt[ma] }))),
        p_he_thong: kqVd.heThong.filter((h) => ok.includes(h.ma)).map((h) => ({ chi_tieu: h.ma, mau_so: h.mau, da_lam: h.da })),
        p_ghi_chu: kqVd.dong.filter((d) => d.ma && d.ghiChu).map((d) => ({ to_dan_pho: d.ma, ghi_chu: d.ghiChu })),
      });
      if (error) throw error;
      await xong(ngayN, null);
    } catch (e) { setLoi(loiDe(e)); } finally { setDang(false); }
  };
  const luu = async () => {
    if (kqVd) return luuVd();
    if (!kqDoc || !ngayN) return;
    setDang(true); setLoi(null);
    try {
      let maDau: string | null = null;
      for (const ma of kqDoc.cacCt) {
        if (!trangThai(ma).ok) continue;
        await taoCtThieu(ma);
        const dongGui = kqDoc.dong.filter((d) => d.ma && d.theoCt[ma]).map((d) => {
          const v = d.theoCt[ma];
          return { to_dan_pho: d.ma, mau_so: d.tongNguoi ?? v.da + v.chua, da_lam: v.da, ghi_chu: '' };
        });
        const { error } = await supabase.rpc('luu_ct_tdp_so_lieu', { p_chi_tieu: ma, p_ngay: ngayN, p_dong: dongGui, p_tinh: null });
        if (error) throw error;
        maDau ??= ma;
      }
      await xong(ngayN, maDau);
    } catch (e) { setLoi(loiDe(e)); } finally { setDang(false); }
  };
  const coGhi = (!!kqDoc && kqDoc.cacCt.some((m) => trangThai(m).ok)) || (!!kqVd && kqVd.cacCt.some((m) => trangThai(m).ok));
  return (
    <HopThoai mo dong={dong} tieuDe="Nhập số liệu hàng loạt từ file Excel" rong="max-w-4xl">
      <div className="flex flex-col gap-3 text-sm">
        <div className="text-mo">Nhận 2 dạng file: <b>Bảng tổng hợp 16 tổ dân phố</b> (trang "Tổng hợp", cột "BHYT - Đã tích hợp"…) và <b>file Kết quả cộng dồn</b> (cột "Tích hợp TK ASXH", "Tích hợp BHYT", "Cài đặt QUANGTRI-S", ghi chú và số toàn phường). Web chỉ đọc số đếm; danh sách từng người trong file <b>không</b> được tải lên.</div>
        <label onDragOver={(e) => { e.preventDefault(); setKeo(true); }} onDragLeave={() => setKeo(false)} onDrop={(e) => { e.preventDefault(); setKeo(false); void doc(e.dataTransfer.files[0]); }}
          className={cx('flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed px-4 py-6 text-center', keo ? 'border-do bg-do/5' : 'border-vien-2 bg-nen-2')}>
          <Upload className="h-6 w-6 text-do" />
          <span className="font-semibold">{tenFile || 'Kéo thả hoặc bấm để chọn file .xlsx'}</span>
          <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => { void doc(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <button className="self-start text-[0.8125rem] font-semibold text-do underline" onClick={taiMau}>Tải file mẫu trắng (16 tổ dân phố)</button>
        {kqDoc && <>
          <div className="flex flex-wrap items-end gap-3">
            <O nhan="Ngày trích xuất" goiY={kqDoc.ngay ? 'Lấy từ tiêu đề file, sửa được' : 'Không đọc được ngày trong tiêu đề – chọn ngày'}><input type="date" className={lopO} value={ngayN} max={homNayVN()} onChange={(e) => setNgayN(e.target.value)} /></O>
            <div className="flex flex-col gap-1">{kqDoc.cacCt.map((m) => { const t = trangThai(m); return <span key={m}><Chip nen={t.ok ? 'bg-[#DCFCE7]' : 'bg-nguy-nhat'} chu={t.ok ? 'text-[#15803D]' : 'text-nguy'}>{m}</Chip> <span className="text-xs text-mo">{t.nhan}</span></span>; })}</div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-vien">
            <table className="w-full min-w-[640px] text-[0.8125rem]">
              <thead className="bg-nen-2 text-left text-[0.75rem] text-mo"><tr>
                <th className="px-2.5 py-2">Tổ dân phố (file)</th><th className="px-2.5 py-2 text-right">Tổng số người</th>
                {kqDoc.cacCt.map((m) => <th key={m} className="px-2.5 py-2 text-right">{m}: đã / chưa · tỷ lệ</th>)}
              </tr></thead>
              <tbody>
                {kqDoc.dong.map((d) => (
                  <tr key={d.tenFile} className={cx('border-t border-vien', !d.ma && 'bg-nguy-nhat')}>
                    <td className="px-2.5 py-1.5 font-semibold">{d.tenFile}{!d.ma && <span className="ml-1 text-xs text-nguy">(không khớp)</span>}</td>
                    <td className="so px-2.5 py-1.5 text-right">{d.tongNguoi != null ? so(d.tongNguoi) : '—'}</td>
                    {kqDoc.cacCt.map((m) => { const v = d.theoCt[m]; const mau = d.tongNguoi ?? (v ? v.da + v.chua : 0); return <td key={m} className="so px-2.5 py-1.5 text-right">{v ? <>{so(v.da)} / {so(v.chua)} · <b>{mau ? pt((v.da / mau) * 100) : '—'}</b></> : '—'}</td>; })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {kqDoc.canhBao.map((c) => <div key={c} className="text-xs text-nguy">{c}</div>)}
          <div className="text-xs text-mo">Chỉ tiêu (mẫu số) = "Tổng số người" của tổ. Nếu ngày này đã có số liệu, các tổ trong file sẽ được ghi đè.</div>
        </>}
        {kqVd && <>
          <div className="flex flex-wrap items-end gap-3">
            <O nhan="Ngày kết quả" goiY={kqVd.ngay ? 'Lấy từ tiêu đề file, sửa được' : 'Không đọc được ngày – chọn ngày'}><input type="date" className={lopO} value={ngayN} max={homNayVN()} onChange={(e) => setNgayN(e.target.value)} /></O>
            <div className="flex flex-col gap-1">{kqVd.cacCt.map((m) => { const t = trangThai(m); return <span key={m}><Chip nen={t.ok ? 'bg-[#DCFCE7]' : 'bg-nguy-nhat'} chu={t.ok ? 'text-[#15803D]' : 'text-nguy'}>{m}</Chip> <span className="text-xs text-mo">{t.nhan}</span></span>; })}</div>
          </div>
          {kqVd.heThong.length > 0 && <div className="grid gap-2 sm:grid-cols-3">{kqVd.heThong.map((h) => <div key={h.ma} className="rounded-xl border border-vien bg-nen-2 px-3 py-2"><div className="text-xs text-mo">Toàn phường · {h.ma}</div><div className="so font-bold">{so(h.da)} / {so(h.mau)} <span className="text-do">({pt((h.da / h.mau) * 100)})</span></div></div>)}</div>}
          <div className="overflow-x-auto rounded-xl border border-vien">
            <table className="w-full min-w-[560px] text-[0.8125rem]">
              <thead className="bg-nen-2 text-left text-[0.75rem] text-mo"><tr><th className="px-2.5 py-2">Tổ dân phố (file)</th>{kqVd.cacCt.map((m) => <th key={m} className="px-2.5 py-2 text-right">{m}</th>)}<th className="px-2.5 py-2">Ghi chú</th></tr></thead>
              <tbody>{kqVd.dong.map((d) => (
                <tr key={d.tenFile} className={cx('border-t border-vien', !d.ma && 'bg-nguy-nhat')}>
                  <td className="px-2.5 py-1.5 font-semibold">{d.tenFile}{!d.ma && <span className="ml-1 text-xs text-nguy">(không khớp)</span>}</td>
                  {kqVd.cacCt.map((m) => <td key={m} className="so px-2.5 py-1.5 text-right">{d.theoCt[m] != null ? so(d.theoCt[m]) : '—'}</td>)}
                  <td className="px-2.5 py-1.5 text-xs text-mo">{d.ghiChu ?? ''}</td>
                </tr>))}</tbody>
            </table>
          </div>
          {kqVd.canhBao.map((c) => <div key={c} className="text-xs text-nguy">{c}</div>)}
          <div className="text-xs text-mo">Số theo tổ là <b>kết quả vận động cộng dồn</b>; số toàn phường lưu làm số liệu hệ thống của ngày này. Xem ở thẻ Tổng hợp.</div>
        </>}
        {loi && <div className="rounded-xl bg-nguy-nhat px-3 py-2 text-nguy">{loi}</div>}
        <div className="flex justify-end gap-2"><Nut onClick={dong}>Huỷ</Nut><Nut kieu="chinh" icon={<Save className="h-4 w-4" />} dangChay={dang} disabled={!coGhi || !ngayN} onClick={luu}>Lưu số liệu{ngayN ? ` ngày ${nd(ngayN)}` : ''}</Nut></div>
      </div>
    </HopThoai>
  );
}

// ===== Liên kết theo dõi nhanh (không cần đăng nhập) =====
function LienKetCongKhai() {
  const lk = useDuLieu(async () => {
    const { data, error } = await supabase.rpc('ct_tdp_lien_ket', { p_hanh_dong: 'xem' });
    if (error) throw error;
    return data as { khoa: string; bat: boolean; cap_nhat: string };
  }, []);
  const [dang, setDang] = useState(false);
  const [daChep, setDaChep] = useState(false);
  const [hoiDoi, setHoiDoi] = useState(false);
  const lam = async (h: 'doi' | 'bat' | 'tat') => {
    setDang(true);
    try { const { error } = await supabase.rpc('ct_tdp_lien_ket', { p_hanh_dong: h }); if (error) throw error; await lk.taiLai(); }
    catch (e) { alert(loiDe(e)); } finally { setDang(false); setHoiDoi(false); }
  };
  if (lk.loi) return <The className="p-4 text-sm text-mo">Chưa bật được liên kết theo dõi nhanh: {loiDe(lk.loi)}</The>;
  if (!lk.data) return null;
  const url = `${window.location.origin}/xem/${lk.data.khoa}`;
  return (
    <The className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex-1 text-sm font-bold">Liên kết theo dõi nhanh (không cần đăng nhập)</span>
        {lk.data.bat ? <Chip nen="bg-[#DCFCE7]" chu="text-[#15803D]">Đang mở</Chip> : <Chip>Đã tắt</Chip>}
      </div>
      <div className="text-xs text-mo">Ai có liên kết đều xem được số liệu tổng hợp theo tổ dân phố (không có tên cán bộ, ghi chú). Đổi liên kết thì liên kết cũ hết hiệu lực ngay.</div>
      <div className="flex flex-wrap items-center gap-2">
        <input readOnly value={url} className={cx(lopO, 'min-h-10 flex-1 font-mono text-[0.8125rem]', !lk.data.bat && 'opacity-50')} onFocus={(e) => e.target.select()} />
        <Nut onClick={async () => { await navigator.clipboard.writeText(url); setDaChep(true); setTimeout(() => setDaChep(false), 1500); }} disabled={!lk.data.bat}>{daChep ? 'Đã chép' : 'Sao chép'}</Nut>
        <a href={url} target="_blank" rel="noreferrer" className={cx('inline-flex min-h-10 items-center rounded-xl border border-vien-2 bg-white px-3 text-sm font-semibold', !lk.data.bat && 'pointer-events-none opacity-50')}>Mở</a>
        <Nut onClick={() => setHoiDoi(true)} dangChay={dang}>Đổi liên kết</Nut>
        <Nut kieu={lk.data.bat ? 'nguy' : 'chinh'} dangChay={dang} onClick={() => lam(lk.data!.bat ? 'tat' : 'bat')}>{lk.data.bat ? 'Tắt' : 'Bật'}</Nut>
      </div>
      <HopThoai mo={hoiDoi} dong={() => setHoiDoi(false)} tieuDe="Đổi liên kết theo dõi?">
        <p className="text-sm">Liên kết hiện tại sẽ <b>hết hiệu lực ngay</b>; những người đã được gửi liên kết cũ sẽ không xem được nữa.</p>
        <div className="mt-4 flex justify-end gap-2"><Nut onClick={() => setHoiDoi(false)}>Huỷ</Nut><Nut kieu="chinh" dangChay={dang} onClick={() => lam('doi')}>Đổi liên kết</Nut></div>
      </HopThoai>
    </The>
  );
}
