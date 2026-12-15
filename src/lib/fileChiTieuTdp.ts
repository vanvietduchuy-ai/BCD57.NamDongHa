// Nhập / xuất file Excel "Bảng tổng hợp ... 16 tổ dân phố" (mẫu BHYT, ASXH vào VNeID).
// Chỉ đọc trang "Tổng hợp" (số đếm); danh sách từng người ở các trang TDP không được tải lên web.
// Khi ô tổng hợp là công thức chưa có giá trị, đếm "Đã tích hợp"/"Chưa tích hợp" ngay trên máy từ trang của tổ đó.

export type ToFile = { ma: string; ten: string };
export type ChiTieuFile = { ma: string; ten: string };


const chuan = (s: string) => s.normalize('NFC').toLowerCase().replace(/^\s*(tổ dân phố|tdp|tổ)\s*/u, '').replace(/\s+/g, ' ').trim();
export const timTo = (ten: string, ds: ToFile[]) => ds.find((t) => chuan(t.ten) === chuan(ten))?.ma ?? null;

// ===== Xuất file kết quả (một nguồn duy nhất: số toàn phường trên hệ thống + kết quả vận động tổ báo cáo) =====
export async function xuatFileKetQua(opts: {
  ngay: string; dsTo: (ToFile & { thu_tu: number })[]; dsCt: (ChiTieuFile & { nguong: number })[];
  heThong: Record<string, { mau: number; da: number; tangNgay: number | null; tangHeThong: number | null }>;
  vanDong: Record<string, Record<string, number>>; vdTruoc: Record<string, Record<string, number>> | null; ghiChu: Record<string, string>; tenFile: string;
}) {
  const XLSX = await import('xlsx-js-style');
  const { ngay, dsTo, dsCt, heThong, vanDong, vdTruoc, ghiChu } = opts;
  const nd = ngay.split('-').reverse().join('/');
  const pt = (a: number, b: number) => (b ? +((a / b) * 100).toFixed(2) : null);
  const aoa: (string | number | null)[][] = [];
  aoa.push([`KẾT QUẢ THỰC HIỆN CÁC CHỈ TIÊU ĐỀ ÁN 06 PHƯỜNG NAM ĐÔNG HÀ ĐẾN NGÀY ${nd}`]);
  aoa.push([]);
  aoa.push(['I. TOÀN PHƯỜNG (SỐ LIỆU HỆ THỐNG)']);
  const td1 = ['Chỉ tiêu', 'Tổng số phải thực hiện', 'Đã thực hiện', 'Chưa thực hiện', 'Tỷ lệ (%)', 'Mức giao (%)', 'Đánh giá', 'Tăng trong ngày'];
  aoa.push(td1);
  const r1 = aoa.length;
  dsCt.forEach((c) => {
    const h = heThong[c.ma];
    if (!h) { aoa.push([c.ten, null, null, null, null, Math.round(c.nguong * 100), 'Chưa có số liệu', null]); return; }
    const tl = pt(h.da, h.mau);
    aoa.push([c.ten, h.mau, h.da, Math.max(0, h.mau - h.da), tl, Math.round(c.nguong * 100), tl != null && tl >= c.nguong * 100 ? 'Đạt' : 'Chưa đạt', h.tangHeThong]);
  });
  const e1 = aoa.length;
  aoa.push([]);
  aoa.push(['II. KẾT QUẢ THEO TỔ DÂN PHỐ (SỐ ĐÃ THỰC HIỆN, CỘNG DỒN)']);
  const td2 = ['STT', 'Tổ dân phố', ...dsCt.flatMap((c) => [`${c.ma} - đã thực hiện`, `${c.ma} - trong ngày`]), 'Ghi chú'];
  aoa.push(td2);
  const r2 = aoa.length;
  [...dsTo].sort((a, b) => a.thu_tu - b.thu_tu).forEach((t, i) => {
    aoa.push([i + 1, t.ten, ...dsCt.flatMap((c) => {
      const v = vanDong[c.ma]?.[t.ma]; const tr = vdTruoc?.[c.ma]?.[t.ma];
      return [v ?? null, v != null && tr != null ? v - tr : null];
    }), ghiChu[t.ma] ?? '']);
  });
  aoa.push(['', 'Tổng cộng', ...dsCt.flatMap((c) => {
    const tong = Object.values(vanDong[c.ma] ?? {}).reduce((a, b) => a + b, 0);
    return [tong, heThong[c.ma]?.tangNgay ?? null];
  }), '']);
  const e2 = aoa.length;
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const soCot = Math.max(td1.length, td2.length);
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: soCot - 1 } }];
  ws['!cols'] = Array.from({ length: soCot }, (_, i) => ({ wch: i === 0 ? 44 : i === 1 ? 20 : i === td2.length - 1 ? 34 : 15 }));
  const vien = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
  const font = (b = false, sz = 12) => ({ name: 'Times New Roman', sz, bold: b });
  const dat = (r: number, c: number, s: object) => { const a = XLSX.utils.encode_cell({ r, c }); if (!ws[a]) ws[a] = { t: 's', v: '' }; ws[a].s = s; };
  dat(0, 0, { font: font(true, 13), alignment: { horizontal: 'center', vertical: 'center', wrapText: true } });
  dat(2, 0, { font: font(true) }); dat(r2 - 2, 0, { font: font(true) });
  const bang = (dau: number, cuoi: number, n: number, dongTong: boolean) => {
    for (let R = dau - 1; R < cuoi; R++) for (let C = 0; C < n; C++) {
      const tieuDe = R === dau - 1, tong = dongTong && R === cuoi - 1;
      dat(R, C, { font: font(tieuDe || tong), border: vien, alignment: { horizontal: C === (n === td1.length ? 0 : 1) || (n === td2.length && C === n - 1) ? 'left' : 'center', vertical: 'center', wrapText: true }, ...(tieuDe ? { fill: { fgColor: { rgb: 'F2E6E6' } } } : {}) });
    }
  };
  bang(r1, e1, td1.length, false);
  bang(r2, e2, td2.length, true);
  ws['!rows'] = [{ hpt: 36 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Kết quả');
  XLSX.writeFile(wb, opts.tenFile);
}

// ===== File "KẾT QUẢ" (kết quả vận động cộng dồn theo tổ + số toàn phường trên hệ thống) =====
// Dạng: dòng tiêu đề có "TỔ DÂN PHỐ" và các cột "Tích hợp TK ASXH", "Tích hợp BHYT", "Cài đặt QUANGTRI-S", "Ghi chú";
// ô "CÁC CHỈ TIÊU CẦN HOÀN THÀNH" ghi số toàn phường dạng "được 23.721/27.033".
export type KetQuaVanDong = {
  ngay: string | null; tieuDe: string; cacCt: string[];
  heThong: { ma: string; da: number; mau: number }[];
  tangNgay: Record<string, number>;   // dòng "Số tăng trong ngày" (tổng các tổ báo cáo)
  dong: { tenFile: string; ma: string | null; theoCt: Record<string, number>; ghiChu: string | null }[];
  canhBao: string[];
};
const maTuChu = (s: string): string | null => {
  const u = s.toUpperCase();
  if (u.includes('ASXH') || u.includes('AN SINH')) return 'ASXH';
  if (u.includes('BHYT') || u.includes('BẢO HIỂM Y TẾ')) return 'BHYT';
  if (u.includes('QUANGTRI') || u.includes('QUẢNG TRỊ-S')) return 'QTS';
  if (u.includes('SỨC KHỎE') || u.includes('SỨC KHOẺ')) return 'BHYT'; // Sổ sức khoẻ điện tử = chỉ tiêu BHYT
  if (u.includes('SỐ NHÀ')) return 'DDSN';
  return null;
};
const so = (x: string) => Number(x.replace(/[.\s]/g, ''));

export async function laFileKetQua(file: File) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const hang = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null });
  const i = hang.findIndex((r) => r.some((c) => typeof c === 'string' && /tổ dân phố/i.test(c.normalize('NFC'))) && r.some((c) => typeof c === 'string' && maTuChu(c) && !/[-–]\s*(đã|chưa)/i.test(c)));
  return i >= 0 ? { hang, i } : null;
}

export async function docFileKetQua(file: File, dsTo: ToFile[]): Promise<KetQuaVanDong | null> {
  const r = await laFileKetQua(file);
  if (!r) return null;
  const { hang, i } = r;
  const canhBao: string[] = [];
  const tieuDe = String(hang.slice(0, i).flat().find((c) => typeof c === 'string' && c.trim()) ?? '').trim();
  const ms = [...tieuDe.normalize('NFC').matchAll(/ngày\s*(\d{1,2})\s*(?:tháng\s*(\d{1,2})\s*năm\s*(\d{4})|[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4}))/gi)];
  const m = ms[ms.length - 1];
  const ngay = m ? `${m[3] ?? m[5]}-${(m[2] ?? m[4]).padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
  const td = hang[i].map((c) => (c == null ? '' : String(c).normalize('NFC').trim()));
  const cotTo = td.findIndex((c) => /tổ dân phố/i.test(c));
  const cotGhi = td.findIndex((c) => /ghi chú/i.test(c));
  const cot: Record<string, number> = {};
  td.forEach((c, k) => { const ma = maTuChu(c); if (ma && k !== cotTo && !/các chỉ tiêu/i.test(c) && cot[ma] == null) cot[ma] = k; });
  const cacCt = Object.keys(cot);
  // Số toàn phường trong ô chữ "CÁC CHỈ TIÊU CẦN HOÀN THÀNH"
  const cotChu = td.findIndex((c) => /các chỉ tiêu/i.test(c));
  const chu = cotChu >= 0 ? hang.slice(i + 1).map((x) => x[cotChu]).filter((x) => typeof x === 'string').join('\n') : '';
  const heThong: KetQuaVanDong['heThong'] = [];
  chu.split(/\n\s*(?=\d+\.\s)/).forEach((doan) => {
    const ma = maTuChu(doan.split(/[:\n]/)[0] ?? '');
    const p = doan.match(/(\d[\d.]*)\s*\/\s*(\d[\d.]*)/);
    if (ma && p && !heThong.some((h) => h.ma === ma)) heThong.push({ ma, da: so(p[1]), mau: so(p[2]) });
  });
  const dong: KetQuaVanDong['dong'] = [];
  for (const x of hang.slice(i + 1)) {
    const ten = x[cotTo] == null ? '' : String(x[cotTo]).trim();
    if (!ten) continue;
    if (/tổng|số tăng/i.test(ten.normalize('NFC'))) break;
    const theoCt: Record<string, number> = {};
    cacCt.forEach((ma) => { const v = Number(x[cot[ma]]); if (Number.isFinite(v)) theoCt[ma] = Math.round(v); });
    const ma = timTo(/^\d+$/.test(ten) ? `TDP ${ten}` : ten, dsTo);
    if (!ma) canhBao.push(`Không khớp tổ dân phố "${ten}" — dòng này bị bỏ qua.`);
    dong.push({ tenFile: /^\d+$/.test(ten) ? `TDP ${ten}` : ten, ma, theoCt, ghiChu: cotGhi >= 0 && x[cotGhi] != null ? String(x[cotGhi]).trim() : null });
  }
  const tangNgay: Record<string, number> = {};
  const rTang = hang.slice(i + 1).find((x) => x.some((c) => typeof c === 'string' && /số tăng trong ngày/i.test(c.normalize('NFC'))));
  if (rTang) cacCt.forEach((ma) => { const v = Number(rTang[cot[ma]]); if (Number.isFinite(v)) tangNgay[ma] = Math.round(v); });
  return { ngay, tieuDe, cacCt, heThong, tangNgay, dong, canhBao };
}

// ===== File mẫu "KẾT QUẢ" để cơ quan chủ trì điền và nhập lại (đúng định dạng docFileKetQua đọc được) =====
const COT_MAU: Record<string, string> = { ASXH: 'Tích hợp TK ASXH', BHYT: 'Tích hợp BHYT', QTS: 'Cài đặt QUANGTRI-S', DDSN: 'Định danh số nhà' };
const TEN_DAI: Record<string, string> = { ASXH: 'Tích hợp TK ASXH', BHYT: 'Tích hợp BHYT', QTS: 'Cài đặt và đăng ký tài khoản QUANGTRI-S', DDSN: 'Định danh số nhà' };
export async function xuatFileMauKetQua(opts: {
  ngay: string; dsTo: (ToFile & { thu_tu: number })[]; dsCt: ChiTieuFile[];
  vanDong?: Record<string, Record<string, number>>; heThong?: Record<string, { mau: number; da: number }>; tenFile: string;
}) {
  const XLSX = await import('xlsx-js-style');
  const [y, mo, d] = opts.ngay.split('-');
  const cts = opts.dsCt.filter((c) => COT_MAU[c.ma]);
  const ten = (t: ToFile) => t.ten.replace(/^Tổ dân phố\s+/u, '');
  const chu = cts.map((c, k) => { const h = opts.heThong?.[c.ma]; return `${k + 1}. ${TEN_DAI[c.ma]}: được ${h ? `${h.da.toLocaleString('de-DE')}/${h.mau.toLocaleString('de-DE')}` : '……/……'}`; }).join('\n\n');
  const td = ['STT', 'TỔ DÂN PHỐ', ...cts.map((c) => COT_MAU[c.ma]), 'CÁC CHỈ TIÊU CẦN HOÀN THÀNH', 'Ghi chú'];
  const dsTo = [...opts.dsTo].sort((a, b) => a.thu_tu - b.thu_tu);
  const aoa: (string | number | null)[][] = [
    [`Kết quả cộng dồn đến ngày ${Number(d)} tháng ${Number(mo)} năm ${y} như sau:`],
    td,
    ...dsTo.map((t, i) => [i + 1, ten(t), ...cts.map((c) => opts.vanDong?.[c.ma]?.[t.ma] ?? null), i === 0 ? chu : null, null]),
    ['TỔNG CỘNG', null, ...cts.map(() => null), null, null],
    ['Số tăng trong ngày', null, ...cts.map(() => null), null, null],
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const n = dsTo.length, r0 = 3, rTong = r0 + n;
  cts.forEach((_, k) => { const c = XLSX.utils.encode_col(2 + k); ws[`${c}${rTong}`] = { t: 'n', f: `SUM(${c}${r0}:${c}${rTong - 1})` }; });
  const cotChu = 2 + cts.length;
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: td.length - 1 } }, { s: { r: 2, c: cotChu }, e: { r: 1 + n, c: cotChu } }];
  ws['!cols'] = td.map((_, i) => ({ wch: i === 0 ? 8 : i === 1 ? 16 : i === cotChu ? 46 : i === td.length - 1 ? 30 : 14 }));
  const vien = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
  const range = XLSX.utils.decode_range(ws['!ref']!);
  for (let R = 0; R <= range.e.r; R++) for (let C = 0; C <= range.e.c; C++) {
    const a = XLSX.utils.encode_cell({ r: R, c: C });
    if (!ws[a]) ws[a] = { t: 's', v: '' };
    ws[a].s = R === 0 ? { font: { name: 'Times New Roman', bold: true, sz: 13 }, alignment: { horizontal: 'left' } }
      : { font: { name: 'Times New Roman', sz: 12, bold: R === 1 || R > n + 1 }, border: vien, alignment: { horizontal: C === cotChu || C === td.length - 1 ? 'left' : 'center', vertical: C === cotChu ? 'top' : 'center', wrapText: true }, ...(R === 1 ? { fill: { fgColor: { rgb: 'F2E6E6' } } } : {}) };
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  XLSX.writeFile(wb, opts.tenFile);
}
