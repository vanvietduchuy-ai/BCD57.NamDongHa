// Danh sách người dân theo tổ dân phố: nạp từ file, tổ tích chọn từng người theo chỉ tiêu, tổng hợp cho Phòng VH-XH.
import { useEffect, useMemo, useState } from 'react';
import { loiDe, supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { cx, DangTai, HopLoi, HopThoai, Nut } from './ui';

type CtNgan = { ma: string; ten: string; hoi_so_nha?: boolean; hoat_dong?: boolean };
type ToNgan = { ma: string; ten: string };
const soVN = (n: number) => n.toLocaleString('de-DE');
export const boDau = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
export const VIET_TAT: Record<string, string> = { ASXH: 'ASXH', BHYT: 'BHYT', QTS: 'QTS', DDSN: 'Số nhà' };
const vietTat = (ma: string) => VIET_TAT[ma] ?? ma;
export const layNoNha = (dc: string | null) => {
  const m = (dc ?? '').replace(/^[\s.,]+/, '').match(/^((?:kiệt|kiet|hẻm|ngõ)\s*)?(\d+[a-zA-Z]?(?:[/-]\d+[a-zA-Z]?)*)/i);
  return m ? m[2] : '';
};

// ===== Đọc file danh sách =====
type DongDs = { stt: number | null; ho_ten: string; nam_sinh: number | null; dia_chi: string; so_nha: string; da: string[]; don_vi?: string };
export type ToDs = { sheet: string; to: ToNgan | null; cot: string[]; dong: DongDs[]; mau: number; khongRo: number; trungToKhac: { ten: string; so: number } | null; chon: boolean };
const MAU = new Set(['nguyen van a', 'le thi b', 'tran van c', 'pham thi d']);
function cotChiTieu(h: string, dsCt: CtNgan[]): string | null {
  const x = boDau(h);
  if (!x) return null;
  if (x.includes('y te') || x.includes('bhyt')) return dsCt.find((c) => c.ma === 'BHYT') ? 'BHYT' : null;
  if (x.includes('an sinh') || x.includes('asxh')) return dsCt.find((c) => c.ma === 'ASXH') ? 'ASXH' : null;
  if (x.includes('quangtri') || x.includes('quang tri-s') || x.includes('quang tri s')) return dsCt.find((c) => c.ma === 'QTS') ? 'QTS' : null;
  if (x.includes('dinh danh') || x === 'so nha') return dsCt.find((c) => c.ma === 'DDSN') ? 'DDSN' : null;
  const c = dsCt.find((c) => boDau(c.ten) === x || boDau(c.ma) === x);
  return c?.ma ?? null;
}
export async function docFileDanhSach(file: File, dsCt: CtNgan[], dsTo: ToNgan[]): Promise<ToDs[]> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer());
  const kq: ToDs[] = [];
  for (const ten of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[ten], { header: 1, raw: true, defval: null });
    const laTen = (c: string) => ['ho ten', 'ho va ten'].includes(boDau(c));
    const iH = rows.findIndex((r) => r.some((c) => typeof c === 'string' && laTen(c)));
    if (iH < 0) continue;
    const h = rows[iH].map((c) => String(c ?? ''));
    const iTen = h.findIndex((c) => laTen(c));
    const iDv = h.findIndex((c) => boDau(c).startsWith('don vi'));
    const iNam = h.findIndex((c) => boDau(c).includes('nam sinh') || boDau(c).includes('ngay sinh'));
    const iDc = h.findIndex((c) => boDau(c).includes('dia chi') || boDau(c).includes('thuong tru'));
    const iStt = h.findIndex((c) => boDau(c).startsWith('stt'));
    const cot: { i: number; ma: string }[] = [];
    h.forEach((c, i) => { const ma = cotChiTieu(c, dsCt); if (ma && !cot.some((x) => x.ma === ma)) cot.push({ i, ma }); });
    const sn = boDau(ten).replace(/^tdp\s*/, 'to dan pho ');
    const to = dsTo.find((t) => boDau(t.ten) === sn) ?? dsTo.find((t) => boDau(t.ten).endsWith(boDau(ten))) ?? null;
    const dong: DongDs[] = []; let mau = 0, khongRo = 0;
    for (const r of rows.slice(iH + 1)) {
      const ht = String(r[iTen] ?? '').replace(/\s+/g, ' ').replace(/[\s.]+$/, '').trim();
      if (!ht || (iStt >= 0 && typeof r[iStt] !== 'number' && !/^\d+$/.test(String(r[iStt] ?? '')))) continue;
      if (MAU.has(boDau(ht))) { mau++; continue; }
      const ns = Number(String(r[iNam] ?? '').match(/\d{4}/)?.[0] ?? '') || null;
      const dc = String(r[iDc] ?? '').replace(/\s+/g, ' ').trim();
      const da: string[] = [];
      cot.forEach(({ i, ma }) => {
        const v = boDau(String(r[i] ?? ''));
        if (!v) return;
        if (v.includes('chua') || v.includes('itua')) return;
        if (v.startsWith('da ') || v === 'da' || v.includes('da tich') || v === 'x' || v === 'co') { da.push(ma); return; }
        khongRo++;
      });
      dong.push({ stt: iStt >= 0 ? Number(r[iStt]) || null : null, ho_ten: ht, nam_sinh: ns, dia_chi: dc, so_nha: layNoNha(dc), da, ...(iDv >= 0 && r[iDv] ? { don_vi: String(r[iDv]).trim() } : {}) });
    }
    kq.push({ sheet: ten, to, cot: cot.map((x) => x.ma), dong, mau, khongRo, trungToKhac: null, chon: !!to && dong.length > 0 });
  }
  // Tổ có nhiều người trùng (họ tên + năm sinh) với tổ khác → có thể chép nhầm
  const khoa = kq.map((t) => new Set(t.dong.map((d) => boDau(d.ho_ten) + '|' + d.nam_sinh)));
  kq.forEach((t, i) => {
    kq.forEach((u, j) => {
      if (i === j) return;
      const so = t.dong.filter((d) => khoa[j].has(boDau(d.ho_ten) + '|' + d.nam_sinh)).length;
      if (so >= 20 && so > (t.trungToKhac?.so ?? 0)) t.trungToKhac = { ten: u.sheet, so };
    });
    if (t.mau > 0 || (t.trungToKhac && t.trungToKhac.so > t.dong.length * 0.1)) t.chon = false;
  });
  return kq;
}

export function NapDanhSach({ dsCt, dsTo, dong, xong }: { dsCt: CtNgan[]; dsTo: ToNgan[]; dong: () => void; xong: () => Promise<void> }) {
  const [ds, setDs] = useState<ToDs[] | null>(null);
  const [dang, setDang] = useState(false);
  const [tb, setTb] = useState<string[]>([]);
  const [loi, setLoi] = useState<string | null>(null);
  const doc = async (f: File | undefined) => {
    if (!f) return; setLoi(null); setTb([]);
    try { setDs(await docFileDanhSach(f, dsCt.filter((c) => c.hoat_dong !== false), dsTo)); } catch (e) { setLoi(loiDe(e)); }
  };
  const nap = async () => {
    if (!ds) return; setDang(true); setLoi(null); const ghi: string[] = [];
    try {
      for (const t of ds.filter((x) => x.chon && x.to)) {
        let k: { moi: number; cu: number; to_lech: number; tong: number } | null = null; let moi = 0, cu = 0, lech = 0;
        for (let i = 0; i < t.dong.length; i += 600) {
          const { data, error } = await supabase.rpc('ct_tdp_dan_nap', { p_to: t.to!.ma, p_cot: t.cot, p_ds: t.dong.slice(i, i + 600) });
          if (error) throw new Error(`${t.sheet}: ${loiDe(error)}`);
          k = data; moi += k!.moi; cu += k!.cu; lech += k!.to_lech;
        }
        ghi.push(`${t.to!.ten}: ${soVN(k?.tong ?? 0)} người (thêm ${soVN(moi)}, đã có ${soVN(cu)})${lech ? ` · ${lech} người tổ tích chưa khớp file` : ''}`);
        setTb([...ghi]);
      }
      await xong();
    } catch (e) { setLoi(loiDe(e)); } finally { setDang(false); }
  };
  return (
    <HopThoai mo dong={dong} tieuDe="Nạp danh sách người dân theo tổ" rong="max-w-3xl">
      <div className="flex flex-col gap-3 text-[0.8125rem]">
        <p className="m-0 text-mo">File Excel mỗi tổ một trang (TDP 1, TDP 2, …, Điếu Ngao…), có cột Họ tên, Năm sinh, Địa chỉ và cột trạng thái từng chỉ tiêu ("Đã tích hợp"/"Chưa tích hợp"). Nạp lại file mới để đối chiếu: người tổ đã tích mà file vẫn "chưa" sẽ bị đánh dấu chưa khớp. Không lưu số điện thoại.</p>
        <input type="file" accept=".xlsx,.xls" onChange={(e) => doc(e.target.files?.[0])} className="text-sm" />
        {ds && <div className="max-h-[50vh] overflow-auto rounded-lg border border-vien">
          <table className="w-full text-[0.8125rem]">
            <thead className="sticky top-0 bg-nen-2 text-left text-[0.6875rem] text-mo"><tr><th className="px-2 py-2" /><th className="px-2 py-2">Trang</th><th className="px-2 py-2">Tổ dân phố</th><th className="px-2 py-2 text-right">Số người</th><th className="px-2 py-2">Cột chỉ tiêu (đã)</th><th className="px-2 py-2">Lưu ý</th></tr></thead>
            <tbody>{ds.map((t, i) => (
              <tr key={t.sheet} className="border-t border-vien">
                <td className="px-2 py-1.5"><input type="checkbox" checked={t.chon} disabled={!t.to || !t.dong.length} onChange={(e) => setDs(ds.map((x, j) => (j === i ? { ...x, chon: e.target.checked } : x)))} /></td>
                <td className="px-2 py-1.5 font-semibold">{t.sheet}</td>
                <td className={cx('px-2 py-1.5', !t.to && 'text-nguy')}>{t.to?.ten ?? 'Không khớp tổ nào'}</td>
                <td className="so px-2 py-1.5 text-right">{soVN(t.dong.length)}</td>
                <td className="px-2 py-1.5">{t.cot.map((m) => `${vietTat(m)} ${soVN(t.dong.filter((d) => d.da.includes(m)).length)}`).join(' · ') || '—'}</td>
                <td className="px-2 py-1.5 text-[11px] text-[#B45309]">{[t.mau ? `${soVN(t.mau)} dòng mẫu (Nguyễn Văn A…) đã bỏ` : '', t.trungToKhac ? `${t.trungToKhac.so} người trùng với ${t.trungToKhac.ten}` : '', t.khongRo ? `${t.khongRo} ô trạng thái không đọc được (coi là chưa)` : ''].filter(Boolean).join(' · ')}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>}
        {tb.length > 0 && <div className="rounded-lg bg-[#F0FDF4] px-3 py-2 text-[#15803D]">{tb.map((x) => <div key={x}>✓ {x}</div>)}</div>}
        {loi && <div className="font-semibold text-nguy">{loi}</div>}
        <div className="flex justify-end gap-2"><Nut onClick={dong}>Đóng</Nut>
          <Nut kieu="chinh" dangChay={dang} disabled={!ds?.some((x) => x.chon)} onClick={nap}>Nạp {ds ? soVN(ds.filter((x) => x.chon).reduce((a, x) => a + x.dong.length, 0)) : ''} người</Nut></div>
      </div>
    </HopThoai>
  );
}

// ===== Tổng hợp danh sách cho Phòng VH-XH =====
type TH = { so_nguoi: Record<string, number>; goc: { to: string; ct: string; so: number; dc?: number }[]; phai?: { to: string; ct: string; so: number }[]; dau: { to: string; ct: string; he_thong: number; to_tich: number; hom_nay: number; lech: number }[] };
export function BangDanhSach({ dsTo, dsCt, coQuyen, xong }: { dsTo: (ToNgan & { thu_tu?: number })[]; dsCt: CtNgan[]; coQuyen?: boolean; xong?: () => Promise<void> }) {
  const [nap, setNap] = useState(false);
  const [dangKhop, setDangKhop] = useState(false);
  const [tb, setTb] = useState<string | null>(null);
  const dl = useDuLieu(async () => {
    const { data, error } = await supabase.rpc('ct_tdp_dan_tong_hop');
    if (error) throw error;
    return data as TH;
  }, []);
  if (dl.loi) return <HopLoi loi={dl.loi} taiLai={dl.taiLai} />;
  if (!dl.data) return <DangTai />;
  const d = dl.data;
  const cts = dsCt.filter((c) => c.hoat_dong !== false);
  const khop = async () => {
    setDangKhop(true); setTb(null);
    try {
      const kq: string[] = [];
      for (const c of cts) {
        const { data, error } = await supabase.rpc('ct_tdp_khop_tinh', { p_ct: c.ma });
        if (error) { if (/Chưa có số liệu của tỉnh/.test(error.message)) continue; throw error; }
        kq.push(`${vietTat(c.ma)} ${soVN(data.tong_da)}/${soVN(data.tong_phai)}`);
      }
      setTb('Đã khớp theo số tỉnh mới nhất: ' + kq.join(' · ')); await dl.taiLai(); await xong?.();
    } catch (e) { setTb(loiDe(e)); } finally { setDangKhop(false); }
  };
  const nutNap = coQuyen ? <div className="flex flex-wrap gap-2"><Nut dangChay={dangKhop} onClick={khop} title="Chia lại phần chênh giữa số tỉnh mới nhất và tổng các tổ">Khớp lại theo số tỉnh</Nut><Nut kieu="chinh" onClick={() => setNap(true)}>Nạp / đối chiếu danh sách người dân</Nut>
    {nap && <NapDanhSach dsCt={dsCt} dsTo={dsTo} dong={() => setNap(false)} xong={async () => { await dl.taiLai(); await xong?.(); }} />}</div> : null;
  if (!Object.keys(d.so_nguoi).length) return coQuyen ? <section className="flex flex-wrap items-center gap-3 rounded-xl border border-vien bg-white px-4 py-3 text-[0.8125rem]"><span className="flex-1 text-mo">Chưa có danh sách người dân. Nạp file danh sách để tổ dân phố tích chọn từng người theo chỉ tiêu.</span>{nutNap}</section> : null;
  const o = (to: string, ct: string) => {
    const x = d.dau.find((k) => k.to === to && k.ct === ct);
    const g = d.goc.find((k) => k.to === to && k.ct === ct);
    const phai = d.phai?.find((k) => k.to === to && k.ct === ct)?.so ?? null;
    const da = (g?.so ?? 0) + (g?.dc ?? 0) + (x?.he_thong ?? 0) + (x?.to_tich ?? 0);
    return { phai, da, dc: g?.dc ?? 0, tt: x?.to_tich ?? 0, hn: x?.hom_nay ?? 0, lech: x?.lech ?? 0 };
  };
  const tong = (ct: string) => dsTo.reduce((a, t) => { const x = o(t.ma, ct); return { phai: a.phai + (x.phai ?? 0), da: a.da + x.da, dc: a.dc + x.dc, tt: a.tt + x.tt, hn: a.hn + x.hn, lech: a.lech + x.lech }; }, { phai: 0, da: 0, dc: 0, tt: 0, hn: 0, lech: 0 });
  const N = Object.values(d.so_nguoi).reduce((a, b) => a + b, 0);
  const tl = (a: number, b: number | null) => (b ? (a / b * 100).toFixed(1).replace('.', ',') + '%' : '—');
  return (
    <section className="overflow-hidden rounded-xl border border-vien bg-white">
      <div className="flex flex-wrap items-start gap-3 px-4 py-3"><div className="min-w-0 flex-1"><div className="text-[0.9375rem] font-semibold">Danh sách người dân · số phải thực hiện, đã thực hiện theo tổ</div>
        <div className="text-xs text-mo">Tổng 16 tổ khớp số liệu của tỉnh: phần chênh được chia theo quy mô dân số từng tổ (cột "gồm … theo tỉnh"). Từ đó, người tổ tích thêm được cộng tiếp. "Chưa khớp" = tổ tích nhưng file mới vẫn ghi chưa.</div>
        {tb && <div className="mt-1 text-xs font-semibold text-do">{tb}</div>}</div>{nutNap}</div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-[0.8125rem]">
          <thead className="bg-nen-2 text-[0.6875rem] text-mo">
            <tr><th rowSpan={2} className="px-3 py-1.5 text-left">Tổ dân phố</th><th rowSpan={2} className="px-2 py-1.5 text-right">Người trong DS</th>
              {cts.map((c) => <th key={c.ma} colSpan={4} className="border-l border-vien px-2 py-1.5 text-center">{vietTat(c.ma)}</th>)}</tr>
            <tr>{cts.map((c) => [<th key={c.ma + 'a'} className="border-l border-vien px-2 py-1 text-right">Phải TH</th>, <th key={c.ma + 'b'} className="px-2 py-1 text-right">Đã TH</th>, <th key={c.ma + 'c'} className="px-2 py-1 text-right">Tỷ lệ</th>, <th key={c.ma + 'd'} className="px-2 py-1 text-right">Tổ tích</th>])}</tr>
          </thead>
          <tbody>
            {dsTo.map((t) => {
              const n = d.so_nguoi[t.ma] ?? 0;
              return (
                <tr key={t.ma} className="border-t border-vien">
                  <td className="whitespace-nowrap px-3 py-1.5 font-semibold">{t.ten.replace(/^Tổ dân phố /, 'TDP ')}</td>
                  <td className="so px-2 py-1.5 text-right">{n ? soVN(n) : <span className="text-[11px] text-[#B45309]">chưa có DS</span>}</td>
                  {cts.map((c) => { const x = o(t.ma, c.ma); return [
                    <td key={c.ma + 'a'} className="so border-l border-vien px-2 py-1.5 text-right text-mo">{x.phai != null ? soVN(x.phai) : '—'}</td>,
                    <td key={c.ma + 'b'} className="so px-2 py-1.5 text-right font-semibold">{soVN(x.da)}{x.dc !== 0 && <div className="text-[10px] font-normal text-mo">gồm {x.dc > 0 ? '+' : ''}{soVN(x.dc)} theo tỉnh</div>}</td>,
                    <td key={c.ma + 'c'} className="so px-2 py-1.5 text-right">{tl(x.da, x.phai)}</td>,
                    <td key={c.ma + 'd'} className="so px-2 py-1.5 text-right">{x.tt ? <b className="text-[#15803D]">{soVN(x.tt)}</b> : '—'}{x.hn > 0 && <div className="text-[10px] text-[#15803D]">+{x.hn} hôm nay</div>}{x.lech > 0 && <div className="text-[10px] font-semibold text-nguy">{x.lech} chưa khớp</div>}</td>,
                  ]; })}
                </tr>
              );
            })}
            <tr className="border-t-2 border-vien bg-[#FBF6EF] font-bold">
              <td className="px-3 py-2">Toàn phường</td><td className="so px-2 py-2 text-right">{soVN(N)}</td>
              {cts.map((c) => { const x = tong(c.ma); return [<td key={c.ma + 'a'} className="so border-l border-vien px-2 py-2 text-right">{x.phai ? soVN(x.phai) : '—'}</td>, <td key={c.ma + 'b'} className="so px-2 py-2 text-right">{soVN(x.da)}</td>, <td key={c.ma + 'c'} className="so px-2 py-2 text-right">{tl(x.da, x.phai || null)}</td>, <td key={c.ma + 'd'} className="so px-2 py-2 text-right text-[#15803D]">{x.tt ? soVN(x.tt) : '—'}{x.lech ? <div className="text-[10px] text-nguy">{x.lech} chưa khớp</div> : null}</td>]; })}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ===== Trang tổ tích chọn =====
type Ds = { chi_tieu: { ma: string; ten: string; hoi_so_nha: boolean }[]; dan: [number, string, number | null, string | null, string | null][]; dau: [number, string, string, string, string | null, string | null, string][]; goc: Record<string, number>; phai?: Record<string, number> };
type Dau = { nguon: string; ngay: string; nguoi: string | null; so_nha: string | null; luc: string };
export function DanhSachTo({ khoa, ds, homNay, han, daGuiHomNay, taiLai }: { khoa: string; ds: Ds; homNay: string; han: string; daGuiHomNay: string | null; taiLai: () => Promise<void> }) {
  const cts = ds.chi_tieu;
  const [dau, setDau] = useState<Map<string, Dau>>(new Map());
  useEffect(() => { setDau(new Map(ds.dau.map(([id, ct, nguon, ngay, nguoi, so_nha, luc]) => [`${id}|${ct}`, { nguon, ngay, nguoi, so_nha, luc }]))); }, [ds]);
  const [nguoi, setNguoi] = useState(() => { try { return localStorage.getItem('bcd57-to-nguoi') ?? ''; } catch { return ''; } });
  const [tim, setTim] = useState('');
  const [loc, setLoc] = useState<string>('chua');
  const [soHien, setSoHien] = useState(60);
  const [tb, setTb] = useState<{ chu: string; loi?: boolean } | null>(null);
  const [hoi, setHoi] = useState<{ loai: 'so_nha' | 'bo'; id: number; ct: string; so_nha: string } | null>(null);
  const [ghi, setGhi] = useState('');
  const [dangChot, setDangChot] = useState(false);
  useEffect(() => { if (!tb) return; const t = setTimeout(() => setTb(null), 3500); return () => clearTimeout(t); }, [tb]);
  useEffect(() => { try { if (nguoi.trim()) localStorage.setItem('bcd57-to-nguoi', nguoi.trim()); } catch { /* bỏ qua */ } }, [nguoi]);

  const tomTat = useMemo(() => cts.map((c) => {
    let tong = 0, hn = 0;
    dau.forEach((v, k) => { if (k.endsWith('|' + c.ma)) { tong++; if (v.nguon === 'to' && v.ngay === homNay) hn++; } });
    return { c, so: (ds.goc[c.ma] ?? 0) + tong, hn };
  }), [cts, dau, ds.goc, homNay]);
  const N = ds.dan.length;
  const q = boDau(tim);
  const loc1 = useMemo(() => ds.dan.filter(([id, ten, ns, dc]) => {
    if (q && !(boDau(ten).includes(q) || String(ns ?? '').includes(q) || boDau(dc ?? '').includes(q))) return false;
    if (loc === 'chua') return cts.some((c) => !dau.has(`${id}|${c.ma}`));
    if (loc === 'to') return cts.some((c) => dau.get(`${id}|${c.ma}`)?.nguon === 'to');
    if (loc.startsWith('ct:')) return !dau.has(`${id}|${loc.slice(3)}`);
    return true;
  }), [ds.dan, q, loc, cts, dau]);
  const demChua = (ma: string) => ds.dan.filter(([id]) => !dau.has(`${id}|${ma}`)).length;

  const gui = async (id: number, ct: string, bat: boolean, so_nha?: string) => {
    if (!nguoi.trim()) { setTb({ chu: 'Nhập họ tên người tích ở trên trước.', loi: true }); document.getElementById('o-nguoi')?.focus(); return; }
    const k = `${id}|${ct}`; const cu = dau.get(k);
    const moi = new Map(dau);
    if (bat) moi.set(k, { nguon: 'to', ngay: homNay, nguoi: nguoi.trim(), so_nha: so_nha ?? null, luc: new Date().toISOString() }); else moi.delete(k);
    setDau(moi);
    const { error } = await supabase.rpc('ct_tdp_to_tich', { p_khoa: khoa, p_nguoi: nguoi.trim(), p_dan: id, p_ct: ct, p_bat: bat, p_so_nha: so_nha ?? null });
    if (error) {
      setDau((m) => { const x = new Map(m); if (cu) x.set(k, cu); else x.delete(k); return x; });
      setTb({ chu: loiDe(error), loi: true });
    }
  };
  const bam = (id: number, c: Ds['chi_tieu'][number], dc: string | null, so_nha: string | null) => {
    const d = dau.get(`${id}|${c.ma}`);
    if (!d) { if (c.hoi_so_nha) setHoi({ loai: 'so_nha', id, ct: c.ma, so_nha: so_nha ?? layNoNha(dc) }); else void gui(id, c.ma, true); return; }
    if (d.nguon === 'to' && d.ngay === homNay) { setHoi({ loai: 'bo', id, ct: c.ma, so_nha: '' }); return; }
    setTb({ chu: d.nguon === 'he_thong' ? 'Đã thực hiện theo dữ liệu hệ thống — không sửa được.' : `Đã tích ngày ${d.ngay.slice(8, 10)}/${d.ngay.slice(5, 7)} — cần sửa, liên hệ Phòng VH-XH.` });
  };
  const chot = async () => {
    if (!nguoi.trim()) { setTb({ chu: 'Nhập họ tên người báo cáo.', loi: true }); return; }
    setDangChot(true);
    const { error } = await supabase.rpc('ct_tdp_to_chot', { p_khoa: khoa, p_nguoi: nguoi.trim(), p_ghi_chu: ghi });
    setDangChot(false);
    if (error) setTb({ chu: loiDe(error), loi: true }); else { setTb({ chu: 'Đã chốt báo cáo hôm nay.' }); setGhi(''); await taiLai(); }
  };
  const rongO = cts.length <= 2 ? 64 : cts.length === 3 ? 56 : 48;
  const luoi = { gridTemplateColumns: `minmax(0,1fr) repeat(${cts.length}, ${rongO}px)` };
  const hm = `${homNay.slice(8, 10)}/${homNay.slice(5, 7)}`;
  const hienThi = loc1.slice(0, soHien);

  return (
    <>
      <div className="-mt-1 flex gap-2 overflow-x-auto pb-1">
        {tomTat.map(({ c, so, hn }) => (
          <div key={c.ma} className="min-w-[132px] flex-1 rounded-xl border border-vien bg-white px-3 py-2">
            <div className="truncate text-[11px] text-mo">{c.ten}</div>
            <b className="so text-[1.125rem]">{soVN(so)}</b><span className="text-[11px] text-mo">/{soVN(ds.phai?.[c.ma] ?? N)}{ds.phai?.[c.ma] ? ` · ${(so / ds.phai[c.ma] * 100).toFixed(1).replace('.', ',')}%` : ''}</span>
            <div className="text-[11px]">{hn > 0 ? <b className="text-[#15803D]">+{hn} hôm nay</b> : <span className="text-mo">chưa tích hôm nay</span>}</div>
          </div>
        ))}
      </div>
      <section className="rounded-2xl border border-vien bg-white p-3">
        <div className="mb-1 text-xs text-mo">Người tích (lưu kèm từng lượt tích)</div>
        <input id="o-nguoi" value={nguoi} onChange={(e) => setNguoi(e.target.value)} placeholder="Họ tên, chức danh (vd: Nguyễn Văn A · Tổ trưởng)" className="h-11 w-full rounded-xl border border-vien-2 px-3 text-base outline-none focus:border-do" />
        <input value={tim} onChange={(e) => { setTim(e.target.value); setSoHien(60); }} placeholder="🔍 Tìm tên, năm sinh, số nhà, đường…" className="mt-2 h-11 w-full rounded-xl border border-vien-2 px-3 text-base outline-none focus:border-do" />
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5 text-xs">
          {[['chua', `Chưa xong`], ...cts.map((c) => [`ct:${c.ma}`, `Chưa ${vietTat(c.ma)} (${soVN(demChua(c.ma))})`]), ['to', 'Tổ đã tích'], ['tat', `Tất cả (${soVN(N)})`]].map(([k, t]) => (
            <button key={k} onClick={() => { setLoc(k); setSoHien(60); }} className={cx('shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1', loc === k ? 'border-do bg-do text-white' : 'border-vien-2 bg-white')}>{t}</button>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-vien bg-white">
        <div className="sticky top-0 z-10 grid items-center gap-0.5 border-b border-vien bg-nen-2 px-2.5 py-1.5 text-[11px] font-bold text-mo" style={luoi}>
          <span>Họ tên · năm sinh · địa chỉ ({soVN(loc1.length)})</span>{cts.map((c) => <span key={c.ma} className="text-center">{vietTat(c.ma)}</span>)}
        </div>
        {hienThi.length === 0 && <div className="px-3 py-6 text-center text-sm text-mo">Không có người phù hợp.</div>}
        {hienThi.map(([id, ten, ns, dc, sn]) => (
          <div key={id} className="grid items-center gap-0.5 border-t border-[#F0EBE7] py-1.5 pl-2.5 pr-1.5 first:border-t-0" style={luoi}>
            <div className="min-w-0"><div className="truncate text-[0.875rem] font-semibold">{ten}</div><div className="truncate text-[11px] text-mo">{ns ?? '—'} · {dc ?? ''}</div></div>
            {cts.map((c) => {
              const d = dau.get(`${id}|${c.ma}`);
              const to = d?.nguon === 'to';
              return (
                <button key={c.ma} onClick={() => bam(id, c, dc, sn)} aria-label={`${c.ten}: ${d ? 'đã' : 'chưa'}`}
                  className={cx('mx-auto flex h-11 flex-col items-center justify-center rounded-[10px] leading-none transition-colors', 'w-[calc(100%-4px)]',
                    !d && 'border-2 border-dashed border-[#D9CFC4] bg-white active:bg-[#F0FDF4]',
                    d?.nguon === 'he_thong' && 'border-2 border-[#CFE3D4] bg-[#EEF6F0] text-[#6B9B78]',
                    to && 'border-2 border-[#16A34A] bg-[#16A34A] text-white shadow-[0_2px_6px_rgba(22,163,74,.3)]')}>
                  {d && <span className="text-base font-black">✓</span>}
                  {d && <span className="mt-0.5 max-w-full truncate px-0.5 text-[8.5px]">{d.nguon === 'he_thong' ? 'hệ thống' : d.so_nha ? `số ${d.so_nha}` : `${d.ngay.slice(8, 10)}/${d.ngay.slice(5, 7)}`}</span>}
                </button>
              );
            })}
          </div>
        ))}
        {loc1.length > soHien && <button onClick={() => setSoHien(soHien + 100)} className="w-full border-t border-vien py-3 text-sm font-semibold text-do">Xem thêm ({soVN(loc1.length - soHien)} người)</button>}
      </section>

      <section className="rounded-2xl border border-vien bg-white p-3">
        <div className="mb-1 text-xs text-mo">Ghi chú, khó khăn khi chốt báo cáo (không bắt buộc)</div>
        <textarea value={ghi} onChange={(e) => setGhi(e.target.value)} rows={2} maxLength={500} className="w-full rounded-xl border border-vien-2 px-3 py-2 text-base outline-none focus:border-do" />
        <div className="mt-1 text-[11px] text-mo">Mỗi lần tích được lưu ngay. Bấm "Chốt báo cáo" trước {han.replace(':', 'h')} để ghi nhận tổ đã báo cáo đúng hạn. Ô xanh nhạt "hệ thống" là đã thực hiện theo dữ liệu, không sửa được; ô tổ tích chỉ bỏ được trong ngày.</div>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-vien bg-white px-3.5 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5">
        <div className="mx-auto max-w-[560px]">
          {tb && <div className={cx('mb-2 rounded-lg px-3 py-2 text-sm font-semibold', tb.loi ? 'bg-[#FEF2F2] text-nguy' : 'bg-[#F0FDF4] text-[#15803D]')}>{tb.chu}</div>}
          <div className="mb-2 flex justify-between gap-2 text-xs text-mo"><span>Hôm nay tích thêm</span><b className="text-right text-[#15803D]">{tomTat.map((x) => `${vietTat(x.c.ma)} +${x.hn}`).join(' · ')}</b></div>
          <button onClick={chot} disabled={dangChot} className="h-12 w-full rounded-xl bg-do text-base font-bold text-white disabled:opacity-60">{dangChot ? 'Đang chốt…' : daGuiHomNay ? `Chốt lại báo cáo ${hm} (đã chốt ${daGuiHomNay})` : `Chốt báo cáo ngày ${hm}`}</button>
        </div>
      </div>

      {hoi && <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={() => setHoi(null)}>
        <div className="w-full max-w-[420px] rounded-2xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
          {(() => { const p = ds.dan.find((x) => x[0] === hoi.id); return <div className="mb-2"><b>{p?.[1]}</b><div className="text-xs text-mo">{p?.[2]} · {p?.[3]}</div></div>; })()}
          {hoi.loai === 'so_nha' ? <>
            <div className="mb-1 text-sm">{cts.find((c) => c.ma === hoi.ct)?.ten}: ghi rõ số nhà đã định danh</div>
            <input autoFocus value={hoi.so_nha} onChange={(e) => setHoi({ ...hoi, so_nha: e.target.value })} placeholder="Vd: 25/7 Chu Mạnh Trinh" className="h-12 w-full rounded-xl border border-vien-2 px-3 text-base outline-none focus:border-do" />
            <div className="mt-3 grid grid-cols-2 gap-2"><button onClick={() => setHoi(null)} className="h-11 rounded-xl border border-vien-2 font-semibold">Huỷ</button>
              <button disabled={!hoi.so_nha.trim()} onClick={() => { void gui(hoi.id, hoi.ct, true, hoi.so_nha.trim()); setHoi(null); }} className="h-11 rounded-xl bg-[#16A34A] font-bold text-white disabled:opacity-50">Xác nhận</button></div>
          </> : <>
            <div className="text-sm">Bỏ tích <b>{cts.find((c) => c.ma === hoi.ct)?.ten}</b> của người này?</div>
            <div className="mt-3 grid grid-cols-2 gap-2"><button onClick={() => setHoi(null)} className="h-11 rounded-xl border border-vien-2 font-semibold">Giữ nguyên</button>
              <button onClick={() => { void gui(hoi.id, hoi.ct, false); setHoi(null); }} className="h-11 rounded-xl bg-nguy font-bold text-white">Bỏ tích</button></div>
          </>}
        </div>
      </div>}
    </>
  );
}
