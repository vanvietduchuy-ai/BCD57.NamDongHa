// Trang nhập số liệu Đề án 06 của một tổ dân phố — mở bằng liên kết riêng /to/<khoa>, không cần đăng nhập, dùng trên điện thoại.
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { loiDe, supabase } from '../lib/supabase';
import { useDuLieu } from '../lib/useDuLieu';
import { ngay as nd } from '../lib/dinhDang';
import { DangTai, cx } from '../components/ui';
import { DanhSachTo } from '../components/DanhSachDanDA06';

type Goi = {
  to: { ma: string; ten: string; so_ho: number }; hom_nay: string; han: string;
  chi_tieu: { ma: string; ten: string }[];
  so_lieu: { chi_tieu: string; ngay: string; so_luong: number }[];
  ghi_chu: { ngay: string; ghi_chu: string }[];
  da_gui: { ngay: string; nguoi: string | null; luc: string }[];
};
const NHAN: Record<string, [string, string, string, string]> = {
  ASXH: ['ASXH', 'Tích hợp tài khoản ASXH', '#E9F1FB', '#2E6FC4'],
  BHYT: ['BHYT', 'Tích hợp thẻ BHYT vào VNeID', '#E6F5EC', '#1E9E5A'],
  QTS: ['QTS', 'Cài đặt QUANGTRI-S', '#FFF6DD', '#B98A12'],
  DDSN: ['SN', 'Định danh số nhà', '#F3EFEC', '#6B6360'],
};
const soVN = (n: number) => n.toLocaleString('de-DE');
const cong = (d: string, k: number) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + k); return x.toLocaleDateString('sv-SE'); };
const gioVN = (iso: string) => new Date(iso).toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).slice(0, 16);

export default function NhapToDanPho() {
  const { khoa = '' } = useParams();
  const dl = useDuLieu(async () => {
    const [a, b] = await Promise.all([supabase.rpc('ct_tdp_to_xem', { p_khoa: khoa }), supabase.rpc('ct_tdp_to_ds', { p_khoa: khoa })]);
    if (a.error) throw a.error;
    return { ...(a.data as Goi), ds: b.error ? null : (b.data as Parameters<typeof DanhSachTo>[0]['ds']) };
  }, [khoa]);
  const [ngay, setNgay] = useState('');
  const [nguoi, setNguoi] = useState(() => { try { return localStorage.getItem('bcd57-to-nguoi') ?? ''; } catch { return ''; } });
  const [o, setO] = useState<Record<string, string>>({});
  const [ghi, setGhi] = useState('');
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [xong, setXong] = useState(false);

  useEffect(() => { document.title = 'Nhập số liệu Đề án 06 – Tổ dân phố'; }, []);
  useEffect(() => { if (dl.data && !ngay) setNgay(dl.data.hom_nay); }, [dl.data, ngay]);
  // Nạp số đã gửi của ngày đang chọn
  useEffect(() => {
    if (!dl.data || !ngay) return;
    const m: Record<string, string> = {};
    dl.data.chi_tieu.forEach((c) => { const v = dl.data!.so_lieu.find((s) => s.chi_tieu === c.ma && s.ngay === ngay); m[c.ma] = v ? String(v.so_luong) : ''; });
    setO(m); setGhi(dl.data.ghi_chu.find((g) => g.ngay === ngay)?.ghi_chu ?? ''); setLoi(null); setXong(false);
  }, [dl.data, ngay]);

  const truoc = useMemo(() => {
    const m = new Map<string, { ngay: string; so: number }>();
    dl.data?.so_lieu.filter((s) => s.ngay < ngay).sort((a, b) => a.ngay.localeCompare(b.ngay)).forEach((s) => m.set(s.chi_tieu, { ngay: s.ngay, so: s.so_luong }));
    return m;
  }, [dl.data, ngay]);

  if (dl.loi) return (
    <div className="chu-ct flex min-h-dvh items-center justify-center bg-nen p-6">
      <div className="max-w-sm rounded-2xl border border-vien bg-white p-6 text-center">
        <h1 className="m-0 text-lg font-bold">Không mở được trang nhập</h1>
        <p className="mt-2 text-sm text-mo">{loiDe(dl.loi)}. Liên hệ Phòng Văn hoá – Xã hội hoặc Công an phường để được gửi liên kết mới.</p>
      </div>
    </div>
  );
  if (!dl.data || !ngay) return <div className="chu-ct min-h-dvh bg-nen"><DangTai chu="Đang tải…" /></div>;
  const d = dl.data;
  const daGuiNgay = d.da_gui.filter((g) => g.ngay === ngay);
  const homNayGui = d.da_gui.some((g) => g.ngay === d.hom_nay);
  const gioNay = gioVN(new Date().toISOString());
  const quaHan = gioNay > `${d.hom_nay} ${d.han}`;

  const gui = async () => {
    setLoi(null);
    if (!nguoi.trim()) { setLoi('Nhập họ tên người báo cáo.'); return; }
    if (!Object.values(o).some((v) => v !== '') && !ghi.trim()) { setLoi('Chưa nhập số liệu nào.'); return; }
    setDang(true);
    try {
      const { error } = await supabase.rpc('ct_tdp_to_gui_so', { p_khoa: khoa, p_ngay: ngay, p_nguoi: nguoi.trim(), p_dong: d.chi_tieu.map((c) => ({ chi_tieu: c.ma, so_luong: o[c.ma] ?? '' })), p_ghi_chu: ghi });
      if (error) throw error;
      try { localStorage.setItem('bcd57-to-nguoi', nguoi.trim()); } catch { /* bỏ qua */ }
      await dl.taiLai(); setXong(true); window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { setLoi(loiDe(e)); } finally { setDang(false); }
  };

  return (
    <div className="chu-ct min-h-dvh bg-nen pb-40 text-den">
      <header className="bg-gradient-to-br from-[#6E1212] via-[#8B1A1A] to-[#B23A22] px-4 pb-5 pt-4 text-white">
        <div className="mx-auto max-w-[560px]">
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#F0C9C4]">◉ BCĐ 57 · Phường Nam Đông Hà</div>
          <h1 className="m-0 mt-1.5 text-[1.375rem] font-bold">{d.to.ten}</h1>
          <p className="m-0 text-[0.8125rem] text-[#F6DCD8]">{d.ds && d.ds.dan.length ? `Tích chọn người đã thực hiện · ${soVN(d.ds.dan.length)} người trong danh sách` : `Báo cáo kết quả Đề án 06 hằng ngày · ${soVN(d.to.so_ho)} hộ`}</p>
          <div className="mt-2.5 inline-block rounded-lg border border-white/30 bg-white/15 px-2.5 py-1 text-[0.8125rem]">
            Hạn gửi hôm nay: <b>{d.han.replace(':', 'h')}</b> · {homNayGui ? <b className="text-[#BBF7D0]">Đã gửi</b> : quaHan ? <b className="text-[#FECACA]">Quá hạn, chưa gửi</b> : 'Chưa gửi'}
          </div>
        </div>
      </header>

      {d.ds && d.ds.dan.length > 0 ? (
        <main className="mx-auto flex max-w-[560px] flex-col gap-3 px-3 pt-3">
          <DanhSachTo khoa={khoa} ds={d.ds} homNay={d.hom_nay} han={d.han} daGuiHomNay={d.da_gui.find((g) => g.ngay === d.hom_nay) ? gioVN(d.da_gui.find((g) => g.ngay === d.hom_nay)!.luc).slice(11) : null} taiLai={dl.taiLai} />
        </main>
      ) : <>
      <main className="mx-auto flex max-w-[560px] flex-col gap-3 px-3.5 pt-3.5">
        {xong && <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-4 py-3 text-[0.9375rem] font-semibold text-[#15803D]">✓ Đã gửi số liệu ngày {nd(ngay)}. Cảm ơn đồng chí!</div>}
        <section className="rounded-2xl border border-vien bg-white p-3.5">
          <div className="mb-1.5 text-xs text-mo">Ngày báo cáo</div>
          <div className="grid grid-cols-3 gap-2">
            {[-2, -1, 0].map((k) => { const x = cong(d.hom_nay, k); return (
              <button key={k} onClick={() => setNgay(x)} className={cx('rounded-xl border py-2.5 text-sm font-semibold', x === ngay ? 'border-do bg-[#F7EDEC] text-do' : 'border-vien-2 bg-white')}>{k === 0 ? `Hôm nay ${nd(x).slice(0, 5)}` : nd(x).slice(0, 5)}</button>
            ); })}
          </div>
          <div className="mb-1.5 mt-3 text-xs text-mo">Người báo cáo</div>
          <input value={nguoi} onChange={(e) => setNguoi(e.target.value)} placeholder="Họ tên, chức danh (vd: Nguyễn Văn A · Tổ trưởng)" className="h-12 w-full rounded-xl border border-vien-2 px-3 text-base outline-none focus:border-do" />
          {daGuiNgay.length > 0 && <div className="mt-2 text-xs text-mo">Ngày này đã gửi lúc {gioVN(daGuiNgay[0].luc).slice(11)} ({daGuiNgay[0].nguoi ?? '—'}); gửi lại sẽ cập nhật số mới.</div>}
        </section>

        {d.chi_tieu.map((c) => {
          const [vt, ten, nen, chu] = NHAN[c.ma] ?? [c.ma.slice(0, 4), c.ten, '#F3EFEC', '#6B6360'];
          const tr = truoc.get(c.ma);
          const v = o[c.ma] ?? '';
          const tang = v !== '' && tr ? Number(v) - tr.so : null;
          return (
            <section key={c.ma} className="rounded-2xl border border-vien bg-white p-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[13px] font-extrabold" style={{ background: nen, color: chu }}>{vt}</span>
                <div className="min-w-0"><div className="font-semibold leading-snug">{ten}</div>
                  <div className="text-xs text-mo">{tr ? `${nd(tr.ngay) === nd(cong(ngay, -1)) ? 'Hôm trước' : nd(tr.ngay).slice(0, 5)}: ${soVN(tr.so)} người (cộng dồn)` : 'Chưa có số liệu trước đó'}</div></div>
              </div>
              <input inputMode="numeric" value={v} placeholder="Để trống nếu chưa thực hiện" onChange={(e) => setO({ ...o, [c.ma]: e.target.value.replace(/[^\d]/g, '') })}
                className={cx('mt-2.5 h-[52px] w-full rounded-xl border px-3 text-right text-[1.375rem] font-bold outline-none placeholder:text-base placeholder:font-normal placeholder:text-[#B9AFA9]',
                  tang != null && tang < 0 ? 'border-[#DC2626] bg-[#FEF2F2]' : v === '' ? 'border-dashed border-[#E9CF7A] bg-white' : 'border-[#E9CF7A] bg-[#FFFBEA]')} />
              <div className="mt-1.5 flex justify-between text-[0.8125rem]">
                <span className="text-mo">Số cộng dồn đến ngày {nd(ngay).slice(0, 5)}</span>
                {tang != null && <b className={tang < 0 ? 'text-nguy' : 'text-[#15803D]'}>{tang < 0 ? `${tang} · thấp hơn hôm trước, kiểm tra lại` : `+${soVN(tang)} trong ngày`}</b>}
              </div>
            </section>
          );
        })}

        <section className="rounded-2xl border border-vien bg-white p-3.5">
          <div className="mb-1.5 text-xs text-mo">Ghi chú, khó khăn (không bắt buộc)</div>
          <textarea value={ghi} onChange={(e) => setGhi(e.target.value)} rows={3} maxLength={500} placeholder="Vd: đã vận động 20 người, 3 trường hợp đi làm xa…" className="w-full rounded-xl border border-vien-2 px-3 py-2.5 text-base outline-none focus:border-do" />
        </section>

        {d.da_gui.length > 0 && <section className="rounded-2xl border border-vien bg-white p-3.5">
          <div className="mb-1 font-semibold">Các lần đã gửi</div>
          {d.da_gui.slice(0, 8).map((g, i) => {
            const tre = gioVN(g.luc) > `${g.ngay} ${d.han}`;
            return <div key={i} className="grid grid-cols-[1fr_auto] gap-2 border-t border-[#F0EBE7] py-2 text-[0.8125rem]">
              <span>Ngày {nd(g.ngay).slice(0, 5)} · gửi {gioVN(g.luc).slice(8, 10)}/{gioVN(g.luc).slice(5, 7)} {gioVN(g.luc).slice(11)} · {g.nguoi ?? '—'}</span>
              <b className={tre ? 'text-[#B45309]' : 'text-[#15803D]'}>{tre ? 'Trễ hạn' : 'Đúng hạn'}</b></div>;
          })}
        </section>}
        <div className="px-1 text-center text-[11px] text-mo">Liên kết này dành riêng cho {d.to.ten}, không chia sẻ ra ngoài.</div>
      </main>

      <div className="fixed inset-x-0 bottom-0 border-t border-vien bg-white px-3.5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto max-w-[560px]">
          {loi && <div className="mb-2 text-sm font-semibold text-nguy">{loi}</div>}
          <button onClick={gui} disabled={dang} className="h-[50px] w-full rounded-xl bg-do text-base font-bold text-white disabled:opacity-60">{dang ? 'Đang gửi…' : `Gửi số liệu ngày ${nd(ngay).slice(0, 5)}`}</button>
        </div>
      </div>
      </>}
    </div>
  );
}
