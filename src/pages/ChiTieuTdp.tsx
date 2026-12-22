import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ClipboardList, Download, FileSpreadsheet, Layers, Map as IconBanDo, Upload, LayoutGrid, Pencil, Plus, Save, Settings2, SquarePen } from 'lucide-react';
import { laQuanTri, useAuth } from '../lib/auth';
import { loiDe, supabase } from '../lib/supabase';
import { kq, useDuLieu } from '../lib/useDuLieu';
import { homNayVN, ngay as dinhNgay } from '../lib/dinhDang';
import { docFileKetQua, xuatFileKetQua, xuatFileMauKetQua, type KetQuaVanDong } from '../lib/fileChiTieuTdp';
import TongHopDA06, { type THGhi, type THGiao, type THTinh, type THVd } from '../components/TongHopDA06';
import ChiTietChiTieuDA06 from '../components/ChiTietChiTieuDA06';
import { BangDanhSach, NapDanhSach } from '../components/DanhSachDanDA06';
import { KetQuaDonVi } from '../components/DonViDA06';
import { ThongKeNhap, TraCuuCongDan } from '../components/ThongKeNhapDA06';
import { NhapTrucTiep, TheoDoiNhap } from '../components/NhapChiTieuDA06';
const BanDo3D = lazy(() => import('../components/BanDo3D'));
import { Chip, cx, DangTai, HopLoi, HopThoai, lopO, Nut, O, The, TieuDeTrang } from '../components/ui';

// ===== Kiểu dữ liệu =====
type To = { ma: string; ten: string; so_ho: number; can_bo: string | null; thu_tu: number; vi_do?: number | null; kinh_do?: number | null };
type ChiTieu = { ma: string; ten: string; chu_tri_id: string | null; nguong: number; mau_so_ho: boolean; thu_tu: number; hoat_dong: boolean };
type DonVi = { id: string; ten: string };

const so = (n: number) => n.toLocaleString('de-DE');
const pt = (n: number, le = 2) => n.toFixed(le).replace('.', ',') + '%';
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


export default function ChiTieuTdp() {
  const { hoSo } = useAuth();
  const nen = useDuLieu(taiNen, []);
  const [maCt, setMaCt] = useState<string>('');
  type Tab = 'tong_hop' | 'tong_quan' | 'ban_do' | 'nhap' | 'theo_doi' | 'thiet_lap';
  const [tab, setTab] = useState<Tab>(() => { const q = new URLSearchParams(window.location.search).get('tab'); return (['tong_quan', 'ban_do', 'nhap', 'theo_doi', 'thiet_lap'].includes(q ?? '') ? q : 'tong_hop') as Tab; });

  const dsCt = (nen.data?.ct ?? []).filter((c) => c.hoat_dong || laQuanTri(hoSo));
  useEffect(() => { if (!maCt && dsCt.length) { const q = new URLSearchParams(window.location.search).get('ct'); setMaCt(dsCt.find((c) => c.ma === q)?.ma ?? dsCt[0].ma); } }, [dsCt.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const ct = dsCt.find((c) => c.ma === maCt) ?? null;

  // Một nguồn số liệu duy nhất: file kết quả hằng ngày (số toàn phường trên hệ thống + kết quả vận động tổ báo cáo)
  const th = useDuLieu(async () => {
    const [b, c, d, e] = await Promise.all([
      supabase.from('ct_tdp_tinh').select('chi_tieu, ngay, mau_so, da_lam, vd_tang_ngay'),
      supabase.from('ct_tdp_van_dong').select('chi_tieu, ngay, to_dan_pho, so_luong'),
      supabase.from('ct_tdp_ghi_chu').select('ngay, to_dan_pho, ghi_chu'),
      supabase.from('ct_tdp_giao').select('chi_tieu, to_dan_pho, so_phai'),
    ]);
    return { tinh: kq(b) as THTinh[], vanDong: (c.error ? [] : c.data) as THVd[], ghiChu: (d.error ? [] : d.data) as THGhi[], giao: (e.error ? [] : e.data) as THGiao[] };
  }, []);
  const ngayMoi = useMemo(() => [...new Set([...(th.data?.tinh ?? []).map((x) => x.ngay), ...(th.data?.vanDong ?? []).map((x) => x.ngay)])].sort().pop() ?? '', [th.data]);

  const nhapDuoc = (c: ChiTieu | null | undefined) => !!c && (laQuanTri(hoSo) || (hoSo?.vai_tro === 'don_vi' && !!hoSo.don_vi_id && hoSo.don_vi_id === c.chu_tri_id));
  const coQuyenNhapFile = laQuanTri(hoSo) || dsCt.some((c) => nhapDuoc(c));
  const [moFile, setMoFile] = useState(false);
  const [dangXuat, setDangXuat] = useState(false);
  const xuat = async () => {
    if (!th.data || !ngayMoi) return;
    setDangXuat(true);
    try {
      const { tinh, vanDong, ghiChu } = th.data;
      const cts = (nen.data?.ct ?? []).filter((c) => c.hoat_dong);
      const truocCua = (ds: { ngay: string }[], d: string) => [...new Set(ds.map((x) => x.ngay))].filter((x) => x < d).sort().pop() ?? null;
      const heThong: Record<string, { mau: number; da: number; tangNgay: number | null; tangHeThong: number | null }> = {};
      cts.forEach((c) => {
        const ht = tinh.filter((x) => x.chi_tieu === c.ma && x.mau_so && x.da_lam != null && x.ngay <= ngayMoi);
        const nay = ht.find((x) => x.ngay === ngayMoi); if (!nay) return;
        const dT = truocCua(ht, ngayMoi), truoc = ht.find((x) => x.ngay === dT);
        heThong[c.ma] = { mau: nay.mau_so!, da: nay.da_lam!, tangNgay: nay.vd_tang_ngay ?? null, tangHeThong: truoc ? nay.da_lam! - truoc.da_lam! : null };
      });
      const gom = (d: string | null) => { const m: Record<string, Record<string, number>> = {}; vanDong.filter((x) => x.ngay === d).forEach((x) => { (m[x.chi_tieu] ??= {})[x.to_dan_pho] = x.so_luong; }); return m; };
      const dVdT = truocCua(vanDong, ngayMoi);
      await xuatFileKetQua({
        ngay: ngayMoi, dsTo: nen.data?.to ?? [], dsCt: cts, heThong, vanDong: gom(ngayMoi), vdTruoc: dVdT ? gom(dVdT) : null,
        ghiChu: Object.fromEntries(ghiChu.filter((g) => g.ngay === ngayMoi).map((g) => [g.to_dan_pho, g.ghi_chu])),
        tenFile: `Ket qua DA06 ngay ${ngayMoi.split('-').reverse().join('.')}.xlsx`,
      });
    } catch (e) { alert(loiDe(e)); } finally { setDangXuat(false); }
  };
  const taiMau = async () => {
    try {
      const cts = (nen.data?.ct ?? []).filter((c) => c.hoat_dong && nhapDuoc(c));
      await xuatFileMauKetQua({ ngay: homNayVN(), dsTo: nen.data?.to ?? [], dsCt: cts.length ? cts : (nen.data?.ct ?? []).filter((c) => c.hoat_dong), tenFile: `Mau nhap so lieu DA06 ngay ${homNayVN().split('-').reverse().join('.')}.xlsx` });
    } catch (e) { alert(loiDe(e)); }
  };
  const tenChuTri = ct?.chu_tri_id ? nen.data?.dv.find((d) => d.id === ct.chu_tri_id)?.ten ?? '—' : 'Chưa giao';

  if (nen.dangTai && !nen.data) return <DangTai />;
  if (nen.loi) return <HopLoi loi={nen.loi} taiLai={nen.taiLai} />;
  const { to: dsTo = [], dv = [] } = nen.data ?? {};

  const cacTab = [
    { k: 'tong_hop' as const, ten: 'Tổng hợp', icon: <Layers className="h-4 w-4" /> },
    { k: 'tong_quan' as const, ten: 'Theo chỉ tiêu', icon: <LayoutGrid className="h-4 w-4" /> },
    { k: 'ban_do' as const, ten: 'Bản đồ 3D', icon: <IconBanDo className="h-4 w-4" /> },
    ...(coQuyenNhapFile ? [{ k: 'nhap' as const, ten: 'Nhập số liệu', icon: <SquarePen className="h-4 w-4" /> }] : []),
    { k: 'theo_doi' as const, ten: 'Theo dõi nhập liệu', icon: <ClipboardList className="h-4 w-4" /> },
    ...(laQuanTri(hoSo) ? [{ k: 'thiet_lap' as const, ten: 'Thiết lập', icon: <Settings2 className="h-4 w-4" /> }] : []),
  ];

  return (
    <div className="chu-ct flex flex-col gap-4">
      <TieuDeTrang tren="Đề án 06 · theo tổ dân phố" ten="Theo dõi tiến độ thực hiện chỉ tiêu" phai={<>
        <Nut icon={<FileSpreadsheet className="h-4 w-4" />} dangChay={dangXuat} onClick={xuat} disabled={!ngayMoi} title={ngayMoi ? `Xuất kết quả ngày ${nd(ngayMoi)}` : 'Chưa có số liệu'}>Xuất file kết quả</Nut>
        {coQuyenNhapFile && <Nut kieu="chinh" icon={<Upload className="h-4 w-4" />} onClick={() => setMoFile(true)}>Nhập từ file</Nut>}
      </>} />
      {moFile && <NhapFile dsCt={nen.data?.ct ?? []} dsTo={dsTo} quanTri={laQuanTri(hoSo)} nhapDuoc={nhapDuoc} dong={() => setMoFile(false)}
        xong={async () => { setMoFile(false); await nen.taiLai(); await th.taiLai(); if (tab !== 'nhap') setTab('tong_hop'); }} />}
      <div className="flex flex-wrap gap-2">
        {cacTab.map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)}
            className={cx('inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition', tab === t.k ? 'border-do bg-do text-white' : 'border-vien-2 bg-white text-mo-2 hover:bg-nen-2')}>
            {t.icon}{t.ten}
          </button>
        ))}
      </div>

      {tab === 'tong_quan' && (
        <The className="grid gap-3 p-4 sm:grid-cols-[2fr_1fr] lg:grid-cols-[2.2fr_1fr_1.4fr]">
          <O nhan="Chỉ tiêu theo dõi">
            <select className={lopO} value={maCt} onChange={(e) => setMaCt(e.target.value)}>
              {dsCt.map((c) => <option key={c.ma} value={c.ma}>{c.ten}{!c.hoat_dong ? ' (tạm ẩn)' : ''}</option>)}
            </select>
          </O>
          <div className="flex flex-col justify-end gap-1 text-[0.8125rem]">
            <span className="text-mo">Cơ quan chủ trì nhập số liệu</span>
            <span className="font-bold text-do">{tenChuTri}</span>
          </div>
        </The>
      )}

      {tab === 'tong_hop' && (th.loi ? <HopLoi loi={th.loi} taiLai={th.taiLai} /> : !th.data ? <DangTai /> : (
        <TongHopDA06 du={{ dsCt: dsCt.filter((c) => c.hoat_dong), dsTo, ...th.data }} />
      ))}
      {ct && tab === 'tong_quan' && (th.loi ? <HopLoi loi={th.loi} taiLai={th.taiLai} /> : !th.data ? <DangTai /> : (
        <ChiTietChiTieuDA06 key={ct.ma} du={{ dsCt: [ct], dsTo, tinh: th.data.tinh.filter((x) => x.chi_tieu === ct.ma), vanDong: th.data.vanDong.filter((x) => x.chi_tieu === ct.ma), ghiChu: th.data.ghiChu, giao: th.data.giao.filter((x) => x.chi_tieu === ct.ma) }} />
      ))}
      {tab === 'ban_do' && (th.loi ? <HopLoi loi={th.loi} taiLai={th.taiLai} /> : !th.data ? <DangTai /> : (
        <Suspense fallback={<DangTai chu="Đang tải bản đồ…" />}><BanDo3D du={{ dsCt: dsCt.filter((c) => c.hoat_dong), dsTo, ...th.data }} /></Suspense>
      ))}
      {tab === 'nhap' && coQuyenNhapFile && (th.loi ? <HopLoi loi={th.loi} taiLai={th.taiLai} /> : !th.data ? <DangTai /> : <>
        <div className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-mo">
          <span>Nhập trực tiếp bên dưới, hoặc dùng file mẫu:</span>
          <Nut icon={<Download className="h-4 w-4" />} onClick={taiMau}>Tải file mẫu</Nut>
          <Nut icon={<Upload className="h-4 w-4" />} onClick={() => setMoFile(true)}>Nhập từ file mẫu</Nut>
        </div>
        <NhapTrucTiep dsCt={dsCt} dsTo={dsTo} du={th.data} nhapDuoc={nhapDuoc} xong={th.taiLai} />
      </>)}
      {tab === 'theo_doi' && <><ThongKeNhap /><TraCuuCongDan dsTo={dsTo} /><KetQuaDonVi dsCt={dsCt.filter((c) => c.hoat_dong)} coQuyen={coQuyenNhapFile} /><BangDanhSach dsTo={dsTo} dsCt={dsCt.filter((c) => c.hoat_dong)} coQuyen={coQuyenNhapFile} xong={th.taiLai} /><TheoDoiNhap dsCt={dsCt} dv={dv} quanTri={laQuanTri(hoSo)} /></>}
      {tab === 'thiet_lap' && laQuanTri(hoSo) && <ThietLap dsCt={nen.data?.ct ?? []} dsTo={dsTo} dv={dv} taiLai={nen.taiLai} giao={th.data?.giao ?? []} tongHeThong={(ma) => { const r = (th.data?.tinh ?? []).filter((x) => x.chi_tieu === ma && x.mau_so).sort((a, b) => b.ngay.localeCompare(a.ngay))[0]; return r?.mau_so ?? null; }} nhapDuoc={nhapDuoc} taiLaiGiao={th.taiLai} />}
      {!dsCt.length && <The className="p-5 text-sm text-mo">Chưa có chỉ tiêu nào. Cơ quan Thường trực thêm chỉ tiêu ở thẻ Thiết lập.</The>}
    </div>
  );
}

// ===== Thiết lập (Cơ quan Thường trực) =====
function ThietLap({ dsCt, dsTo, dv, taiLai, giao, tongHeThong, nhapDuoc, taiLaiGiao }: { dsCt: ChiTieu[]; dsTo: To[]; dv: DonVi[]; taiLai: () => Promise<void>; giao: THGiao[]; tongHeThong: (ma: string) => number | null; nhapDuoc: (c: ChiTieu) => boolean; taiLaiGiao: () => Promise<void> }) {
  const [giaoCt, setGiaoCt] = useState<ChiTieu | null>(null);
  const [sua, setSua] = useState<Partial<ChiTieu> & { moi?: boolean } | null>(null);
  const [suaTo, setSuaTo] = useState<To | null>(null);
  const [napDs, setNapDs] = useState(false);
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
              <td className="px-3 py-2.5 text-right"><div className="flex justify-end gap-1.5">
                {nhapDuoc(c) && <Nut onClick={() => setGiaoCt(c)} title="Số phải thực hiện của từng tổ dân phố">Giao cho tổ{giao.some((g) => g.chi_tieu === c.ma) ? ' ✓' : ''}</Nut>}
                <Nut icon={<Pencil className="h-4 w-4" />} onClick={() => setSua({ ...c })}>Sửa</Nut></div></td>
            </tr>
          ))}</tbody>
        </table>
      </The>
      <The className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 p-4"><span className="flex-1 text-sm font-bold">16 tổ dân phố (từ 30/06/2026)</span>
          <Nut kieu="chinh" icon={<Upload className="h-4 w-4" />} onClick={() => setNapDs(true)}>Nạp danh sách người dân</Nut></div>
        {napDs && <NapDanhSach dsCt={dsCt} dsTo={dsTo} dong={() => setNapDs(false)} xong={async () => { await taiLai(); await taiLaiGiao(); }} />}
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
      {giaoCt && <GiaoTo ct={giaoCt} dsTo={dsTo} giao={giao.filter((g) => g.chi_tieu === giaoCt.ma)} tong={tongHeThong(giaoCt.ma)} dong={() => setGiaoCt(null)} xong={async () => { setGiaoCt(null); await taiLaiGiao(); }} />}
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

// ===== Giao số phải thực hiện cho từng tổ dân phố =====
function GiaoTo({ ct, dsTo, giao, tong, dong, xong }: { ct: ChiTieu; dsTo: To[]; giao: THGiao[]; tong: number | null; dong: () => void; xong: () => Promise<void> }) {
  const [o, setO] = useState<Record<string, string>>(() => Object.fromEntries(dsTo.map((t) => [t.ma, String(giao.find((g) => g.to_dan_pho === t.ma)?.so_phai ?? '')])));
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const tongHo = dsTo.reduce((a, t) => a + t.so_ho, 0);
  const cong = dsTo.reduce((a, t) => a + Number(o[t.ma] || 0), 0);
  const theoHo = () => {
    if (!tong) return;
    const tho = dsTo.map((t) => ({ ma: t.ma, v: (tong * t.so_ho) / tongHo }));
    const tron = tho.map((x) => ({ ...x, n: Math.floor(x.v) }));
    let du = tong - tron.reduce((a, x) => a + x.n, 0);
    [...tron].sort((a, b) => (b.v - b.n) - (a.v - a.n)).forEach((x) => { if (du > 0) { x.n++; du--; } });
    setO(Object.fromEntries(tron.map((x) => [x.ma, String(x.n)])));
  };
  const luu = async () => {
    setDang(true); setLoi(null);
    try {
      const { error } = await supabase.rpc('luu_ct_tdp_giao', { p_chi_tieu: ct.ma, p_dong: dsTo.map((t) => ({ to_dan_pho: t.ma, so_phai: o[t.ma] ?? '' })) });
      if (error) throw error; await xong();
    } catch (e) { setLoi(loiDe(e)); } finally { setDang(false); }
  };
  return (
    <HopThoai mo dong={dong} tieuDe={`Giao số phải thực hiện cho tổ · ${ct.ten}`} rong="max-w-2xl">
      <div className="flex flex-col gap-3 text-sm">
        <div className="text-mo">Số người mỗi tổ dân phố phải thực hiện. Bảng tổ dân phố dùng số này để tính tỷ lệ của tổ; để trống thì web tạm phân bổ theo số hộ.</div>
        <div className="flex flex-wrap items-center gap-2">
          <Nut onClick={theoHo} disabled={!tong}>Điền theo số hộ{tong ? ` (tổng ${so(tong)})` : ''}</Nut>
          <Nut onClick={() => setO(Object.fromEntries(dsTo.map((t) => [t.ma, ''])))}>Xoá hết</Nut>
          <span className={cx('ml-auto text-[0.8125rem] font-semibold', tong && cong && cong !== tong ? 'text-cam' : 'text-mo')}>Cộng {so(cong)}{tong ? ` / hệ thống ${so(tong)}` : ''}</span>
        </div>
        <div className="grid max-h-[55vh] gap-2 overflow-y-auto sm:grid-cols-2">
          {dsTo.map((t) => (
            <label key={t.ma} className="flex items-center gap-2 rounded-xl border border-vien px-3 py-1.5">
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{t.ten.replace(/^Tổ dân phố /, 'TDP ')}</span><span className="text-[11px] text-mo">{so(t.so_ho)} hộ</span></span>
              <input inputMode="numeric" className={cx(lopO, 'min-h-9 w-28 text-right')} value={o[t.ma] ?? ''} onChange={(e) => setO({ ...o, [t.ma]: e.target.value.replace(/[^\d]/g, '') })} />
            </label>
          ))}
        </div>
        {loi && <div className="rounded-xl bg-nguy-nhat px-3 py-2 text-nguy">{loi}</div>}
        <div className="flex justify-end gap-2"><Nut onClick={dong}>Huỷ</Nut><Nut kieu="chinh" icon={<Save className="h-4 w-4" />} dangChay={dang} onClick={luu}>Lưu</Nut></div>
      </div>
    </HopThoai>
  );
}

// ===== Nhập hàng loạt từ file Excel theo mẫu tổng hợp =====
const TEN_MAC_DINH: Record<string, string> = {
  QTS: 'Cài đặt, đăng ký tài khoản QUANGTRI-S',
  BHYT: 'Tích hợp thẻ bảo hiểm y tế vào VNeID',
  ASXH: 'Tích hợp tài khoản thanh toán, tài khoản hưởng an sinh xã hội',
  DDSN: 'Định danh số nhà',
};
function NhapFile({ dsCt, dsTo, quanTri, nhapDuoc, dong, xong }: { dsCt: ChiTieu[]; dsTo: To[]; quanTri: boolean; nhapDuoc: (c: ChiTieu | undefined) => boolean; dong: () => void; xong: () => Promise<void> }) {
  const [kqVd, setKqVd] = useState<KetQuaVanDong | null>(null);
  const [tenFile, setTenFile] = useState('');
  const [ngayN, setNgayN] = useState('');
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [keo, setKeo] = useState(false);

  const doc = async (f: File | undefined) => {
    if (!f) return;
    setLoi(null); setKqVd(null); setTenFile(f.name);
    try {
      const vd = await docFileKetQua(f, dsTo);
      if (!vd) throw new Error('Không nhận ra file kết quả. Chỉ nhận file KẾT QUẢ hằng ngày (cột "Tích hợp TK ASXH", "Tích hợp BHYT", "Cài đặt QUANGTRI-S" và dòng "được X/Y" toàn phường)');
      setKqVd(vd); setNgayN(vd.ngay ?? homNayVN());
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
        p_he_thong: ok.filter((ma) => kqVd.heThong.some((h) => h.ma === ma) || kqVd.tangNgay[ma] != null).map((ma) => { const h = kqVd.heThong.find((x) => x.ma === ma); return { chi_tieu: ma, mau_so: h?.mau ?? '', da_lam: h?.da ?? '', vd_tang_ngay: kqVd.tangNgay[ma] ?? '' }; }),
        p_ghi_chu: kqVd.dong.filter((d) => d.ma && d.ghiChu).map((d) => ({ to_dan_pho: d.ma, ghi_chu: d.ghiChu })),
      });
      if (error) throw error;
      await xong();
    } catch (e) { setLoi(loiDe(e)); } finally { setDang(false); }
  };
  const coGhi = !!kqVd && kqVd.cacCt.some((m) => trangThai(m).ok);
  return (
    <HopThoai mo dong={dong} tieuDe="Nhập số liệu hàng loạt từ file Excel" rong="max-w-4xl">
      <div className="flex flex-col gap-3 text-sm">
        <div className="text-mo">Nguồn số liệu duy nhất: <b>file KẾT QUẢ hằng ngày</b> — số toàn phường trên hệ thống (dòng "được X/Y"), số đã thực hiện (cộng dồn) của 16 tổ, số tăng trong ngày và ghi chú. Mỗi ngày nhập một file; nhập lại cùng ngày sẽ ghi đè.</div>
        <label onDragOver={(e) => { e.preventDefault(); setKeo(true); }} onDragLeave={() => setKeo(false)} onDrop={(e) => { e.preventDefault(); setKeo(false); void doc(e.dataTransfer.files[0]); }}
          className={cx('flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed px-4 py-6 text-center', keo ? 'border-do bg-do/5' : 'border-vien-2 bg-nen-2')}>
          <Upload className="h-6 w-6 text-do" />
          <span className="font-semibold">{tenFile || 'Kéo thả hoặc bấm để chọn file .xlsx'}</span>
          <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => { void doc(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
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
          <div className="text-xs text-mo">Số toàn phường là số chính để đánh giá đạt/chưa đạt; số theo tổ là <b>số đã thực hiện do tổ báo cáo</b>, dùng để xếp hạng tổ.</div>
        </>}
        {loi && <div className="rounded-xl bg-nguy-nhat px-3 py-2 text-nguy">{loi}</div>}
        <div className="flex justify-end gap-2"><Nut onClick={dong}>Huỷ</Nut><Nut kieu="chinh" icon={<Save className="h-4 w-4" />} dangChay={dang} disabled={!coGhi || !ngayN} onClick={luuVd}>Lưu số liệu{ngayN ? ` ngày ${nd(ngayN)}` : ''}</Nut></div>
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
  const url = lk.data.khoa === 'da06' ? `${window.location.origin}/da06` : `${window.location.origin}/xem/${lk.data.khoa}`;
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
