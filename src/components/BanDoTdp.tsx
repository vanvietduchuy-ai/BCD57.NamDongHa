// Bản đồ 16 tổ dân phố (Leaflet + nền bản đồ / ảnh vệ tinh Esri).
// Mỗi tổ là một chấm tròn đặt tại vị trí đã lưu; tổ chưa có vị trí được xếp tạm quanh tâm phường.
// Cơ quan Thường trực bật "Chỉnh vị trí" rồi kéo chấm về đúng địa bàn, vị trí được lưu ngay.
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { cx } from './ui';

export type DiemBanDo = { ma: string; ten: string; viDo: number | null; kinhDo: number | null; mau: string; nhan: string; co: number; chiTiet: string };

// Tâm tạm của phường Nam Đông Hà (TP Đông Hà cũ, phía nam sông Hiếu)
const TAM: [number, number] = [16.8015, 107.0985];

export default function BanDoTdp({ diem, suaDuoc = false, luuViTri, cao = 460 }: { diem: DiemBanDo[]; suaDuoc?: boolean; luuViTri?: (ma: string, viDo: number, kinhDo: number) => Promise<void>; cao?: number }) {
  const khung = useRef<HTMLDivElement>(null);
  const banDo = useRef<L.Map | null>(null);
  const lop = useRef<L.LayerGroup | null>(null);
  const [dangSua, setDangSua] = useState(false);
  const [thongBao, setThongBao] = useState<string | null>(null);
  const daCanh = useRef(false);

  useEffect(() => {
    if (!khung.current || banDo.current) return;
    const m = L.map(khung.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView(TAM, 14);
    // Nền Esri (tải được ổn định từ mạng trong nước); có lớp ảnh vệ tinh để nhìn thực tế địa bàn
    const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
    const duong = L.tileLayer(esri + 'World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Bản đồ &copy; Esri, HERE, OpenStreetMap' }).addTo(m);
    const veTinh = L.layerGroup([
      L.tileLayer(esri + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Ảnh vệ tinh &copy; Esri, Maxar' }),
      L.tileLayer(esri + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }),
    ]);
    L.control.layers({ 'Bản đồ': duong, 'Vệ tinh': veTinh }, undefined, { position: 'bottomright' }).addTo(m);
    lop.current = L.layerGroup().addTo(m);
    banDo.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(khung.current);
    return () => { ro.disconnect(); m.remove(); banDo.current = null; };
  }, []);

  useEffect(() => {
    const m = banDo.current, g = lop.current;
    if (!m || !g) return;
    g.clearLayers();
    const chuaDat = diem.filter((d) => d.viDo == null || d.kinhDo == null);
    const diemDat: L.LatLng[] = [];
    diem.forEach((d) => {
      let vt: [number, number];
      const tam = d.viDo == null || d.kinhDo == null;
      if (tam) {
        const i = chuaDat.indexOf(d), goc = (i / Math.max(1, chuaDat.length)) * Math.PI * 2;
        vt = [TAM[0] + Math.sin(goc) * 0.0085, TAM[1] + Math.cos(goc) * 0.011];
      } else vt = [d.viDo!, d.kinhDo!];
      const r = Math.round(d.co);
      const html = `<div class="bd-diem${tam ? ' bd-tam' : ''}" style="--mau:${d.mau};--r:${r}px"><span class="bd-tron">${d.nhan}</span><span class="bd-ten">${d.ten}</span></div>`;
      const mk = L.marker(vt, { icon: L.divIcon({ html, className: '', iconSize: [r, r], iconAnchor: [r / 2, r / 2] }), draggable: dangSua, title: d.chiTiet });
      mk.bindTooltip(d.chiTiet.replace(/\n/g, '<br>'), { direction: 'top', offset: [0, -r / 2] });
      if (dangSua && luuViTri) mk.on('dragend', async () => {
        const p = mk.getLatLng();
        try { await luuViTri(d.ma, +p.lat.toFixed(6), +p.lng.toFixed(6)); setThongBao(`Đã lưu vị trí ${d.ten}`); }
        catch (e) { setThongBao(`Không lưu được: ${(e as Error).message}`); }
      });
      mk.addTo(g);
      if (!tam) diemDat.push(L.latLng(vt));
    });
    if (!daCanh.current && diemDat.length >= 2) { m.fitBounds(L.latLngBounds(diemDat).pad(0.15)); daCanh.current = true; }
  }, [diem, dangSua, luuViTri]);

  const soChuaDat = diem.filter((d) => d.viDo == null || d.kinhDo == null).length;
  return (
    <div className="flex flex-col gap-2">
      <div className="relative overflow-hidden rounded-2xl border border-vien">
        <div ref={khung} style={{ height: cao }} className="z-0 w-full bg-nen-2" />
        {suaDuoc && (
          <button onClick={() => { setDangSua(!dangSua); setThongBao(null); }}
            className={cx('absolute right-3 top-3 z-[500] rounded-xl border px-3 py-1.5 text-[0.8125rem] font-semibold shadow-sm', dangSua ? 'border-do bg-do text-white' : 'border-vien-2 bg-white text-den')}>
            {dangSua ? 'Xong chỉnh vị trí' : 'Chỉnh vị trí tổ'}
          </button>
        )}
        {dangSua && <div className="absolute bottom-3 left-3 right-3 z-[500] rounded-xl bg-white/95 px-3 py-2 text-[0.8125rem] shadow">Kéo chấm của từng tổ về đúng địa bàn; vị trí lưu ngay khi thả.{thongBao && <b className="ml-1 text-do">{thongBao}</b>}</div>}
      </div>
      {soChuaDat > 0 && !dangSua && <div className="text-xs text-mo">{soChuaDat}/{diem.length} tổ chưa đặt vị trí (chấm viền nét đứt, đang xếp tạm quanh tâm phường){suaDuoc ? ' — bấm "Chỉnh vị trí tổ" để kéo về đúng địa bàn.' : '.'}</div>}
    </div>
  );
}
