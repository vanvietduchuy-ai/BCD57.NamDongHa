// Bản đồ 3D kết quả chỉ tiêu Đề án 06 theo 16 tổ dân phố, nền ảnh vệ tinh.
// Ranh giới tổ số hoá từ bản đồ 16 tổ dân phố của phường, căn theo địa giới phường trên bản đồ số.
import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource, type Map as BanDo } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import ranhGioi from '../data/tdp-nam-dong-ha.json';
import { ngay as nd } from '../lib/dinhDang';
import { ptVN, soVN, tachGhiChu, tenNganCt, tenNganTo } from './ChiTieuDA06';
import { cx } from './ui';
import type { DuLieuTH } from './TongHopDA06';

type Vung = { type: 'Feature'; properties: { ma: string; ten: string; tam: [number, number] }; geometry: { type: 'Polygon'; coordinates: number[][][] } };
const VUNG = (ranhGioi as unknown as { features: Vung[] }).features;

// Màu liên tục theo tỷ lệ hoàn thành: càng thấp càng đỏ đậm, nhạt dần rồi xanh dần khi tiến tới 100%
const DIEM_MAU: [number, [number, number, number]][] = [[0, [127, 29, 29]], [15, [200, 40, 40]], [35, [236, 112, 99]], [55, [246, 196, 170]], [70, [190, 226, 170]], [85, [92, 186, 110]], [100, [21, 128, 61]]];
const mauTheo = (tl: number | null, _muc?: number) => {
  if (tl == null) return '#9CA3AF';
  const v = Math.max(0, Math.min(100, tl));
  const i = Math.max(0, DIEM_MAU.findIndex(([p]) => p >= v) - 1);
  const [p0, c0] = DIEM_MAU[i], [p1, c1] = DIEM_MAU[Math.min(i + 1, DIEM_MAU.length - 1)];
  const k = p1 === p0 ? 0 : (v - p0) / (p1 - p0);
  return `rgb(${c0.map((c, j) => Math.round(c + (c1[j] - c) * k)).join(',')})`;
};
const DAI_MAU = `linear-gradient(90deg, ${DIEM_MAU.map(([p, c]) => `rgb(${c.join(',')}) ${p}%`).join(', ')})`;
const pt1 = (n: number) => n.toFixed(1).replace('.', ',') + '%';

// gon: dùng trong thẻ một chỉ tiêu — bỏ nút chọn chỉ tiêu và bảng xếp hạng (thẻ đã có bảng tổ)
export default function BanDo3D({ du, gon = false }: { du: DuLieuTH; gon?: boolean }) {
  const { dsCt, dsTo, tinh, vanDong, ghiChu, giao = [] } = du;
  const coSo = dsCt.filter((c) => vanDong.some((v) => v.chi_tieu === c.ma) || tinh.some((t) => t.chi_tieu === c.ma));
  const [maCt, setMaCt] = useState(coSo[0]?.ma ?? dsCt[0]?.ma ?? '');
  const [chon, setChon] = useState<string | null>(null);
  const [ba, setBa] = useState(true);
  const ct = dsCt.find((c) => c.ma === maCt) ?? null;
  const muc = (ct?.nguong ?? 1) * 100;

  // Tính số liệu từng tổ cho chỉ tiêu đang chọn
  const kq = useMemo(() => {
    const vd = vanDong.filter((v) => v.chi_tieu === maCt);
    const ngays = [...new Set(vd.map((v) => v.ngay))].sort();
    const dN = ngays[ngays.length - 1] ?? null, dT = ngays[ngays.length - 2] ?? null;
    const ht = tinh.filter((t) => t.chi_tieu === maCt && t.mau_so).sort((a, b) => a.ngay.localeCompare(b.ngay));
    const M = ht[ht.length - 1]?.mau_so ?? 0;
    const gTo = new Map(giao.filter((g) => g.chi_tieu === maCt).map((g) => [g.to_dan_pho, g.so_phai]));
    const coGiao = gTo.size > 0;
    const tongHo = dsTo.reduce((a, t) => a + (t.so_ho ?? 0), 0);
    const ghi = new Map(ghiChu.filter((g) => g.ngay === dN).map((g) => [g.to_dan_pho, g.ghi_chu]));
    const theoTo = new Map(dsTo.map((t) => {
      const da = vd.find((v) => v.ngay === dN && v.to_dan_pho === t.ma)?.so_luong ?? null;
      const truoc = dT ? vd.find((v) => v.ngay === dT && v.to_dan_pho === t.ma)?.so_luong ?? null : null;
      const phai = gTo.get(t.ma) ?? (!coGiao && M && tongHo && t.so_ho ? Math.round((M * t.so_ho) / tongHo) : null);
      return [t.ma, { to: t, da, phai, tl: da != null && phai ? (da / phai) * 100 : null, tang: da != null && truoc != null ? da - truoc : null, ...tachGhiChu(ghi.get(t.ma)) }];
    }));
    return { dN, coGiao, theoTo };
  }, [maCt, vanDong, tinh, giao, ghiChu, dsTo]);

  const geo = useMemo(() => ({
    type: 'FeatureCollection' as const,
    features: VUNG.map((f) => {
      const x = kq.theoTo.get(f.properties.ma);
      const tl = x?.tl ?? null;
      return { ...f, properties: { ...f.properties, tl: tl ?? -1, mau: mauTheo(tl, muc), cao: 60 + (tl ?? 0) * 40 } };
    }),
  }), [kq, muc]);

  // Khởi tạo bản đồ
  const khung = useRef<HTMLDivElement>(null);
  const bd = useRef<BanDo | null>(null);
  const nhanRef = useRef<maplibregl.Marker[]>([]);
  const [san, setSan] = useState(false);
  const bao = useMemo(() => {
    const b = new maplibregl.LngLatBounds();
    VUNG.forEach((f) => f.geometry.coordinates[0].forEach(([x, y]) => b.extend([x, y])));
    return b;
  }, []);
  useEffect(() => {
    if (!khung.current) return;
    const m = new maplibregl.Map({
      container: khung.current,
      style: {
        version: 8,
        sources: { vt: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Ảnh vệ tinh © Esri, Maxar, Earthstar Geographics' } },
        layers: [{ id: 'vt', type: 'raster', source: 'vt', paint: { 'raster-saturation': -0.25, 'raster-brightness-max': 0.9 } }],
      },
      bounds: bao, fitBoundsOptions: { padding: 40 }, pitch: 52, bearing: -8, maxPitch: 70, attributionControl: { compact: true },
    });
    m.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    m.on('load', () => {
      // làm tối phần ngoài phường
      const ngoai = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[100, 10], [115, 10], [115, 24], [100, 24], [100, 10]], ...VUNG.map((f) => [...f.geometry.coordinates[0]].reverse())] } };
      m.addSource('ngoai', { type: 'geojson', data: ngoai as never });
      m.addLayer({ id: 'ngoai', type: 'fill', source: 'ngoai', paint: { 'fill-color': '#000', 'fill-opacity': 0.4 } });
      m.addSource('tdp', { type: 'geojson', data: geo as never });
      m.addLayer({ id: 'tdp-3d', type: 'fill-extrusion', source: 'tdp', paint: { 'fill-extrusion-color': ['get', 'mau'], 'fill-extrusion-height': ['get', 'cao'], 'fill-extrusion-opacity': 0.78, 'fill-extrusion-vertical-gradient': true } });
      m.addLayer({ id: 'tdp-vien', type: 'line', source: 'tdp', paint: { 'line-color': '#ffffff', 'line-width': 1.2, 'line-opacity': 0.85 } });
      m.addLayer({ id: 'tdp-chon', type: 'line', source: 'tdp', filter: ['==', ['get', 'ma'], ''], paint: { 'line-color': '#FFD56A', 'line-width': 3.5 } });
      m.on('click', 'tdp-3d', (e) => { const ma = e.features?.[0]?.properties?.ma as string | undefined; if (ma) setChon(ma); });
      m.on('mouseenter', 'tdp-3d', () => { m.getCanvas().style.cursor = 'pointer'; });
      m.on('mouseleave', 'tdp-3d', () => { m.getCanvas().style.cursor = ''; });
      setSan(true);
    });
    bd.current = m;
    return () => { nhanRef.current.forEach((x) => x.remove()); m.remove(); bd.current = null; };
  }, [bao]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cập nhật dữ liệu, nhãn, tổ đang chọn
  useEffect(() => {
    const m = bd.current; if (!m || !san) return;
    (m.getSource('tdp') as GeoJSONSource).setData(geo as never);
    nhanRef.current.forEach((x) => x.remove());
    nhanRef.current = VUNG.map((f) => {
      const x = kq.theoTo.get(f.properties.ma);
      const el = document.createElement('div');
      el.className = 'nhan-bd';
      el.innerHTML = `<b>${f.properties.ten.replace(/^TDP /, '')}</b>${x?.tl != null ? `<span>${pt1(x.tl)}</span>` : ''}`;
      el.onclick = () => setChon(f.properties.ma);
      return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(f.properties.tam).addTo(m);
    });
  }, [geo, kq, san]);
  useEffect(() => { const m = bd.current; if (m && san) m.setFilter('tdp-chon', ['==', ['get', 'ma'], chon ?? '']); }, [chon, san]);
  useEffect(() => { const m = bd.current; if (m && san) m.easeTo({ pitch: ba ? 52 : 0, bearing: ba ? -8 : 0, duration: 700 }); }, [ba, san]);

  const xep = [...kq.theoTo.values()].sort((a, b) => (b.tl ?? -1) - (a.tl ?? -1));
  const x = chon ? kq.theoTo.get(chon) : null;

  return (
    <div className={cx('grid gap-4', gon ? 'lg:grid-cols-[minmax(0,1fr)_280px]' : 'lg:grid-cols-[minmax(0,1fr)_320px]')}>
      <section className="relative overflow-hidden rounded-xl border border-vien bg-[#0E1311]">
        <div ref={khung} className={cx('w-full', gon ? 'h-[440px] sm:h-[520px]' : 'h-[440px] sm:h-[600px]')} />
        <div className="absolute left-3 top-3 max-w-[calc(100%-70px)] rounded-lg border border-vien bg-white/95 px-3 py-2.5 text-xs shadow-sm">
          <div className="text-[0.875rem] font-semibold text-den">Bản đồ kết quả 16 tổ dân phố</div>
          <div className="text-mo">Chiều cao khối = tỷ lệ hoàn thành · màu theo mức hoàn thành{kq.dN ? ` · ngày ${nd(kq.dN)}` : ''}</div>
          {!gon && <div className="mt-2 flex flex-wrap gap-1.5">
            {dsCt.map((c) => (
              <button key={c.ma} onClick={() => { setMaCt(c.ma); setChon(null); }}
                className={cx('rounded-md border px-2 py-1 text-xs', c.ma === maCt ? 'border-do font-semibold text-do' : 'border-vien text-mo hover:text-den')}>{tenNganCt(c.ma, c.ten)}</button>
            ))}
          </div>}
        </div>
        <div className="absolute bottom-3 left-3 rounded-lg border border-vien bg-white/95 px-3 py-2 text-xs shadow-sm">
          <div className="mb-1 font-semibold text-den">Tỷ lệ hoàn thành{ct ? ` (mức giao ${Math.round(muc)}%)` : ''}</div>
          <div className="relative mt-1 h-2.5 w-44 rounded-sm" style={{ background: DAI_MAU }}><span className="absolute -top-1 h-4.5 w-0.5 bg-den" style={{ left: `${Math.min(100, muc)}%`, height: 18 }} title="Mức giao" /></div>
          <div className="mt-0.5 flex w-44 justify-between text-[10px] text-mo"><span>0%</span><span>50%</span><span>100%</span></div>
          <div className="text-[10px] text-mo">Vạch đen: mức giao {Math.round(muc)}%</div>
        </div>
        <button onClick={() => setBa(!ba)} className="absolute bottom-11 right-3 rounded-md border border-vien bg-white px-2.5 py-1.5 text-xs font-semibold text-den shadow-sm">{ba ? 'Xem 2D' : 'Xem 3D'}</button>
        {!kq.dN && <div className="absolute inset-x-0 top-1/2 mx-auto w-fit rounded-md bg-white/95 px-3 py-2 text-sm text-mo">Chỉ tiêu này chưa có số liệu theo tổ.</div>}
      </section>

      <div className="flex flex-col gap-4">
        <section className="rounded-xl border border-vien bg-white px-4 py-3">
          {x ? <>
            <div className="text-xs text-mo">Tổ đang chọn</div>
            <div className="text-[1.0625rem] font-semibold text-den">{x.to.ten}</div>
            <div className="mt-1 flex items-baseline gap-2"><b className="so text-[1.75rem]" style={{ color: mauTheo(x.tl, muc) }}>{x.tl != null ? pt1(x.tl) : '—'}</b>
              {x.tl != null && <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: x.tl >= muc ? '#DCFCE7' : '#FEE2E2', color: x.tl >= muc ? '#15803D' : '#B91C1C' }}>{x.tl >= muc ? 'Đạt' : 'Chưa đạt'}</span>}</div>
            {[['Phải thực hiện' + (kq.coGiao ? '' : ' (≈)'), x.phai != null ? soVN(x.phai) : '—'], ['Đã thực hiện', x.da != null ? soVN(x.da) : '—'], ['Trong ngày', x.tang != null ? (x.tang > 0 ? '+' : '') + soVN(x.tang) : '—'], ['Báo cáo', x.thieu ? `Thiếu ${x.thieu} ngày` : x.da != null ? 'Đủ' : '—'], ['Số hộ', x.to.so_ho != null ? soVN(x.to.so_ho) : '—']].map(([a, b]) => (
              <div key={a} className="flex justify-between border-t border-vien py-1.5 text-[0.8125rem]"><span className="text-mo">{a}</span><b className={cx('so', a === 'Báo cáo' && x.thieu ? 'text-nguy' : 'text-den')}>{b}</b></div>
            ))}
            {(x.ngayThieu || x.khac) && <div className="border-t border-vien pt-1.5 text-xs text-mo">{x.ngayThieu && <div className="text-nguy">Chưa báo cáo ngày {x.ngayThieu}</div>}{x.khac}</div>}
          </> : <div className="py-2 text-[0.8125rem] text-mo">Bấm vào một tổ trên bản đồ{gon ? '' : ' hoặc trong danh sách'} để xem chi tiết.</div>}
        </section>
        {!gon && <section className="rounded-xl border border-vien bg-white px-4 py-3">
          <div className="text-[0.9375rem] font-semibold">Xếp hạng tỷ lệ hoàn thành</div>
          <div className="mb-1 text-xs text-mo">{ct ? tenNganCt(ct.ma, ct.ten) : ''} · vạch dọc là mức giao</div>
          {xep.map((t, i) => (
            <button key={t.to.ma} onClick={() => setChon(t.to.ma)} className={cx('grid w-full grid-cols-[18px_minmax(0,1fr)_72px_46px] items-center gap-2 border-t border-[#F0EBE7] py-1.5 text-left text-[0.8125rem]', chon === t.to.ma && 'bg-nen-2')}>
              <span className="text-xs text-mo">{i + 1}</span><span className="truncate">{tenNganTo(t.to.ten)}</span>
              <span className="relative h-1.5 rounded-full bg-[#EEE9E6]"><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, t.tl ?? 0)}%`, background: mauTheo(t.tl, muc) }} /><span className="absolute -top-1 h-3.5 w-px bg-[#B98A12]" style={{ left: `${Math.min(100, muc)}%` }} /></span>
              <b className="so text-right text-xs">{t.tl != null ? ptVN(t.tl) : '—'}</b>
            </button>
          ))}
        </section>}
        <div className="px-1 text-[11px] leading-relaxed text-mo">Ranh giới tổ số hoá từ bản đồ 16 tổ dân phố của phường, căn theo địa giới phường; dùng để theo dõi, không thay bản đồ địa chính.{!kq.coGiao && ' Số phải thực hiện (≈) tạm phân bổ theo số hộ.'}</div>
      </div>
    </div>
  );
}
