// Báo cáo tuần: đơn vị chủ trì nhập kết quả ngay trên bảng A4 nhiệm vụ (cột "Kết quả thực hiện");
// trang này để Cơ quan Thường trực, Lãnh đạo BCĐ xem tình hình gửi theo tuần, nhắc đơn vị chưa gửi, nhập thay trên bảng A4.
import { useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Bell, CalendarClock, Table2, ChevronDown, ChevronLeft, ChevronRight, Download, PenLine, Settings2 } from 'lucide-react';
import { loiDe, supabase } from '../lib/supabase';
import { kq, useBayGio, useDuLieu } from '../lib/useDuLieu';
import { laAdmin, laQuanTri, useAuth } from '../lib/auth';
import { ngayGioDu } from '../lib/dinhDang';
import { COT_NV, type NhiemVu, type TrangThaiNv } from '../lib/nhiemVu';
import { ghepCauHinh, KHOA_CAU_HINH } from '../lib/danhMucA4';
import {
  baoCaoHieuLuc, BCT_MAC_DINH, boTienTo, chuTre, gioHan, KHOA_BCT, muonMs, NHAN_TT_TUAN, TEN_THU, tinhTrangTuan, tuanCua, type CapNhatTuan, type CauHinhBCT, type TinhTrangTuan, type Tuan,
} from '../lib/baoCaoTuan';
import TheoDoiNhieuTuan from '../components/TheoDoiNhieuTuan';
import { daQuaHan, gomCapNhat, viecCuaTuan } from '../lib/chotTuan';
import { LienLacDonVi } from '../components/LienLacTrucTiep';
import { DangTai, HopLoi, HopThoai, lopO, Nut, O, Rong, The, TieuDeTrang, cx } from '../components/ui';

type NvT = NhiemVu;
type DonVi = { id: string; ma: string | null; ten: string; loai: string | null; thu_tu: number | null; phai_bao_cao: boolean };
// Dòng nhóm "Các trường công lập" chỉ hiện khi có nhiệm vụ giao cho nhóm; từng trường vẫn hiện đủ
const MA_NHOM = 'TRUONG_HOC';
type Viec = { n: NvT; tuan: CapNhatTuan[] };

export default function BaoCaoTuan() {
  const { hoSo } = useAuth();
  const quanTri = laQuanTri(hoSo);
  const admin = laAdmin(hoSo);
  const donVi = hoSo?.vai_tro === 'don_vi';
  const [lui, setLui] = useState(0);
  const [moCaiDat, setMoCaiDat] = useState(false);
  const [thongBao, setThongBao] = useState<string | null>(null);
  useBayGio(60000);

  const { data, loi, dangTai, taiLai } = useDuLieu(async () => {
    const [a, b, c, d] = await Promise.all([
      supabase.from('cau_hinh').select('khoa, gia_tri').in('khoa', [KHOA_BCT, KHOA_CAU_HINH]),
      supabase.from('v_nhiem_vu').select(COT_NV).eq('trang_thai_giao', 'da_duyet'),
      supabase.from('don_vi').select('id, ma, ten, loai, thu_tu, phai_bao_cao').eq('hoat_dong', true).order('thu_tu'),
      supabase.from('v_nhiem_vu_cap_nhat').select('nhiem_vu_id, noi_dung, luc, phan_tram, boi_ten, trang_thai_moi').order('luc', { ascending: false }).limit(4000),
    ]);
    const ch = (kq(a) ?? []) as { khoa: string; gia_tri: unknown }[];
    return {
      bct: { ...BCT_MAC_DINH, ...(ch.find((x) => x.khoa === KHOA_BCT)?.gia_tri as Partial<CauHinhBCT> | undefined) },
      a4: ghepCauHinh(ch.find((x) => x.khoa === KHOA_CAU_HINH)?.gia_tri as never),
      nv: (kq(b) ?? []) as unknown as NvT[], dv: (kq(c) ?? []) as DonVi[], cn: (kq(d) ?? []) as CapNhatTuan[],
    };
  }, []);

  const tuan = useMemo(() => tuanCua(new Date(), data?.bct ?? BCT_MAC_DINH, lui), [data, lui]);
  // Nhiệm vụ phải báo cáo tuần: cùng quy tắc với bảng A4 (canBaoCaoTuan) — đã duyệt giao, không phải nhiệm vụ lớn có nhiệm vụ con
  const viec = useMemo(() => data ? viecCuaTuan(data.nv, data.cn, gomCapNhat(data.cn), data.a4, tuan, lui > 0 || daQuaHan(tuan)) : [] as Viec[], [data, tuan, lui]);

  // Đơn vị nhập báo cáo tuần ngay trên bảng A4 nhiệm vụ
  if (donVi) return <Navigate to="/nhiem-vu?tab=chua_bct" replace />;
  if (loi) return <HopLoi loi={loi} taiLai={taiLai} />;
  if (dangTai && !data) return <DangTai />;
  if (!data) return null;

  const hanChu = `${TEN_THU[data.bct.thu]}, ${gioHan(data.bct)}`;
  return (
    <>
      <TieuDeTrang tren="Đơn vị chủ trì báo cáo kết quả nhiệm vụ hằng tuần" ten="Báo cáo tuần"
        phai={<>
          {admin
            ? <Nut icon={<Settings2 className="h-4 w-4" />} onClick={() => setMoCaiDat(true)} ngan="Hạn">Hạn nộp: {hanChu}</Nut>
            : <span className="flex h-10 items-center gap-1.5 rounded-xl bg-nen px-3 text-[0.8125rem] text-mo-2"><CalendarClock className="h-4 w-4" />Hạn {hanChu}</span>}
          {quanTri && <Link to="/nhiem-vu?tab=chua_bct" className="flex h-10 items-center gap-1.5 rounded-xl bg-[#8E1B22] px-3 text-[0.8125rem] font-semibold text-white hover:bg-[#6A0F14]"><Table2 className="h-4 w-4" /><span className="hidden sm:inline">Nhập trên bảng A4</span><span className="sm:hidden">Bảng A4</span></Link>}
        </>} />
      {thongBao && <div role="status" className="rounded-xl bg-[#DCFCE7] px-4 py-2.5 text-sm text-[#166534]">{thongBao}</div>}

      {/* Chọn tuần */}
      <div className="flex items-center gap-2 rounded-2xl border border-vien bg-white px-2 py-1.5">
        <button onClick={() => setLui(lui + 1)} aria-label="Tuần trước" className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-nen"><ChevronLeft className="h-5 w-5" /></button>
        <div className="flex min-w-0 flex-1 flex-col items-center text-center leading-tight">
          <b className="text-[0.9375rem]">{tuan.ten}</b>
          <span className="flex items-center gap-1 text-xs text-mo"><CalendarClock className="h-3.5 w-3.5 shrink-0" />Hạn {ngayGioDu(tuan.han.toISOString())}{lui === 0 && Date.now() <= tuan.han.getTime() ? ` · còn ${conLaiChu(tuan.han)}` : ''}{lui < 0 ? ' · tuần sau, chuẩn bị trước' : ''}</span>
        </div>
        <button disabled={lui <= (quanTri ? -1 : 0)} onClick={() => setLui(lui - 1)} aria-label="Tuần sau" className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-nen disabled:opacity-30"><ChevronRight className="h-5 w-5" /></button>
      </div>

      <BangTuan tuan={tuan} viec={viec} dv={data.dv} quanTri={quanTri} daNhac={setThongBao} />
      {quanTri && <TheoDoiNhieuTuan nv={data.nv} cn={data.cn} a4={data.a4} bct={data.bct} dv={data.dv} />}
      {moCaiDat && <HopCaiDat ch={data.bct} dong={() => setMoCaiDat(false)} xong={() => { setMoCaiDat(false); void taiLai(); }} />}
    </>
  );
}

const conLaiChu = (han: Date) => {
  const p = Math.max(0, Math.round((han.getTime() - Date.now()) / 60000));
  const ngay = Math.floor(p / 1440), gio = Math.floor((p % 1440) / 60);
  return ngay ? `${ngay} ngày ${gio} giờ` : gio ? `${gio} giờ ${p % 60} phút` : `${p} phút`;
};

// ---------- Bảng theo dõi của Thường trực / Lãnh đạo
// Bố cục: (1) dải số liệu tổng quan (bấm để lọc) → (2) lọc theo khối + tình trạng + tìm đơn vị → (3) bảng nhóm theo khối, mỗi khối có thống kê riêng,
// đơn vị chưa gửi / quá hạn xếp lên đầu mỗi khối; bấm dòng để xem từng nhiệm vụ.
const KHOI: [string, string][] = [['cong_an', 'Công an phường'], ['truong_hoc', 'Trường công lập'], ['phong_ban', 'Phòng, ban, đoàn thể'], ['lanh_dao', 'Lãnh đạo BCĐ']];
const khoiDv = (loai: string | null) => loai === 'cong_an' || loai === 'co_quan_thuong_truc' ? 'cong_an' : loai === 'truong_hoc' ? 'truong_hoc' : loai === 'lanh_dao_bcd' ? 'lanh_dao' : 'phong_ban';
// Thứ tự ưu tiên hiển thị: việc cần xử lý lên trước
const THU_TU_TT: Record<TinhTrangTuan, number> = { qua_han: 0, chua: 1, thieu: 2, tre: 3, du: 4, khong_co: 5 };
type LocTT = 'tat_ca' | 'chua_du' | 'du' | 'tre';
const LOC_TT: [LocTT, string][] = [['tat_ca', 'Tất cả'], ['chua_du', 'Chưa gửi đủ'], ['du', 'Đã gửi đủ'], ['tre', 'Nộp muộn']];
const phanTramTuan = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

type DongDv = { d: DonVi; ds: Viec[]; bao: Viec[]; cuoi: string | null; muon: number; tt: TinhTrangTuan };

function BangTuan({ tuan, viec, dv, quanTri, daNhac }: { tuan: Tuan; viec: Viec[]; dv: DonVi[]; quanTri: boolean; daNhac: (m: string) => void }) {
  const [mo, setMo] = useState<Set<string>>(new Set());
  const [nhac, setNhac] = useState<DonVi[] | null>(null);
  const [khoi, setKhoi] = useState('');
  const [locTT, setLocTT] = useState<LocTT>('tat_ca');
  const [tim, setTim] = useState('');

  const dong: DongDv[] = useMemo(() => dv.map((d) => {
    const ds = viec.filter((x) => x.n.chu_tri_don_vi_id === d.id);
    const bao = ds.filter((x) => x.tuan.length);
    // Trễ tính theo lần gửi ĐẦU TIÊN của từng nhiệm vụ: sửa lại sau hạn không bị tính trễ
    const muon = Math.max(0, ...bao.map((x) => muonMs(x.tuan, tuan.han)));
    const cuoi = bao.flatMap((x) => x.tuan).sort((a, b) => b.luc.localeCompare(a.luc))[0]?.luc ?? null;
    return { d, ds, bao, cuoi, muon, tt: tinhTrangTuan(ds.length, bao.length, muon > 0, tuan) };
  // Hiện ĐỦ mọi đơn vị phải báo cáo (kể cả đơn vị tuần này chưa có nhiệm vụ → "Không có nhiệm vụ"); đơn vị không bắt buộc báo cáo chỉ hiện khi có nhiệm vụ
  }).filter((x) => x.ds.length || (x.d.phai_bao_cao && x.d.ma !== MA_NHOM)), [dv, viec, tuan]);

  // Số liệu tổng quan (toàn bộ, không phụ thuộc bộ lọc)
  const coViec = dong.filter((x) => x.ds.length);
  const nvTong = coViec.reduce((s, x) => s + x.ds.length, 0), nvBao = coViec.reduce((s, x) => s + x.bao.length, 0);
  const duDv = coViec.filter((x) => x.tt === 'du' || x.tt === 'tre');
  const chuaDu = dong.filter((x) => ['chua', 'qua_han', 'thieu'].includes(x.tt));
  const quaHan = dong.filter((x) => x.tt === 'qua_han').length;
  const nopMuon = coViec.filter((x) => x.muon > 0);
  const khongViec = dong.length - coViec.length;
  const soKhoi = (k: string) => dong.filter((x) => khoiDv(x.d.loai) === k).length;

  // Lọc + nhóm theo khối
  const tk = tim.trim().toLowerCase();
  const hien = dong.filter((x) => (!khoi || khoiDv(x.d.loai) === khoi)
    && (locTT === 'tat_ca' ? true : locTT === 'chua_du' ? ['chua', 'qua_han', 'thieu'].includes(x.tt) : locTT === 'du' ? x.tt === 'du' || x.tt === 'tre' : x.muon > 0)
    && (!tk || x.d.ten.toLowerCase().includes(tk) || (x.d.ma ?? '').toLowerCase().includes(tk)));
  const nhom = KHOI.map(([k, ten]) => ({
    k, ten, ds: hien.filter((x) => khoiDv(x.d.loai) === k).sort((a, b) => THU_TU_TT[a.tt] - THU_TU_TT[b.tt] || (a.d.thu_tu ?? 0) - (b.d.thu_tu ?? 0)),
    tong: dong.filter((x) => khoiDv(x.d.loai) === k),
  })).filter((g) => g.ds.length);

  const batTatCa = () => setMo(mo.size ? new Set() : new Set(hien.filter((x) => x.ds.length).map((x) => x.d.id)));
  const doi = (id: string) => setMo((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const xuat = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(hien.map((x) => ({
      'Khối': KHOI.find(([k]) => k === khoiDv(x.d.loai))?.[1] ?? '', 'Đơn vị': x.d.ten, 'Nhiệm vụ phải báo cáo': x.ds.length, 'Đã báo cáo': x.bao.length,
      'Tỷ lệ (%)': x.ds.length ? phanTramTuan(x.bao.length, x.ds.length) : '', 'Tình trạng': NHAN_TT_TUAN[x.tt][0], 'Nộp muộn': x.muon > 0 ? chuTre(x.muon) : '', 'Gửi gần nhất': x.cuoi ? ngayGioDu(x.cuoi) : '',
    }))), 'Theo đơn vị');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(hien.flatMap((x) => x.ds.map((v) => ({
      'Đơn vị': x.d.ten, 'Mã': v.n.ma ?? '', 'Nhiệm vụ': v.n.ten, 'Tình trạng': v.tuan.length ? (muonMs(v.tuan, tuan.han) > 0 ? `Đã báo cáo, muộn ${chuTre(muonMs(v.tuan, tuan.han))}` : 'Đã báo cáo') : 'Chưa báo cáo',
      'Nội dung': v.tuan.length ? boTienTo(v.tuan[0].noi_dung) : '',
    })))), 'Theo nhiệm vụ');
    XLSX.writeFile(wb, `bao-cao-tuan-${tuan.so}-${tuan.nam}.xlsx`);
  };

  // Ô số liệu tổng quan: bấm để lọc
  const the = (nhan: string, giaTri: ReactNode, phu: ReactNode, mau: string, l?: LocTT) => (
    <button type="button" disabled={!l} onClick={() => l && setLocTT(locTT === l ? 'tat_ca' : l)} aria-pressed={l ? locTT === l : undefined}
      className={cx('flex min-w-0 flex-col items-start gap-0.5 rounded-2xl border bg-white px-3.5 py-3 text-left', l ? 'hover:bg-nen-2' : 'cursor-default', l && locTT === l ? 'border-[#6A0F14] ring-1 ring-[#6A0F14]' : 'border-vien')}>
      <span className="text-[0.75rem] text-mo">{nhan}</span>
      <span className={cx('mono text-[1.5rem] font-bold leading-tight', mau)}>{giaTri}</span>
      <span className="text-[11px] leading-snug text-mo">{phu}</span>
    </button>
  );

  if (dong.length === 0) return <Rong>Chưa có nhiệm vụ đã duyệt giao nào cần báo cáo tuần. Duyệt giao nhiệm vụ ở trang Nhiệm vụ BCĐ.</Rong>;
  return (
    <>
      {/* (1) Dải số liệu tổng quan */}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {the('Đơn vị đã gửi đủ', <>{duDv.length}<span className="text-[1rem] font-semibold text-mo">/{coViec.length}</span></>,
          <><span className="block h-1.5 w-full rounded-full bg-nen-3"><span className="block h-1.5 rounded-full bg-[#16A34A]" style={{ width: `${phanTramTuan(duDv.length, coViec.length)}%` }} /></span>
            {khongViec > 0 ? `${khongViec} đơn vị chưa có nhiệm vụ tuần này` : 'Đơn vị có nhiệm vụ phải báo cáo'}</>, 'text-[#166534]', 'du')}
        {the('Nhiệm vụ đã báo cáo', <>{nvBao}<span className="text-[1rem] font-semibold text-mo">/{nvTong}</span></>,
          <><span className="block h-1.5 w-full rounded-full bg-nen-3"><span className="block h-1.5 rounded-full bg-[#1E3A8A]" style={{ width: `${phanTramTuan(nvBao, nvTong)}%` }} /></span>{phanTramTuan(nvBao, nvTong)}% tổng nhiệm vụ phải báo cáo</>, 'text-xanh')}
        {the('Chưa gửi đủ', chuaDu.length, quaHan ? <b className="text-nguy">{quaHan} đơn vị quá hạn chưa gửi</b> : Date.now() > tuan.han.getTime() ? 'Đã qua hạn' : 'Còn trong hạn', chuaDu.length ? (quaHan ? 'text-nguy' : 'text-cam') : 'text-den', 'chua_du')}
        {the('Nộp muộn', nopMuon.length, nopMuon.length ? `Chậm nhất ${chuTre(Math.max(...nopMuon.map((x) => x.muon)))}` : 'Không đơn vị nào nộp muộn', nopMuon.length ? 'text-cam-dam' : 'text-den', 'tre')}
      </div>

      {/* (2) Lọc: khối · tình trạng · tìm đơn vị */}
      <div className="flex flex-col gap-2 rounded-2xl border border-vien bg-white p-2">
        <div role="tablist" aria-label="Khối đơn vị" className="flex gap-1 overflow-x-auto">
          {[['', 'Tất cả'] as [string, string], ...KHOI.filter(([k]) => soKhoi(k) > 0)].map(([k, ten]) => (
            <button key={k} role="tab" aria-selected={khoi === k} onClick={() => setKhoi(k)}
              className={cx('h-9 shrink-0 whitespace-nowrap rounded-lg px-3 text-[0.8125rem] font-semibold', khoi === k ? 'bg-ink text-white' : 'text-mo-2 hover:bg-nen')}>
              {ten} <span className={cx('mono text-[11px] font-normal', khoi === k ? 'text-white/80' : 'text-mo')}>{k ? soKhoi(k) : dong.length}</span></button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Tình trạng" className="flex gap-0.5 rounded-lg bg-nen p-0.5">
            {LOC_TT.map(([k, ten]) => (
              <button key={k} aria-pressed={locTT === k} onClick={() => setLocTT(k)} className={cx('h-8 whitespace-nowrap rounded-md px-2.5 text-[0.8125rem]', locTT === k ? 'bg-white font-semibold shadow-sm' : 'text-mo-2 hover:bg-white/60')}>{ten}</button>
            ))}
          </div>
          <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm đơn vị…" aria-label="Tìm đơn vị"
            className="h-9 min-w-[140px] flex-1 rounded-lg border border-vien-2 bg-nen-2 px-3 text-[0.8125rem] outline-none focus:border-xanh focus:bg-white sm:max-w-[240px] sm:flex-none" />
          <span className="flex-1" />
          <button type="button" onClick={batTatCa} className="h-9 rounded-lg px-3 text-[0.8125rem] font-semibold text-mo-2 hover:bg-nen">{mo.size ? 'Thu gọn' : 'Mở nhiệm vụ'}</button>
          <Nut icon={<Download className="h-4 w-4" />} onClick={() => void xuat()} ngan="Excel">Xuất Excel</Nut>
          {quanTri && chuaDu.length > 0 && <Nut kieu="chinh" icon={<Bell className="h-4 w-4" />} onClick={() => setNhac(chuaDu.map((x) => x.d))}>Nhắc {chuaDu.length} đơn vị</Nut>}
        </div>
      </div>

      {/* (3) Bảng theo khối */}
      {nhom.length === 0 ? <Rong>Không có đơn vị nào khớp bộ lọc.</Rong> : nhom.map((g) => {
        const coV = g.tong.filter((x) => x.ds.length);
        const nvT = coV.reduce((s, x) => s + x.ds.length, 0), nvB = coV.reduce((s, x) => s + x.bao.length, 0);
        const duG = coV.filter((x) => x.tt === 'du' || x.tt === 'tre').length;
        return (
          <The key={g.k} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-vien bg-nen-2 px-3 py-2.5 sm:px-4">
              <h2 className="m-0 text-[0.8125rem] font-bold uppercase tracking-wide text-mo-2">{g.ten}</h2>
              <span className="text-[0.8125rem] text-mo-2"><b className="mono">{duG}</b>/{coV.length} đơn vị đủ · <b className="mono">{nvB}</b>/{nvT} nhiệm vụ</span>
              <div className="h-1.5 w-24 rounded-full bg-nen-3"><div className="h-1.5 rounded-full bg-[#16A34A]" style={{ width: `${phanTramTuan(nvB, nvT)}%` }} /></div>
              <b className="mono text-[0.8125rem]">{phanTramTuan(nvB, nvT)}%</b>
            </div>
            <div className="hidden grid-cols-[minmax(0,1fr)_170px_150px_130px_84px] items-center gap-3 border-b border-[#F1EEE7] px-4 py-1.5 text-[11px] font-semibold text-mo sm:grid">
              <span>ĐƠN VỊ</span><span>ĐÃ BÁO CÁO</span><span>TÌNH TRẠNG</span><span>GỬI GẦN NHẤT</span><span />
            </div>
            {g.ds.map(({ d, ds, bao, cuoi, tt, muon }) => {
              const [nhan, chu, nen] = NHAN_TT_TUAN[tt];
              const m = mo.has(d.id), tl = phanTramTuan(bao.length, ds.length);
              return (
                <div key={d.id} className={cx('border-b border-[#F1EEE7] last:border-0', tt === 'qua_han' && 'bg-[#FFF8F8]')}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_170px_150px_130px_84px] sm:px-4">
                    <button onClick={() => ds.length && doi(d.id)} aria-expanded={m} disabled={!ds.length} className="flex min-w-0 items-center gap-2 text-left disabled:cursor-default">
                      <ChevronDown className={cx('h-4 w-4 shrink-0 text-mo transition', m && 'rotate-180', !ds.length && 'opacity-30')} />
                      <span className="min-w-0 text-[0.875rem] font-semibold leading-snug">{d.ten}</span>
                    </button>
                    <span className="justify-self-end whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold sm:order-3 sm:justify-self-start" style={{ color: chu, background: nen }}>{nhan}{muon > 0 && ` · muộn ${chuTre(muon)}`}</span>
                    <div className="col-span-2 flex items-center gap-2 pl-6 sm:order-2 sm:col-span-1 sm:pl-0">
                      {ds.length ? <>
                        <span className="mono w-10 shrink-0 text-[0.8125rem]">{bao.length}/{ds.length}</span>
                        <div className="h-1.5 max-w-[110px] flex-1 rounded-full bg-nen-3"><div className="h-1.5 rounded-full" style={{ width: `${tl}%`, background: chu }} /></div>
                        <span className="mono w-9 text-right text-[11px] text-mo">{tl}%</span>
                      </> : <span className="text-xs text-mo">—</span>}
                      <span className="ml-auto text-[11px] text-mo sm:hidden">{cuoi ? ngayGioDu(cuoi) : ''}</span>
                      {quanTri && ds.length > 0 && <Link to={`/nhiem-vu?tab=chua_bct&dv=${d.id}`} className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#8E1B22] hover:bg-do/5 sm:hidden"><PenLine className="h-3.5 w-3.5" />Nhập thay</Link>}
                    </div>
                    <span className="hidden text-xs text-mo sm:order-4 sm:block">{cuoi ? ngayGioDu(cuoi) : '—'}</span>
                    {quanTri && ds.length > 0 ? <Link to={`/nhiem-vu?tab=chua_bct&dv=${d.id}`} title="Mở bảng A4 các nhiệm vụ của đơn vị để nhập thay báo cáo tuần"
                      className="hidden h-8 items-center justify-end gap-1 rounded-lg px-2 text-xs font-semibold text-[#8E1B22] hover:bg-do/5 sm:order-5 sm:flex"><PenLine className="h-3.5 w-3.5" />Nhập thay</Link> : <span className="hidden sm:order-5 sm:block" />}
                  </div>
                  {m && ds.length > 0 && (
                    <ul className="m-0 flex list-none flex-col gap-2 bg-nen-2 px-3 py-3 pl-8 sm:px-4 sm:pl-10">
                      {[...ds].sort((a, b) => Number(!!a.tuan.length) - Number(!!b.tuan.length)).map((x) => {
                        const tre = muonMs(x.tuan, tuan.han);
                        return (
                          <li key={x.n.id} className="flex flex-col text-[0.8125rem]">
                            <span className="flex items-start gap-2"><span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', x.tuan.length ? (tre > 0 ? 'bg-[#F59E0B]' : 'bg-[#16A34A]') : 'bg-vien-2')} />
                              <Link to={`/nhiem-vu/${x.n.id}`} className="font-semibold text-den hover:underline">{x.n.ma && <span className="mono mr-1 text-xs text-mo">{x.n.ma}</span>}{x.n.ten}</Link></span>
                            <span className="pl-4 text-mo-2">{x.tuan.length
                              ? <>{boTienTo(x.tuan[0].noi_dung)}{x.tuan.length > 1 ? ' (đã sửa)' : ''}<span className="block text-[11px] text-mo">{ngayGioDu(x.tuan[0].luc)}{x.tuan[0].boi_ten ? ` · ${x.tuan[0].boi_ten}` : ''}{tre > 0 && <b className="text-[#B45309]"> · nộp muộn {chuTre(tre)}</b>}</span></>
                              : <i className="text-mo">Chưa báo cáo tuần này</i>}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {m && ds.length === 0 && <p className="m-0 bg-nen-2 px-3 py-3 pl-8 text-[0.8125rem] italic text-mo sm:px-4 sm:pl-10">Đơn vị chưa có nhiệm vụ nào phải báo cáo trong tuần này.</p>}
                </div>
              );
            })}
          </The>
        );
      })}
      {nhac && <HopNhacTuan tuan={tuan} ds={nhac} dong={() => setNhac(null)} xong={daNhac} />}
    </>
  );
}

function HopNhacTuan({ tuan, ds, dong, xong }: { tuan: Tuan; ds: DonVi[]; dong: () => void; xong: (m: string) => void }) {
  const [buoc, setBuoc] = useState<'chon' | 'lien_lac'>('chon');
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const gui = async () => {
    setDang(true); setLoi(null);
    const { error } = await supabase.from('thong_bao').insert(ds.map((d) => ({
      don_vi_id: d.id, tieu_de: `Nhắc báo cáo ${tuan.ten.split(' (')[0].toLowerCase()}`,
      noi_dung: `Hạn ${ngayGioDu(tuan.han.toISOString())}. Đề nghị đơn vị nhập kết quả các nhiệm vụ được giao chủ trì (cột Kết quả thực hiện trên bảng nhiệm vụ).`, duong_dan: '/nhiem-vu?tab=chua_bct',
    })));
    setDang(false);
    if (error) setLoi(loiDe(error)); else { xong(`Đã nhắc ${ds.length} đơn vị trên web.`); setBuoc('lien_lac'); }
  };
  return (
    <HopThoai mo dong={dong} tieuDe={buoc === 'chon' ? 'Nhắc đơn vị báo cáo tuần' : 'Gọi, nhắn trực tiếp'}>
      <div className="flex flex-col gap-3">
        {buoc === 'chon' ? <>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[0.875rem]">{ds.map((d) => <li key={d.id}>• {d.ten}</li>)}</ul>
          {loi && <HopLoi loi={loi} />}
          <div className="flex justify-end gap-2"><Nut onClick={dong}>Huỷ</Nut><Nut kieu="chinh" icon={<Bell className="h-4 w-4" />} dangChay={dang} onClick={() => void gui()}>Gửi thông báo nhắc</Nut></div>
        </> : <>
          <LienLacDonVi ds={ds.map((d) => ({ id: d.id, ten: d.ten }))} noiDung={`BCĐ 57 phường Nam Đông Hà nhắc: đơn vị chưa gửi đủ báo cáo ${tuan.ten.split(' (')[0].toLowerCase()} (hạn ${ngayGioDu(tuan.han.toISOString())}). Đề nghị cập nhật trên web BCĐ 57. Trân trọng.`} />
          <div className="flex justify-end"><Nut kieu="chinh" onClick={dong}>Xong</Nut></div>
        </>}
      </div>
    </HopThoai>
  );
}

function HopCaiDat({ ch, dong, xong }: { ch: CauHinhBCT; dong: () => void; xong: () => void }) {
  const [g, setG] = useState(ch);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const luu = async () => {
    setDang(true); setLoi(null);
    const { error } = await supabase.from('cau_hinh').upsert({ khoa: KHOA_BCT, gia_tri: g, mo_ta: 'Hạn nộp báo cáo tuần' });
    setDang(false);
    if (error) setLoi(loiDe(error)); else xong();
  };
  return (
    <HopThoai mo dong={dong} tieuDe="Hạn nộp & thời gian nhận báo cáo tuần">
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <O nhan="Thứ trong tuần"><select className={lopO} value={g.thu} onChange={(e) => setG({ ...g, thu: Number(e.target.value) })}>{Object.entries(TEN_THU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></O>
          <O nhan="Giờ"><select className={lopO} value={`${g.gio}:${g.phut ?? 0}`} onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); setG({ ...g, gio: h, phut: m }); }}>
            {Array.from({ length: 24 * 4 }, (_, i) => [Math.floor(i / 4), (i % 4) * 15]).map(([h, m]) => <option key={`${h}:${m}`} value={`${h}:${m}`}>{gioHan({ ...g, gio: h, phut: m })}</option>)}</select></O>
        </div>
        <div className="flex flex-col gap-1.5 rounded-xl bg-nen p-3">
          <b className="text-[0.8125rem]">Bắt đầu nhận báo cáo</b>
          <div className="grid grid-cols-2 gap-3">
            <select className={lopO} aria-label="Bắt đầu nhận báo cáo — thứ" value={g.mo?.thu ?? ''} onChange={(e) => setG({ ...g, mo: e.target.value ? { thu: Number(e.target.value), gio: g.mo?.gio ?? 7, phut: g.mo?.phut ?? 0 } : null })}>
              <option value="">Không giới hạn</option>{Object.entries(TEN_THU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select className={lopO} aria-label="Bắt đầu nhận báo cáo — giờ" disabled={!g.mo} value={`${g.mo?.gio ?? 7}:${g.mo?.phut ?? 0}`} onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); if (g.mo) setG({ ...g, mo: { ...g.mo, gio: h, phut: m } }); }}>
              {Array.from({ length: 24 * 4 }, (_, i) => [Math.floor(i / 4), (i % 4) * 15]).map(([h, m]) => <option key={`${h}:${m}`} value={`${h}:${m}`}>{gioHan({ ...g, gio: h, phut: m })}</option>)}</select>
          </div>
          <span className="text-xs text-mo">Từ lúc này đơn vị mới nhập được báo cáo của kỳ (trước hạn). VD: 07:00 thứ Hai.</span>
        </div>
        <div className="flex flex-col gap-1.5 rounded-xl bg-nen p-3">
          <b className="text-[0.8125rem]">Kết thúc nhận báo cáo</b>
          <div className="grid grid-cols-2 gap-3">
            <select className={lopO} aria-label="Kết thúc nhận báo cáo — thứ" value={g.dong?.thu ?? ''} onChange={(e) => setG({ ...g, dong: e.target.value ? { thu: Number(e.target.value), gio: g.dong?.gio ?? 11, phut: g.dong?.phut ?? 0 } : null })}>
              <option value="">Không giới hạn</option>{Object.entries(TEN_THU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select className={lopO} aria-label="Kết thúc nhận báo cáo — giờ" disabled={!g.dong} value={`${g.dong?.gio ?? 11}:${g.dong?.phut ?? 0}`} onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); if (g.dong) setG({ ...g, dong: { ...g.dong, gio: h, phut: m } }); }}>
              {Array.from({ length: 24 * 4 }, (_, i) => [Math.floor(i / 4), (i % 4) * 15]).map(([h, m]) => <option key={`${h}:${m}`} value={`${h}:${m}`}>{gioHan({ ...g, gio: h, phut: m })}</option>)}</select>
          </div>
          <span className="text-xs text-mo">Sau lúc này đơn vị không nhập được nữa (sau hạn; nộp sau hạn tính là nộp muộn). VD: 11:00 thứ Tư.</span>
        </div>
        <p className="m-0 text-xs text-mo">Áp dụng cho tất cả đơn vị chủ trì nhiệm vụ. Số liệu tuần N tính từ hạn nộp tuần N-1 đến hạn nộp tuần N; qua hạn thì chuyển sang kỳ kế tiếp.</p>
        {loi && <HopLoi loi={loi} />}
        <div className="flex justify-end gap-2"><Nut onClick={dong}>Huỷ</Nut><Nut kieu="chinh" dangChay={dang} onClick={() => void luu()}>Lưu</Nut></div>
      </div>
    </HopThoai>
  );
}

// Thẻ nhỏ trên trang chủ đơn vị: tình hình báo cáo tuần này + hạn
export function TheBaoCaoTuan({ dv }: { dv: string }) {
  const { data } = useDuLieu(async () => {
    const [a, b] = await Promise.all([
      supabase.from('cau_hinh').select('khoa, gia_tri').in('khoa', [KHOA_BCT, KHOA_CAU_HINH]),
      supabase.from('v_nhiem_vu').select('id, trang_thai').eq('chu_tri_don_vi_id', dv).eq('trang_thai_giao', 'da_duyet'),
    ]);
    const ch = (a.data ?? []) as { khoa: string; gia_tri: unknown }[];
    const bct = { ...BCT_MAC_DINH, ...(ch.find((x) => x.khoa === KHOA_BCT)?.gia_tri as Partial<CauHinhBCT> | undefined) };
    const a4 = ghepCauHinh(ch.find((x) => x.khoa === KHOA_CAU_HINH)?.gia_tri as never);
    const cha = new Set(Object.values(a4.dong).map((x) => x.cha).filter(Boolean) as string[]);
    const nv = ((b.data ?? []) as { id: string; trang_thai: TrangThaiNv }[]).filter((n) => !cha.has(n.id) && !['hoan_thanh', 'tam_dung'].includes(n.trang_thai));
    const t = tuanCua(new Date(), bct);
    const c = nv.length ? await supabase.from('v_nhiem_vu_cap_nhat').select('nhiem_vu_id, noi_dung, luc').in('nhiem_vu_id', nv.map((n) => n.id)).gte('luc', t.batDau.toISOString()) : { data: [] };
    const ds = (c.data ?? []) as { nhiem_vu_id: string; noi_dung: string; luc: string }[];
    const da = new Set(nv.map((n) => n.id).filter((id) => baoCaoHieuLuc(ds.filter((x) => x.nhiem_vu_id === id), t).length > 0));
    return { t, tong: nv.length, da: nv.filter((n) => da.has(n.id)).length };
  }, [dv]);
  if (!data || !data.tong) return null;
  const xong = data.da >= data.tong; const qua = !xong && Date.now() > data.t.han.getTime();
  return (
    <Link to={xong ? '/nhiem-vu' : '/nhiem-vu?tab=chua_bct'} className={cx('the-noi flex items-center gap-3 rounded-2xl border p-3.5 text-den', xong ? 'border-vien bg-white' : qua ? 'border-[#FBCFD4] bg-[#FFF5F6]' : 'border-[#F5D48A] bg-[#FFFBEB]')}>
      <CalendarClock className={cx('h-6 w-6 shrink-0', xong ? 'text-[#166534]' : qua ? 'text-nguy' : 'text-cam-dam')} />
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="text-[0.875rem]">Báo cáo {data.t.ten.split(' (')[0].toLowerCase()}</b>
        <span className="text-xs text-mo">{xong ? 'Đã báo cáo đủ các nhiệm vụ.' : `Hạn ${ngayGioDu(data.t.han.toISOString())}${qua ? ' — đã quá hạn' : ` · còn ${conLaiChu(data.t.han)}`}. Bấm để nhập trên bảng nhiệm vụ.`}</span>
      </span>
      <span className={cx('mono text-[1.25rem] font-bold', xong ? 'text-[#166534]' : 'text-den')}>{data.da}/{data.tong}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-mo" />
    </Link>
  );
}
