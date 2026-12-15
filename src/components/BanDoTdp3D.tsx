// Bản đồ 16 tổ dân phố (ảnh bản đồ phân chia tổ dân phố mới của phường) dựng nghiêng 3D:
// mỗi tổ một cột đứng tại vị trí trên bản đồ, chiều cao theo tỷ lệ hoàn thành, màu theo mức so với mức giao.
import { useState } from 'react';
import { mauKetQua, ptVN, soVN, useBeRong } from './ChiTieuDA06';
import { cx } from './ui';

// Kích thước ảnh gốc và vị trí (điểm giữa vùng màu) của từng tổ trên ảnh
const W = 1078, H = 908;
const VI_TRI: Record<string, [number, number]> = {
  tdp01: [600, 345], tdp02: [546, 352], tdp03: [505, 385], tdp04: [468, 392], tdp05: [392, 410],
  tdp06: [330, 545], tdp07: [495, 460], tdp08: [500, 560], tdp09: [630, 430], tdp10: [690, 505],
  tdp11: [565, 180], tdp12: [760, 175], tdp13: [820, 305], tdp14: [890, 410], tdp15: [800, 590], tdp16: [450, 730],
};

// Nâng nhãn ở khu trung tâm (các tổ sát nhau) để nhãn không đè nhau — đơn vị px ảnh gốc
const NANG: Record<string, number> = { tdp01: 0, tdp02: 50, tdp03: 0, tdp04: 85, tdp05: 0, tdp07: 0, tdp09: 30, tdp08: 0, tdp06: 0, tdp10: 0, tdp13: 20 };
const tenNgan = (t: string) => t.replace(/^TDP /, '');

export type DiemBanDo = { ma: string; ten: string; tl: number | null; da: number | null; phai: number | null; thieu: number };

export default function BanDoTdp3D({ ds, muc, toiThieu, tieuDe }: { ds: DiemBanDo[]; muc: number; toiThieu: number | null; tieuDe?: string }) {
  const [nghieng, setNghieng] = useState(true);
  const [chon, setChon] = useState<string | null>(null);
  const [refBd, rongBd] = useBeRong<HTMLDivElement>(860);
  const tyLe = rongBd / W; // px trên màn hình / px ảnh gốc
  const goc = nghieng ? 48 : 0;
  const COT = 150; // chiều cao cột ứng với 100% (px trên ảnh gốc, co giãn theo khung)
  const x = ds.find((d) => d.ma === chon) ?? null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mo">
        {tieuDe && <span className="font-semibold text-den">{tieuDe}</span>}
        <span><i className="mr-1 inline-block h-2.5 w-1.5 rounded-sm bg-[#16A34A] align-middle" />Đạt mức giao</span>
        <span><i className="mr-1 inline-block h-2.5 w-1.5 rounded-sm bg-[#E08A12] align-middle" />Gần đạt</span>
        <span><i className="mr-1 inline-block h-2.5 w-1.5 rounded-sm bg-[#C8323A] align-middle" />Chưa đạt</span>
        <span><i className="mr-1 inline-block h-2.5 w-1.5 rounded-sm border border-dashed border-[#B98A12] align-middle" />Khung = mức giao {ptVN(muc, 0)}</span>
        <div className="ml-auto inline-flex overflow-hidden rounded-md border border-vien-2 text-[0.75rem]">
          <button onClick={() => setNghieng(true)} className={cx('px-2.5 py-1', nghieng ? 'bg-den text-white' : 'bg-white text-mo-2')}>3D</button>
          <button onClick={() => setNghieng(false)} className={cx('px-2.5 py-1', !nghieng ? 'bg-den text-white' : 'bg-white text-mo-2')}>Phẳng</button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-lg border border-vien bg-[#F3F1EC]" onClick={() => setChon(null)}>
        <div className="mx-auto w-full max-w-[860px] [perspective:1600px]" style={{ marginTop: nghieng ? '-16%' : 0, transition: 'margin .6s' }}>
          <div ref={refBd} className="relative w-full [transform-style:preserve-3d]" style={{ aspectRatio: `${W} / ${H}`, transform: `rotateX(${goc}deg)`, transformOrigin: '50% 100%', transition: 'transform .8s cubic-bezier(.2,.7,.2,1)' }}>
            <img src="/ban-do-16-tdp.jpg" alt="Bản đồ 16 tổ dân phố phường Nam Đông Hà" className="absolute inset-0 h-full w-full select-none rounded-sm object-cover" draggable={false}
              style={{ boxShadow: nghieng ? '0 30px 40px -20px rgba(0,0,0,.35)' : 'none' }} />
            {ds.map((d) => {
              const vt = VI_TRI[d.ma]; if (!vt) return null;
              const tl = d.tl ?? 0;
              const mk = mauKetQua(tl, muc, toiThieu);
              const hKhung = Math.max(18, (Math.min(100, muc) / 100) * COT * tyLe);
              return (
                <div key={d.ma} className="absolute [transform-style:preserve-3d]" style={{ left: `${(vt[0] / W) * 100}%`, top: `${(vt[1] / H) * 100}%` }}>
                  {/* chân cột */}
                  <span className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ width: 14, height: 14, background: 'rgba(0,0,0,.18)', filter: 'blur(1px)' }} />
                  {/* cột đứng: quay ngược góc nghiêng để luôn thẳng đứng với người xem */}
                  <button type="button" onClick={(e) => { e.stopPropagation(); setChon(d.ma === chon ? null : d.ma); }}
                    className="absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center [transform-style:preserve-3d]"
                    style={{ transform: `rotateX(${-goc}deg)`, transformOrigin: '50% 100%', transition: 'transform .8s cubic-bezier(.2,.7,.2,1)' }}
                    title={`${d.ten}: ${d.tl != null ? ptVN(d.tl) : 'chưa có số'}`}>
                    <span className={cx('whitespace-nowrap rounded px-1 py-px text-[10px] font-semibold leading-tight shadow-sm sm:text-[11px]', chon === d.ma ? 'bg-den text-white' : 'hidden bg-white/95 text-den sm:inline-block')}>
                      <span>{tenNgan(d.ten)} </span><span style={{ color: chon === d.ma ? '#fff' : mk.dam }}>{d.tl != null ? ptVN(d.tl) : '—'}</span>
                    </span>
                    <span className={cx('w-px bg-den/40', chon === d.ma ? 'block' : 'hidden sm:block')} style={{ height: 3 + (NANG[d.ma] ?? 0) * tyLe }} />
                    <span className="relative block w-[10px] sm:w-[14px]" style={{ height: hKhung }}>
                      <span className="absolute inset-0 rounded-[2px] border border-dashed border-[#B98A12]/80 bg-white/30" />
                      <span className="cot-mo absolute inset-x-0 bottom-0 rounded-[2px]" style={{ height: `${(Math.min(100, tl) / Math.max(1, Math.min(100, muc))) * 100}%`, background: mk.chinh, boxShadow: `0 0 0 1px ${mk.dam}55` }} />
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
        {x && (
          <div className="absolute bottom-2 left-2 right-2 rounded-md border border-vien bg-white/95 px-3 py-2 text-[0.8125rem] shadow sm:left-auto sm:w-72" onClick={(e) => e.stopPropagation()}>
            <div className="font-semibold text-den">{x.ten}</div>
            <div className="text-mo">Đã thực hiện <b className="so text-den">{x.da != null ? soVN(x.da) : '—'}</b> / phải thực hiện <b className="so text-den">{x.phai != null ? soVN(x.phai) : '—'}</b></div>
            <div className="text-mo">Tỷ lệ hoàn thành <b className="so" style={{ color: mauKetQua(x.tl ?? 0, muc, toiThieu).dam }}>{x.tl != null ? ptVN(x.tl) : '—'}</b> · mức giao {ptVN(muc, 0)}</div>
            {x.thieu > 0 && <div className="text-nguy">Thiếu báo cáo {x.thieu} ngày</div>}
          </div>
        )}
      </div>
      {/* Điện thoại: danh sách số liệu dưới bản đồ (nhãn trên bản đồ chỉ hiện khi bấm) */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[0.8125rem] sm:hidden">
        {ds.map((d) => { const mk = mauKetQua(d.tl ?? 0, muc, toiThieu); return (
          <button key={d.ma} onClick={() => setChon(d.ma === chon ? null : d.ma)} className={cx('flex items-center justify-between rounded px-1.5 py-0.5 text-left', chon === d.ma && 'bg-nen-2')}>
            <span className="truncate text-den">{d.ten}</span><b className="so ml-2" style={{ color: mk.dam }}>{d.tl != null ? ptVN(d.tl) : '—'}</b>
          </button>); })}
      </div>
      <div className="text-[11px] text-mo">Bấm vào cột để xem số liệu của tổ. Chiều cao cột theo tỷ lệ hoàn thành; khung nét đứt là mức giao.</div>
    </div>
  );
}
