// Trang nhập kết quả Đề án 06 theo đơn vị (4 khối) — /nhap/<khoa> (chung) hoặc /to/<khoa> (tổ dân phố).
// Người nhập chọn đơn vị + họ tên, tích chọn công dân. Kết quả tính cho đơn vị phụ trách công dân.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { loiDe, supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { DangTai, cx } from '../components/ui';
import { boDau, layNoNha, VIET_TAT } from '../components/DanhSachDanDA06';

type Dv = { id: number; ten: string; nhom: number; loai: string | null; to: string | null; so: number };
type Mo = { to_khoa: string | null; hom_nay: string; han: string; don_vi: Dv[]; to: { ma: string; ten: string }[]; chi_tieu: { ma: string; ten: string; hoi_so_nha: boolean }[] };
type Dan = [number, string, number | null, string | null, string | null, string, string, number?];
type DauTho = [number, string, string, string, string | null, string | null, string, number | null];
type Dau = { nguon: string; ngay: string; nguoi: string | null; so_nha: string | null; dv: number | null };
const soVN = (n: number) => n.toLocaleString('de-DE');
const TEN_NHOM: Record<number, string> = { 1: 'Khối 1 · UBMTTQ, tổ chức CT-XH, cơ quan tham mưu giúp việc Đảng ủy', 2: 'Khối 2 · Cơ quan, đơn vị thuộc UBND phường', 3: 'Khối 3 · Trường học công lập', 4: 'Khối 4 · Tổ CNSCĐ&ĐA06' };
const luu = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* bỏ qua */ } };
const doc = (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
const vt = (ma: string) => VIET_TAT[ma] ?? ma;
const tenTo = (ten: string) => ten.replace(/^Tổ dân phố /, 'TDP ');

export default function NhapDonVi() {
  const { khoa = '' } = useParams();
  const mo = useDuLieu(async () => {
    const { data, error } = await supabase.rpc('ct_tdp_nhap_mo', { p_khoa: khoa });
    if (error) throw error;
    return data as Mo;
  }, [khoa]);
  const [dvId, setDvId] = useState<number | null>(null);
  const [nguoi, setNguoi] = useState(() => doc('bcd57-to-nguoi'));
  const [vao, setVao] = useState(false);
  useEffect(() => { document.title = 'Nhập kết quả Đề án 06 – Nam Đông Hà'; }, []);
  useEffect(() => {
    if (!mo.data || dvId) return;
    const daLuu = Number(doc('bcd57-dv-' + khoa)) || null;
    const macDinh = mo.data.to_khoa ? mo.data.don_vi.find((d) => d.nhom === 4 && d.to === mo.data!.to_khoa)?.id ?? null : null;
    const chon = mo.data.don_vi.some((d) => d.id === daLuu) ? daLuu : macDinh;
    setDvId(chon);
    if (chon && doc('bcd57-to-nguoi')) setVao(true);
  }, [mo.data, dvId, khoa]);

  if (mo.loi) return (
    <div className="chu-ct flex min-h-dvh items-center justify-center bg-nen p-6">
      <div className="max-w-sm rounded-2xl border border-vien bg-white p-6 text-center"><h1 className="m-0 text-lg font-bold">Không mở được trang nhập</h1>
        <p className="mt-2 text-sm text-mo">{loiDe(mo.loi)}. Liên hệ Phòng Văn hoá – Xã hội để được gửi liên kết mới.</p></div>
    </div>
  );
  if (!mo.data) return <div className="chu-ct min-h-dvh bg-nen"><DangTai chu="Đang tải…" /></div>;
  const m = mo.data;
  const dv = m.don_vi.find((d) => d.id === dvId) ?? null;

  if (!vao || !dv) return (
    <div className="chu-ct min-h-dvh bg-nen text-den">
      <Dau1 tieuDe="Nhập kết quả Đề án 06" phu="Tích hợp BHYT, tài khoản ASXH trên VNeID · QUANGTRI-S" />
      <main className="mx-auto flex max-w-[560px] flex-col gap-3 px-3.5 pt-3.5">
        <section className="rounded-2xl border border-vien bg-white p-4">
          <div className="mb-1.5 text-sm font-semibold">1. Đơn vị của người nhập</div>
          <select value={dvId ?? ''} onChange={(e) => setDvId(Number(e.target.value) || null)} className="h-12 w-full rounded-xl border border-vien-2 bg-white px-3 text-base outline-none focus:border-do">
            <option value="">— Chọn đơn vị —</option>
            {[1, 2, 3, 4].map((n) => <optgroup key={n} label={TEN_NHOM[n]}>{m.don_vi.filter((d) => d.nhom === n).map((d) => <option key={d.id} value={d.id}>{d.ten}{d.so ? ` (${soVN(d.so)} người)` : ''}</option>)}</optgroup>)}
          </select>
          {dv && <div className="mt-1.5 text-xs text-mo">{TEN_NHOM[dv.nhom]}</div>}
          <div className="mb-1.5 mt-4 text-sm font-semibold">2. Họ tên, chức vụ người nhập</div>
          <input value={nguoi} onChange={(e) => setNguoi(e.target.value)} placeholder="Vd: Nguyễn Văn A · giáo viên" className="h-12 w-full rounded-xl border border-vien-2 px-3 text-base outline-none focus:border-do" />
          <button disabled={!dv || !nguoi.trim()} onClick={() => { luu('bcd57-dv-' + khoa, String(dv!.id)); luu('bcd57-to-nguoi', nguoi.trim()); setVao(true); }}
            className="mt-4 h-12 w-full rounded-xl bg-do text-base font-bold text-white disabled:opacity-50">Bắt đầu tích chọn</button>
          <p className="mb-0 mt-3 text-xs leading-relaxed text-mo">Mỗi công dân do một đơn vị chịu trách nhiệm. Người nhập làm cho công dân của đơn vị khác thì kết quả tính cho đơn vị phụ trách công dân đó. Công dân ngoài danh sách do người nhập thêm vào được tính cho đơn vị của người nhập.</p>
        </section>
      </main>
    </div>
  );
  return <ManNhap khoa={khoa} m={m} dv={dv} nguoi={nguoi.trim()} doi={() => setVao(false)} />;
}

function Dau1({ tieuDe, phu, children }: { tieuDe: string; phu: string; children?: React.ReactNode }) {
  return (
    <header className="bg-gradient-to-br from-[#6E1212] via-[#8B1A1A] to-[#B23A22] px-4 pb-4 pt-4 text-white">
      <div className="mx-auto max-w-[560px]">
        <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#F0C9C4]">◉ BCĐ 57 · Phường Nam Đông Hà</div>
        <h1 className="m-0 mt-1.5 text-[1.25rem] font-bold leading-snug">{tieuDe}</h1>
        <p className="m-0 text-[0.8125rem] text-[#F6DCD8]">{phu}</p>
        {children}
      </div>
    </header>
  );
}

function ManNhap({ khoa, m, dv, nguoi, doi }: { khoa: string; m: Mo; dv: Dv; nguoi: string; doi: () => void }) {
  const cts = m.chi_tieu;
  const ds = useDuLieu(async () => {
    const { data, error } = await supabase.rpc('ct_tdp_nhap_ds', { p_khoa: khoa, p_dv: dv.id });
    if (error) throw error;
    return data as { dan: Dan[]; dau: DauTho[] };
  }, [khoa, dv.id]);
  const [dau, setDau] = useState<Map<string, Dau>>(new Map());
  const napDau = (rows: DauTho[]) => setDau((cu) => { const x = new Map(cu); rows.forEach(([id, ct, nguon, ngay, ng, sn, , dvn]) => x.set(`${id}|${ct}`, { nguon, ngay, nguoi: ng, so_nha: sn, dv: dvn })); return x; });
  useEffect(() => { if (ds.data) { setDau(new Map()); napDau(ds.data.dau); } }, [ds.data]);
  const [tab, setTab] = useState<'ds' | 'tim' | 'them'>('ds');
  const [tim, setTim] = useState('');
  const [loc, setLoc] = useState('chua');
  const [soHien, setSoHien] = useState(60);
  const [kqTim, setKqTim] = useState<Dan[] | null>(null);
  const [dangTim, setDangTim] = useState(false);
  const [tb, setTb] = useState<{ chu: string; loi?: boolean } | null>(null);
  const [hoi, setHoi] = useState<{ loai: 'so_nha' | 'bo'; p: Dan; ct: string; so_nha: string } | null>(null);
  useEffect(() => { if (!tb) return; const t = setTimeout(() => setTb(null), 3500); return () => clearTimeout(t); }, [tb]);
  const henGio = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (tab !== 'tim') return;
    window.clearTimeout(henGio.current);
    if (boDau(tim).length < 2) { setKqTim(null); return; }
    henGio.current = window.setTimeout(async () => {
      setDangTim(true);
      const { data, error } = await supabase.rpc('ct_tdp_nhap_tim', { p_khoa: khoa, p_q: tim.trim(), p_to: null });
      setDangTim(false);
      if (error) { setTb({ chu: loiDe(error), loi: true }); return; }
      napDau(data.dau); setKqTim(data.dan);
    }, 400);
  }, [tim, tab, khoa]);

  const dan = ds.data?.dan ?? [];
  const N = dan.length;
  const homNay = m.hom_nay;
  const tomTat = useMemo(() => cts.map((c) => {
    let da = 0, hn = 0;
    dan.forEach(([id]) => { const d = dau.get(`${id}|${c.ma}`); if (d) { da++; if (d.nguon === 'to' && d.ngay === homNay) hn++; } });
    return { c, da, hn };
  }), [cts, dan, dau, homNay]);
  const toiNhapHomNay = useMemo(() => { let n = 0; dau.forEach((d) => { if (d.nguon === 'to' && d.ngay === homNay && d.dv === dv.id && d.nguoi === nguoi) n++; }); return n; }, [dau, homNay, dv.id, nguoi]);
  const q = boDau(tim);
  const loc1 = useMemo(() => dan.filter(([id, ten, ns, dc]) => {
    if (q && tab === 'ds') { const h = boDau(`${ten} ${ns ?? ''} ${dc ?? ''}`); if (!q.split(/\s+/).every((w) => !w || h.includes(w))) return false; }
    if (loc === 'chua') return cts.some((c) => !dau.has(`${id}|${c.ma}`));
    if (loc === 'hn') return cts.some((c) => { const d = dau.get(`${id}|${c.ma}`); return d?.nguon === 'to' && d.ngay === homNay; });
    if (loc.startsWith('ct:')) return !dau.has(`${id}|${loc.slice(3)}`);
    return true;
  }), [dan, q, tab, loc, cts, dau, homNay]);

  const gui = async (p: Dan, ct: string, bat: boolean, so_nha?: string) => {
    const k = `${p[0]}|${ct}`; const cu = dau.get(k);
    setDau((x0) => { const x = new Map(x0); if (bat) x.set(k, { nguon: 'to', ngay: homNay, nguoi, so_nha: so_nha ?? null, dv: dv.id }); else x.delete(k); return x; });
    const { error } = await supabase.rpc('ct_tdp_nhap_tich', { p_khoa: khoa, p_dv: dv.id, p_nguoi: nguoi, p_dan: p[0], p_ct: ct, p_bat: bat, p_so_nha: so_nha ?? null });
    if (error) { setDau((x0) => { const x = new Map(x0); if (cu) x.set(k, cu); else x.delete(k); return x; }); setTb({ chu: loiDe(error), loi: true }); return; }
    const chu = p[7] != null && p[7] !== dv.id ? m.don_vi.find((d) => d.id === p[7]) : null;
    if (bat && chu) setTb({ chu: `Đã lưu — kết quả tính cho ${chu.ten} (khối ${chu.nhom}).` });
  };
  const bam = (p: Dan, c: Mo['chi_tieu'][number]) => {
    const d = dau.get(`${p[0]}|${c.ma}`);
    if (!d) { if (c.hoi_so_nha) setHoi({ loai: 'so_nha', p, ct: c.ma, so_nha: p[4] ?? layNoNha(p[3]) }); else void gui(p, c.ma, true); return; }
    if (d.nguon === 'to' && d.ngay === homNay) { setHoi({ loai: 'bo', p, ct: c.ma, so_nha: '' }); return; }
    setTb({ chu: d.nguon === 'he_thong' ? 'Đã thực hiện theo dữ liệu hệ thống — không sửa được.' : `Đã tích ngày ${d.ngay.slice(8, 10)}/${d.ngay.slice(5, 7)}${d.nguoi ? ` (${d.nguoi})` : ''} — cần sửa, liên hệ Phòng VH-XH.` });
  };

  const rongO = cts.length <= 3 ? 56 : 48;
  const luoi = { gridTemplateColumns: `minmax(0,1fr) repeat(${cts.length}, ${rongO}px)` };
  const tenToMa = (ma: string) => tenTo(m.to.find((t) => t.ma === ma)?.ten ?? ma);
  const Dong = ({ p, chuDv }: { p: Dan; chuDv?: boolean }) => {
    const chu = chuDv && p[7] != null ? m.don_vi.find((d) => d.id === p[7]) : null;
    return (
      <div className="grid items-center gap-0.5 border-t border-[#F0EBE7] py-1.5 pl-2.5 pr-1.5 first:border-t-0" style={luoi}>
        <div className="min-w-0"><div className="truncate text-[0.875rem] font-semibold">{p[1]}{p[6] === 'bo_sung' && <span className="ml-1 rounded bg-[#EFF6FF] px-1 text-[10px] font-semibold text-[#1D4ED8]">bổ sung</span>}</div>
          <div className="truncate text-[11px] text-mo">{p[2] ?? '—'} · {tenToMa(p[5])} · {p[3] ?? ''}</div>
          {chu && <div className={cx('truncate text-[10.5px] font-semibold', chu.id === dv.id ? 'text-[#15803D]' : 'text-[#B45309]')}>{chu.id === dv.id ? 'Thuộc đơn vị mình' : `Thuộc ${chu.ten} · khối ${chu.nhom}`}</div>}</div>
        {cts.map((c) => {
          const d = dau.get(`${p[0]}|${c.ma}`);
          return (
            <button key={c.ma} onClick={() => bam(p, c)} aria-label={`${c.ten}: ${d ? 'đã' : 'chưa'}`}
              className={cx('mx-auto flex h-11 w-[calc(100%-4px)] flex-col items-center justify-center rounded-[10px] leading-none',
                !d && 'border-2 border-dashed border-[#D9CFC4] bg-white active:bg-[#F0FDF4]',
                d?.nguon === 'he_thong' && 'border-2 border-[#CFE3D4] bg-[#EEF6F0] text-[#6B9B78]',
                d?.nguon === 'to' && 'border-2 border-[#16A34A] bg-[#16A34A] text-white shadow-[0_2px_6px_rgba(22,163,74,.3)]')}>
              {d && <span className="text-base font-black">✓</span>}
              {d && <span className="mt-0.5 max-w-full truncate px-0.5 text-[8.5px]">{d.nguon === 'he_thong' ? 'hệ thống' : d.so_nha ? `số ${d.so_nha}` : `${d.ngay.slice(8, 10)}/${d.ngay.slice(5, 7)}`}</span>}
            </button>
          );
        })}
      </div>
    );
  };
  const Dau2 = () => <div className="sticky top-0 z-10 grid items-center gap-0.5 border-b border-vien bg-nen-2 px-2.5 py-1.5 text-[11px] font-bold text-mo" style={luoi}>
    <span>Họ tên · năm sinh · tổ · địa chỉ</span>{cts.map((c) => <span key={c.ma} className="text-center">{vt(c.ma)}</span>)}</div>;

  return (
    <div className="chu-ct min-h-dvh bg-nen pb-28 text-den">
      <Dau1 tieuDe={dv.ten} phu={`${TEN_NHOM[dv.nhom]} · ${soVN(N)} công dân phụ trách`}>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[0.8125rem]">
          <span className="rounded-lg border border-white/30 bg-white/15 px-2.5 py-1">Người nhập: <b>{nguoi}</b></span>
          <button onClick={doi} className="rounded-lg border border-white/40 px-2.5 py-1 font-semibold">Đổi</button>
        </div>
      </Dau1>
      <main className="mx-auto flex max-w-[560px] flex-col gap-3 px-3 pt-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {tomTat.map(({ c, da, hn }) => (
            <div key={c.ma} className="min-w-[120px] flex-1 rounded-xl border border-vien bg-white px-3 py-2">
              <div className="truncate text-[11px] text-mo">{c.ten}</div>
              <b className="so text-[1.125rem]">{soVN(da)}</b><span className="text-[11px] text-mo">/{soVN(N)}{N ? ` · ${(da / N * 100).toFixed(1).replace('.', ',')}%` : ''}</span>
              <div className="text-[11px]">{hn > 0 ? <b className="text-[#15803D]">+{hn} hôm nay</b> : <span className="text-mo">chưa có hôm nay</span>}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#EFE9E2] p-1 text-[0.8125rem] font-semibold">
          {([['ds', `Danh sách (${soVN(N)})`], ['tim', 'Tìm công dân'], ['them', '＋ Ngoài DS']] as const).map(([k, t]) =>
            <button key={k} onClick={() => setTab(k)} className={cx('rounded-lg py-2', tab === k ? 'bg-white text-do shadow-sm' : 'text-mo')}>{t}</button>)}
        </div>

        {tab === 'ds' && <>
          <section className="rounded-2xl border border-vien bg-white p-3">
            <input value={tim} onChange={(e) => { setTim(e.target.value); setSoHien(60); }} placeholder="🔍 Lọc tên, năm sinh, số nhà trong danh sách…" className="h-11 w-full rounded-xl border border-vien-2 px-3 text-base outline-none focus:border-do" />
            <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5 text-xs">
              {[['chua', 'Chưa xong'], ...cts.map((c) => [`ct:${c.ma}`, `Chưa ${vt(c.ma)}`]), ['hn', 'Đã tích hôm nay'], ['tat', 'Tất cả']].map(([k, t]) =>
                <button key={k} onClick={() => { setLoc(k); setSoHien(60); }} className={cx('shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1', loc === k ? 'border-do bg-do text-white' : 'border-vien-2 bg-white')}>{t}</button>)}
            </div>
          </section>
          <section className="overflow-hidden rounded-2xl border border-vien bg-white">
            <Dau2 />
            {ds.loi && <div className="px-3 py-4 text-sm text-nguy">{loiDe(ds.loi)}</div>}
            {!ds.data && !ds.loi && <DangTai />}
            {ds.data && loc1.length === 0 && <div className="px-3 py-6 text-center text-sm text-mo">{N ? 'Không có công dân phù hợp.' : 'Đơn vị chưa được giao danh sách. Dùng "Tìm công dân" hoặc "Ngoài DS".'}</div>}
            {loc1.slice(0, soHien).map((p) => <Dong key={p[0]} p={p} />)}
            {loc1.length > soHien && <button onClick={() => setSoHien(soHien + 100)} className="w-full border-t border-vien py-3 text-sm font-semibold text-do">Xem thêm ({soVN(loc1.length - soHien)} người)</button>}
          </section>
        </>}

        {tab === 'tim' && <>
          <section className="rounded-2xl border border-vien bg-white p-3">
            <input autoFocus value={tim} onChange={(e) => setTim(e.target.value)} placeholder="🔍 Gõ tên, năm sinh hoặc địa chỉ (toàn phường)" className="h-11 w-full rounded-xl border border-vien-2 px-3 text-base outline-none focus:border-do" />
            <div className="mt-1.5 text-[11px] text-mo">Làm cho công dân thuộc đơn vị khác: kết quả tính cho đơn vị phụ trách công dân đó. Hiển thị tối đa 40 kết quả.</div>
          </section>
          <section className="overflow-hidden rounded-2xl border border-vien bg-white">
            <Dau2 />
            {dangTim && <DangTai />}
            {!dangTim && kqTim && kqTim.length === 0 && <div className="px-3 py-6 text-center text-sm text-mo">Không tìm thấy. Nếu công dân chưa có trong danh sách, dùng "＋ Ngoài DS".</div>}
            {!dangTim && !kqTim && <div className="px-3 py-6 text-center text-sm text-mo">Nhập ít nhất 2 ký tự để tìm.</div>}
            {!dangTim && kqTim?.map((p) => <Dong key={p[0]} p={p} chuDv />)}
          </section>
        </>}

        {tab === 'them' && <ThemNgoai khoa={khoa} m={m} dv={dv} nguoi={nguoi} xong={async (ten) => { setTb({ chu: `Đã thêm ${ten} — tính hoàn thành cho ${dv.ten}.` }); setTab('ds'); setLoc('hn'); await ds.taiLai(); }} />}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-vien bg-white px-3.5 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5">
        <div className="mx-auto max-w-[560px]">
          {tb && <div className={cx('mb-2 rounded-lg px-3 py-2 text-sm font-semibold', tb.loi ? 'bg-[#FEF2F2] text-nguy' : 'bg-[#F0FDF4] text-[#15803D]')}>{tb.chu}</div>}
          <div className="flex justify-between gap-2 text-xs text-mo"><span>Hôm nay bạn đã tích <b className="text-[#15803D]">{soVN(toiNhapHomNay)}</b> lượt · tự lưu</span>
            <b className="text-right text-[#15803D]">{tomTat.map((x) => `${vt(x.c.ma)} +${x.hn}`).join(' · ')}</b></div>
        </div>
      </div>

      {hoi && <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={() => setHoi(null)}>
        <div className="w-full max-w-[420px] rounded-2xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
          <div className="mb-2"><b>{hoi.p[1]}</b><div className="text-xs text-mo">{hoi.p[2]} · {hoi.p[3]}</div></div>
          {hoi.loai === 'so_nha' ? <>
            <div className="mb-1 text-sm">{cts.find((c) => c.ma === hoi.ct)?.ten}: ghi rõ số nhà</div>
            <input autoFocus value={hoi.so_nha} onChange={(e) => setHoi({ ...hoi, so_nha: e.target.value })} placeholder="Vd: 25/7 Chu Mạnh Trinh" className="h-12 w-full rounded-xl border border-vien-2 px-3 text-base outline-none focus:border-do" />
            <div className="mt-3 grid grid-cols-2 gap-2"><button onClick={() => setHoi(null)} className="h-11 rounded-xl border border-vien-2 font-semibold">Huỷ</button>
              <button disabled={!hoi.so_nha.trim()} onClick={() => { void gui(hoi.p, hoi.ct, true, hoi.so_nha.trim()); setHoi(null); }} className="h-11 rounded-xl bg-[#16A34A] font-bold text-white disabled:opacity-50">Xác nhận</button></div>
          </> : <>
            <div className="text-sm">Bỏ tích <b>{cts.find((c) => c.ma === hoi.ct)?.ten}</b> của công dân này?</div>
            <div className="mt-3 grid grid-cols-2 gap-2"><button onClick={() => setHoi(null)} className="h-11 rounded-xl border border-vien-2 font-semibold">Giữ nguyên</button>
              <button onClick={() => { void gui(hoi.p, hoi.ct, false); setHoi(null); }} className="h-11 rounded-xl bg-nguy font-bold text-white">Bỏ tích</button></div>
          </>}
        </div>
      </div>}
    </div>
  );
}

function ThemNgoai({ khoa, m, dv, nguoi, xong }: { khoa: string; m: Mo; dv: Dv; nguoi: string; xong: (ten: string) => Promise<void> }) {
  const [ten, setTen] = useState('');
  const [ns, setNs] = useState('');
  const [to, setTo] = useState(dv.to ?? '');
  const [dc, setDc] = useState('');
  const [sn, setSn] = useState('');
  const [chon, setChon] = useState<string[]>([]);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const canSoNha = m.chi_tieu.some((c) => c.hoi_so_nha && chon.includes(c.ma));
  const luuNguoi = async () => {
    setLoi(null);
    if (!ten.trim() || !/^\d{4}$/.test(ns) || !to || !chon.length) { setLoi('Nhập họ tên, năm sinh (4 số), tổ dân phố và chọn nội dung đã thực hiện.'); return; }
    if (canSoNha && !sn.trim()) { setLoi('Ghi rõ số nhà.'); return; }
    setDang(true);
    const { error } = await supabase.rpc('ct_tdp_nhap_them', { p_khoa: khoa, p_dv: dv.id, p_nguoi: nguoi, p_to: to, p_ho_ten: ten.trim(), p_nam_sinh: Number(ns), p_dia_chi: dc, p_cts: chon, p_so_nha: sn || null });
    setDang(false);
    if (error) { setLoi(loiDe(error)); return; }
    const t = ten.trim(); setTen(''); setNs(''); setDc(''); setSn(''); setChon([]);
    await xong(t);
  };
  const o = 'h-12 w-full rounded-xl border border-vien-2 bg-white px-3 text-base outline-none focus:border-do';
  return (
    <section className="flex flex-col gap-2.5 rounded-2xl border border-vien bg-white p-3.5">
      <div className="text-sm font-semibold">Thêm công dân ngoài danh sách</div>
      <div className="-mt-1.5 text-xs text-mo">Công dân không có trong danh sách giao nhưng đã được hỗ trợ hoàn thành. Tính 1 người hoàn thành cho <b>{dv.ten}</b> (khối {dv.nhom}) ở mỗi nội dung được chọn.</div>
      <input value={ten} onChange={(e) => setTen(e.target.value)} placeholder="Họ và tên công dân" className={o} />
      <div className="grid grid-cols-[110px_1fr] gap-2">
        <input inputMode="numeric" maxLength={4} value={ns} onChange={(e) => setNs(e.target.value.replace(/\D/g, ''))} placeholder="Năm sinh" className={o} />
        <select value={to} onChange={(e) => setTo(e.target.value)} className={o}><option value="">— Tổ dân phố —</option>{m.to.map((t) => <option key={t.ma} value={t.ma}>{t.ten}</option>)}</select>
      </div>
      <input value={dc} onChange={(e) => setDc(e.target.value)} placeholder="Địa chỉ (số nhà, đường)" className={o} />
      <div className="text-xs text-mo">Nội dung đã thực hiện</div>
      <div className="grid grid-cols-2 gap-2">
        {m.chi_tieu.map((c) => { const on = chon.includes(c.ma); return (
          <button key={c.ma} onClick={() => setChon(on ? chon.filter((x) => x !== c.ma) : [...chon, c.ma])}
            className={cx('flex min-h-11 items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-[0.8125rem] font-semibold', on ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D]' : 'border-dashed border-[#D9CFC4]')}>
            <span className={cx('flex h-5 w-5 shrink-0 items-center justify-center rounded text-xs', on ? 'bg-[#16A34A] text-white' : 'border border-[#D9CFC4]')}>{on ? '✓' : ''}</span>{c.ten}</button>); })}
      </div>
      {canSoNha && <input value={sn} onChange={(e) => setSn(e.target.value)} placeholder="Số nhà đã định danh" className={o} />}
      {loi && <div className="text-sm font-semibold text-nguy">{loi}</div>}
      <button onClick={luuNguoi} disabled={dang} className="h-12 rounded-xl bg-do text-base font-bold text-white disabled:opacity-60">{dang ? 'Đang lưu…' : 'Lưu công dân'}</button>
    </section>
  );
}
