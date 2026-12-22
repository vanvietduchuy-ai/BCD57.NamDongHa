// Kết quả theo đơn vị phụ trách (4 khối) + quản lý đơn vị, liên kết nhập chung — cho Phòng VH-XH / Thường trực.
import { useState } from 'react';
import { loiDe, supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { cx, DangTai, HopLoi, HopThoai, Nut } from './ui';
import { VIET_TAT } from './DanhSachDanDA06';

type DvTH = { id: number; ten: string; nhom: number; loai: string | null; to: string | null; hoat_dong: boolean; phai: number; bo_sung: number; to_ds: string[] };
type TH = { khoa_chung: string | null; don_vi: DvTH[]; ket_qua: { dv: number; ct: string; da: number; he_thong: number; tich: number; hom_nay: number }[]; ho_tro: { dv: number; so: number; hom_nay: number }[]; nguoi_nhap: { dv: number; nguoi: string; so: number; cuoi: string }[] };
type Ct = { ma: string; ten: string; hoat_dong?: boolean };
const soVN = (n: number) => n.toLocaleString('de-DE');
const pt = (a: number, b: number) => (b ? (a / b * 100).toFixed(1).replace('.', ',') + '%' : '—');
const NHOM: Record<number, [string, string, string]> = {
  1: ['Khối 1', 'UBMTTQ, các tổ chức CT-XH, cơ quan tham mưu giúp việc Đảng ủy', '#1D4ED8'],
  2: ['Khối 2', 'Cơ quan, đơn vị thuộc UBND phường', '#0F766E'],
  3: ['Khối 3', '07 trường học công lập', '#7C3AED'],
  4: ['Khối 4', '16 Tổ CNSCĐ&ĐA06', '#B45309'],
};
const mauTl = (t: number) => (t >= 100 ? '#15803D' : t >= 70 ? '#65A30D' : t >= 40 ? '#D97706' : '#DC2626');

export function KetQuaDonVi({ dsCt, coQuyen }: { dsCt: Ct[]; coQuyen?: boolean }) {
  const dl = useDuLieu(async () => {
    const { data, error } = await supabase.rpc('ct_tdp_dv_tong_hop');
    if (error) throw error;
    return data as TH;
  }, []);
  const [tb, setTb] = useState<string | null>(null);
  const [ql, setQl] = useState(false);
  const [moRong, setMoRong] = useState<number | null>(null);
  if (dl.loi) return <HopLoi loi={dl.loi} taiLai={dl.taiLai} />;
  if (!dl.data) return <DangTai />;
  const d = dl.data;
  const cts = dsCt.filter((c) => c.hoat_dong !== false);
  const kq = (dv: number, ct: string) => d.ket_qua.find((k) => k.dv === dv && k.ct === ct);
  const link = d.khoa_chung ? `${window.location.origin}/nhap/${d.khoa_chung}` : '';
  const chep = async (s: string, bao: string) => { try { await navigator.clipboard.writeText(s); setTb(bao); } catch { window.prompt('Sao chép:', s); } };
  const doiKhoa = async () => {
    if (!window.confirm('Đổi liên kết nhập chung? Liên kết cũ sẽ không dùng được nữa.')) return;
    const { error } = await supabase.rpc('ct_tdp_doi_khoa_chung'); if (error) setTb(loiDe(error)); else { await dl.taiLai(); setTb('Đã đổi liên kết nhập chung.'); }
  };
  const dvs = d.don_vi.filter((x) => x.hoat_dong);
  // Tỷ lệ hoàn thành của đơn vị = trung bình các nội dung (đã / phải)
  const tlDv = (x: DvTH) => {
    if (!x.phai) return null;
    const t = cts.map((c) => { const k = kq(x.id, c.ma); return Math.min(100, ((k?.da ?? 0) / x.phai) * 100); });
    return t.reduce((a, b) => a + b, 0) / (t.length || 1);
  };
  const tongNhom = (n: number) => {
    const xs = dvs.filter((x) => x.nhom === n);
    const phai = xs.reduce((a, x) => a + x.phai, 0);
    return { phai, bs: xs.reduce((a, x) => a + x.bo_sung, 0), ct: cts.map((c) => { const da = xs.reduce((a, x) => a + (kq(x.id, c.ma)?.da ?? 0), 0); const hn = xs.reduce((a, x) => a + (kq(x.id, c.ma)?.hom_nay ?? 0), 0); return { c, da, hn }; }) };
  };
  const tinNhac = `📢 BCĐ 57 PHƯỜNG NAM ĐÔNG HÀ\nV/v cập nhật kết quả tích hợp BHYT, tài khoản ASXH trên VNeID và QUANGTRI-S\n\nCác cơ quan, đơn vị, trường học, Tổ CNSCĐ&ĐA06 cập nhật kết quả hằng ngày tại link chung:\n🔗 ${link.replace(/^https?:\/\//, '')}\n\n✅ Cách làm: mở link → chọn đơn vị của mình (theo khối) → ghi họ tên người nhập → tìm công dân và chạm vào ô BHYT / ASXH / QTS khi đã hoàn thành.\n• Làm cho công dân của đơn vị khác: vẫn tích, kết quả tính cho đơn vị phụ trách công dân đó.\n• Công dân ngoài danh sách: dùng mục "＋ Ngoài DS", tính cho đơn vị người nhập.\n\nLink có thông tin công dân, đề nghị không chia sẻ ra ngoài. Trân trọng!`;

  return (
    <section className="overflow-hidden rounded-xl border border-vien bg-white">
      <div className="bg-gradient-to-r from-[#6E1212] to-[#B23A22] px-4 py-3 text-white">
        <div className="text-[0.9375rem] font-bold">Kết quả theo đơn vị phụ trách · 4 khối</div>
        <div className="text-xs text-[#F6DCD8]">Mỗi công dân do 1 đơn vị chịu trách nhiệm; người nhập làm cho công dân đơn vị khác thì tính cho đơn vị phụ trách công dân đó. "Bổ sung" = công dân ngoài danh sách, tính cho đơn vị người nhập.</div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b border-vien px-4 py-2.5 text-[0.8125rem]">
        <span className="text-mo">Link nhập chung:</span><b className="break-all">{link.replace(/^https?:\/\//, '') || '—'}</b>
        {link && <><Nut onClick={() => chep(link, 'Đã sao chép link nhập chung.')}>Sao chép</Nut><Nut onClick={() => chep(tinNhac, 'Đã sao chép tin nhắn Zalo gửi các đơn vị.')}>Sao chép tin Zalo</Nut></>}
        {coQuyen && <><Nut onClick={doiKhoa}>Đổi link</Nut><Nut kieu="chinh" className="sm:ml-auto" onClick={() => setQl(true)}>Quản lý đơn vị</Nut></>}
        {tb && <div className="w-full text-xs font-semibold text-do">{tb}</div>}
      </div>

      <div className="grid gap-px bg-vien sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => { const t = tongNhom(n); const [ten, mo, mau] = NHOM[n]; return (
          <div key={n} className="bg-white px-4 py-3">
            <div className="text-xs font-bold" style={{ color: mau }}>{ten} <span className="font-normal text-mo">· {mo}</span></div>
            <div className="mt-1 text-[11px] text-mo">Phải thực hiện <b className="text-den">{soVN(t.phai)}</b> người{t.bs ? ` · bổ sung ${soVN(t.bs)}` : ''}</div>
            <div className="mt-1.5 flex flex-col gap-1">{t.ct.map(({ c, da, hn }) => { const p = t.phai ? da / t.phai * 100 : 0; return (
              <div key={c.ma} className="grid grid-cols-[44px_1fr_auto] items-center gap-2 text-[11.5px]">
                <span className="font-semibold">{VIET_TAT[c.ma] ?? c.ma}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-[#EFE9E2]"><i className="block h-full rounded-full" style={{ width: `${Math.min(100, p)}%`, background: mauTl(p) }} /></span>
                <span className="so">{soVN(da)} · <b style={{ color: mauTl(p) }}>{pt(da, t.phai)}</b>{hn ? <span className="text-[#15803D]"> +{hn}</span> : null}</span>
              </div>); })}</div>
          </div>); })}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] text-[0.8125rem]">
          <tbody>
            {[1, 2, 3, 4].map((n) => [
              <tr key={'h' + n} className="border-t-2 border-vien bg-[#FBF6EF]"><td colSpan={cts.length + 5} className="px-3 py-1.5 text-xs font-bold" style={{ color: NHOM[n][2] }}>{NHOM[n][0]} · {NHOM[n][1]}</td></tr>,
              <tr key={'c' + n} className="bg-nen-2 text-[0.6875rem] text-mo"><th className="px-3 py-1.5 text-left font-semibold">Đơn vị</th><th className="px-2 py-1.5 text-right font-semibold">Phải TH</th>
                {cts.map((c) => <th key={c.ma} className="px-2 py-1.5 text-right font-semibold">{VIET_TAT[c.ma] ?? c.ma} đã / tỷ lệ</th>)}
                <th className="px-2 py-1.5 text-right font-semibold">Hôm nay</th><th className="px-2 py-1.5 text-right font-semibold">Hỗ trợ ĐV khác</th><th className="px-3 py-1.5 text-left font-semibold">Đánh giá</th></tr>,
              ...dvs.filter((x) => x.nhom === n).map((x) => {
                const t = tlDv(x); const hn = cts.reduce((a, c) => a + (kq(x.id, c.ma)?.hom_nay ?? 0), 0);
                const ht = d.ho_tro.find((h) => h.dv === x.id); const nguoi = d.nguoi_nhap.filter((p) => p.dv === x.id).sort((a, b) => b.so - a.so);
                return [
                  <tr key={x.id} className="cursor-pointer border-t border-vien hover:bg-[#FBF8F4]" onClick={() => setMoRong(moRong === x.id ? null : x.id)}>
                    <td className="px-3 py-1.5"><div className="font-semibold">{x.ten}</div><div className="text-[10.5px] text-mo">{x.to_ds.length ? x.to_ds.length + ' tổ' : 'chưa giao danh sách'}{x.bo_sung ? ` · bổ sung ${x.bo_sung}` : ''}{nguoi.length ? ` · ${nguoi.length} người nhập` : ''}</div></td>
                    <td className="so px-2 py-1.5 text-right">{x.phai ? soVN(x.phai) : '—'}</td>
                    {cts.map((c) => { const k = kq(x.id, c.ma); const da = k?.da ?? 0; const p = x.phai ? da / x.phai * 100 : 0; return (
                      <td key={c.ma} className="so px-2 py-1.5 text-right">{soVN(da)} {x.phai ? <b style={{ color: mauTl(p) }}>· {pt(da, x.phai)}</b> : null}{k?.tich ? <div className="text-[10px] text-[#15803D]">tích {soVN(k.tich)}</div> : null}</td>); })}
                    <td className="so px-2 py-1.5 text-right">{hn ? <b className="text-[#15803D]">+{hn}</b> : <span className="text-mo">—</span>}</td>
                    <td className="so px-2 py-1.5 text-right">{ht ? soVN(ht.so) : '—'}</td>
                    <td className="px-3 py-1.5">{t == null ? <span className="text-[11px] text-mo">—</span> : t >= 100 ? <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 text-[11px] font-bold text-[#15803D]">Hoàn thành</span>
                      : <span className="rounded px-1.5 py-0.5 text-[11px] font-bold" style={{ background: mauTl(t) + '1A', color: mauTl(t) }}>{t >= 70 ? 'Khá' : t >= 40 ? 'Trung bình' : 'Chậm'} · {t.toFixed(0)}%</span>}</td>
                  </tr>,
                  moRong === x.id && <tr key={x.id + 'm'} className="bg-[#FBF8F4]"><td colSpan={cts.length + 5} className="px-4 py-2 text-[11.5px]">
                    {nguoi.length ? <div className="flex flex-wrap gap-x-4 gap-y-1">{nguoi.map((p) => <span key={p.nguoi}><b>{p.nguoi}</b> · {soVN(p.so)} lượt · lần cuối {new Date(p.cuoi).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</span>)}</div> : <span className="text-mo">Chưa có người nhập.</span>}
                  </td></tr>,
                ];
              }),
            ])}
          </tbody>
        </table>
      </div>
      {ql && <QuanLyDonVi ds={d.don_vi} dong={() => setQl(false)} xong={dl.taiLai} />}
    </section>
  );
}

function QuanLyDonVi({ ds, dong, xong }: { ds: DvTH[]; dong: () => void; xong: () => Promise<void> }) {
  const [ten, setTen] = useState('');
  const [nhom, setNhom] = useState(1);
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  const luu = async (id: number | null, t: string, n: number, hd: boolean) => {
    setDang(true); setLoi(null);
    const { error } = await supabase.rpc('ct_tdp_dv_luu', { p_id: id, p_ten: t, p_nhom: n, p_hoat_dong: hd });
    setDang(false);
    if (error) setLoi(loiDe(error)); else { if (!id) setTen(''); await xong(); }
  };
  return (
    <HopThoai mo dong={dong} tieuDe="Quản lý đơn vị thực hiện (4 khối)" rong="max-w-2xl">
      <div className="flex flex-col gap-3 text-[0.8125rem]">
        <div className="flex flex-wrap gap-2">
          <input value={ten} onChange={(e) => setTen(e.target.value)} placeholder="Tên đơn vị mới" className="h-10 min-w-[200px] flex-1 rounded-md border border-vien-2 px-2" />
          <select value={nhom} onChange={(e) => setNhom(Number(e.target.value))} className="h-10 rounded-md border border-vien-2 px-2">{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{NHOM[n][0]}</option>)}</select>
          <Nut kieu="chinh" dangChay={dang} disabled={!ten.trim()} onClick={() => luu(null, ten, nhom, true)}>Thêm</Nut>
        </div>
        {loi && <div className="font-semibold text-nguy">{loi}</div>}
        <div className="max-h-[55vh] overflow-auto rounded-lg border border-vien">
          <table className="w-full">
            <thead className="sticky top-0 bg-nen-2 text-left text-[0.6875rem] text-mo"><tr><th className="px-2 py-2">Đơn vị</th><th className="px-2 py-2">Khối</th><th className="px-2 py-2 text-right">Người giao</th><th className="px-2 py-2">Hoạt động</th></tr></thead>
            <tbody>{ds.map((x) => (
              <tr key={x.id} className={cx('border-t border-vien', !x.hoat_dong && 'opacity-50')}>
                <td className="px-2 py-1.5">{x.ten}</td>
                <td className="px-2 py-1.5"><select value={x.nhom} onChange={(e) => luu(x.id, x.ten, Number(e.target.value), x.hoat_dong)} className="h-8 rounded border border-vien-2 px-1">{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{NHOM[n][0]}</option>)}</select></td>
                <td className="so px-2 py-1.5 text-right">{x.phai || '—'}</td>
                <td className="px-2 py-1.5"><input type="checkbox" checked={x.hoat_dong} onChange={(e) => luu(x.id, x.ten, x.nhom, e.target.checked)} /></td>
              </tr>))}</tbody>
          </table>
        </div>
        <div className="flex justify-end"><Nut onClick={dong}>Đóng</Nut></div>
      </div>
    </HopThoai>
  );
}
