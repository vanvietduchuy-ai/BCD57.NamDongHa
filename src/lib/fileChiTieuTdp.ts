// Nhập / xuất file Excel "Bảng tổng hợp ... 16 tổ dân phố" (mẫu BHYT, ASXH vào VNeID).
// Chỉ đọc trang "Tổng hợp" (số đếm); danh sách từng người ở các trang TDP không được tải lên web.
// Khi ô tổng hợp là công thức chưa có giá trị, đếm "Đã tích hợp"/"Chưa tích hợp" ngay trên máy từ trang của tổ đó.

export type ToFile = { ma: string; ten: string };
export type ChiTieuFile = { ma: string; ten: string };

export type DongDoc = { tenFile: string; ma: string | null; tongNguoi: number | null; theoCt: Record<string, { da: number; chua: number }> };
export type KetQuaDoc = { ngay: string | null; tieuDe: string; cacCt: string[]; dong: DongDoc[]; canhBao: string[] };

const chuan = (s: string) => s.normalize('NFC').toLowerCase().replace(/^\s*(tổ dân phố|tdp|tổ)\s*/u, '').replace(/\s+/g, ' ').trim();
export const timTo = (ten: string, ds: ToFile[]) => ds.find((t) => chuan(t.ten) === chuan(ten))?.ma ?? null;

function soO(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[.\s]/g, '').replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n) : null;
}

export async function docFileTongHop(file: File, dsTo: ToFile[]): Promise<KetQuaDoc> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const tenTrang = wb.SheetNames.find((n) => /tổng\s*hợp/i.test(n.normalize('NFC'))) ?? wb.SheetNames[0];
  const ws = wb.Sheets[tenTrang];
  const hang = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null });
  const canhBao: string[] = [];

  const tieuDe = String(hang.find((r) => r.some((c) => typeof c === 'string' && /tổng hợp|ngày/i.test(c)))?.find((c) => typeof c === 'string') ?? '');
  const mNgay = tieuDe.match(/ngày\s*(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4})/i);
  const ngay = mNgay ? `${mNgay[3]}-${mNgay[2].padStart(2, '0')}-${mNgay[1].padStart(2, '0')}` : null;

  const iTieuDeCot = hang.findIndex((r) => r.some((c) => typeof c === 'string' && /^tổ dân phố$/i.test(c.trim().normalize('NFC'))));
  if (iTieuDeCot < 0) throw new Error('Không tìm thấy dòng tiêu đề có cột "Tổ dân phố" trong trang Tổng hợp.');
  const tieuDeCot = hang[iTieuDeCot].map((c) => (c == null ? '' : String(c).normalize('NFC').trim()));
  const cotTo = tieuDeCot.findIndex((c) => /^tổ dân phố$/i.test(c));
  const cotTong = tieuDeCot.findIndex((c) => /tổng số/i.test(c));
  // Cột dạng "BHYT - Đã tích hợp" / "ASXH - Chưa tích hợp"
  const cot: Record<string, { da?: number; chua?: number }> = {};
  tieuDeCot.forEach((c, i) => {
    const m = c.match(/^([A-Za-z0-9_]+)\s*[-–]\s*(đã|chưa)\s*tích hợp/i);
    if (m) { const ma = m[1].toUpperCase(); cot[ma] = cot[ma] ?? {}; cot[ma][m[2].toLowerCase().startsWith('đ') ? 'da' : 'chua'] = i; }
  });
  const cacCt = Object.keys(cot);
  if (!cacCt.length) throw new Error('Không tìm thấy cột dạng "<MÃ CHỈ TIÊU> - Đã tích hợp" trong trang Tổng hợp.');

  // Đếm từ trang chi tiết của tổ khi ô tổng hợp chưa có giá trị (công thức chưa tính)
  const demTuTrang = (tenTo: string) => {
    const tenTrangTo = wb.SheetNames.find((n) => chuan(n) === chuan(tenTo));
    if (!tenTrangTo) return null;
    const r = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[tenTrangTo], { header: 1, raw: true, defval: null });
    const iTd = r.findIndex((x) => cacCt.some((ma) => x.some((c) => typeof c === 'string' && c.toUpperCase().includes(ma === 'BHYT' ? 'BẢO HIỂM Y TẾ' : ma === 'ASXH' ? 'AN SINH' : ma))));
    if (iTd < 0) return null;
    const ketQua: Record<string, { da: number; chua: number }> = {};
    cacCt.forEach((ma) => {
      const iCot = r[iTd].findIndex((c) => typeof c === 'string' && c.toUpperCase().includes(ma === 'BHYT' ? 'BẢO HIỂM Y TẾ' : ma === 'ASXH' ? 'AN SINH' : ma));
      if (iCot < 0) return;
      let da = 0, chua = 0;
      r.slice(iTd + 1).forEach((x) => { const v = String(x[iCot] ?? '').toLowerCase(); if (v.includes('chưa tích hợp')) chua++; else if (v.includes('đã tích hợp')) da++; });
      ketQua[ma] = { da, chua };
    });
    return ketQua;
  };

  const dong: DongDoc[] = [];
  for (const r of hang.slice(iTieuDeCot + 1)) {
    const ten = r[cotTo] == null ? '' : String(r[cotTo]).trim();
    if (!ten || /^tổng/i.test(ten.normalize('NFC'))) continue;
    const theoCt: DongDoc['theoCt'] = {};
    let thieu = false;
    cacCt.forEach((ma) => {
      const da = cot[ma].da != null ? soO(r[cot[ma].da!]) : null;
      const chua = cot[ma].chua != null ? soO(r[cot[ma].chua!]) : null;
      if (da == null && chua == null) thieu = true; else theoCt[ma] = { da: da ?? 0, chua: chua ?? 0 };
    });
    if (thieu) {
      const dem = demTuTrang(ten);
      if (dem) cacCt.forEach((ma) => { if (!theoCt[ma] && dem[ma]) theoCt[ma] = dem[ma]; });
    }
    const ma = timTo(ten, dsTo);
    if (!ma) canhBao.push(`Không khớp tổ dân phố "${ten}" — dòng này bị bỏ qua.`);
    dong.push({ tenFile: ten, ma, tongNguoi: cotTong >= 0 ? soO(r[cotTong]) : null, theoCt });
  }
  return { ngay, tieuDe, cacCt, dong, canhBao };
}

// Xuất file theo đúng mẫu (trang "Tổng hợp"); duLieu[maCt][maTo] = { mau, da } — để trống để ra file mẫu trắng.
export async function xuatFileTongHop(opts: { ngay: string | null; dsTo: (ToFile & { thu_tu: number })[]; dsCt: ChiTieuFile[]; duLieu: Record<string, Record<string, { mau: number; da: number }>>; tenFile: string }) {
  const XLSX = await import('xlsx-js-style');
  const { ngay, dsTo, dsCt, duLieu } = opts;
  const nd = ngay ? ngay.split('-').reverse().join('.') : '...';
  const tieuDe = `BẢNG TỔNG HỢP TÌNH HÌNH TÍCH HỢP ${dsCt.map((c) => c.ma).join(', ')} VÀO VNeID ngày ${nd}`;
  const tdCot = ['Tổ dân phố', 'Tổng số người', ...dsCt.flatMap((c) => [`${c.ma} - Đã tích hợp`, `${c.ma} - Chưa tích hợp`, `${c.ma} - Tỷ lệ (%)`])];
  const ten = (t: ToFile) => t.ten.replace(/^Tổ dân phố\s+/u, '').replace(/^(\d+)$/, 'TDP $1');
  const dong = [...dsTo].sort((a, b) => a.thu_tu - b.thu_tu).map((t) => {
    const mau = dsCt.map((c) => duLieu[c.ma]?.[t.ma]?.mau).find((v) => v != null);
    return [ten(t), mau ?? null, ...dsCt.flatMap((c) => {
      const v = duLieu[c.ma]?.[t.ma];
      return v ? [v.da, Math.max(0, v.mau - v.da), v.mau ? +((v.da / v.mau) * 100).toFixed(2) : null] : [null, null, null];
    })];
  });
  const n = dong.length, r0 = 3; // dữ liệu bắt đầu ở dòng 3 (1-based)
  const ws = XLSX.utils.aoa_to_sheet([[tieuDe], tdCot, ...dong, ['TỔNG TOÀN PHƯỜNG']]);
  const cotChu = (i: number) => XLSX.utils.encode_col(i);
  const rTong = r0 + n; // dòng tổng (1-based)
  for (let i = 1; i < tdCot.length; i++) {
    const c = cotChu(i);
    const laTyLe = /Tỷ lệ/.test(tdCot[i]);
    ws[`${c}${rTong}`] = laTyLe
      ? { t: 'n', f: `IFERROR(ROUND(${cotChu(i - 2)}${rTong}/(${cotChu(i - 2)}${rTong}+${cotChu(i - 1)}${rTong})*100,2),"")` }
      : { t: 'n', f: `SUM(${c}${r0}:${c}${rTong - 1})` };
  }
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: tdCot.length - 1 } }];
  ws['!cols'] = tdCot.map((_, i) => ({ wch: i === 0 ? 18 : 14 }));
  const vien = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
  const range = XLSX.utils.decode_range(ws['!ref']!);
  for (let R = 0; R <= range.e.r; R++) for (let C = 0; C <= range.e.c; C++) {
    const a = XLSX.utils.encode_cell({ r: R, c: C });
    if (!ws[a]) ws[a] = { t: 's', v: '' };
    ws[a].s = R === 0 ? { font: { name: 'Times New Roman', bold: true, sz: 13 }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } }
      : { font: { name: 'Times New Roman', sz: 12, bold: R === 1 || R === range.e.r }, border: vien, alignment: { horizontal: C === 0 ? 'left' : 'center', vertical: 'center', wrapText: R === 1 }, ...(R === 1 ? { fill: { fgColor: { rgb: 'F2E6E6' } } } : {}) };
  }
  ws['!rows'] = [{ hpt: 36 }, { hpt: 32 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Tổng hợp');
  XLSX.writeFile(wb, opts.tenFile);
}
