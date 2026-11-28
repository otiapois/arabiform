import { strToU8, zipSync } from 'fflate';
import Papa from 'papaparse';

type WorkbookCell = string | { formula: string; cache?: string };
const sheetType = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet';
const escapeXml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/\r/g, '&#13;');

export function lookupWorkbook(name: string, rows: readonly { number: number; values: readonly WorkbookCell[] }[]) {
  const sheetData = rows.map(({ number, values }) => `<row r="${number}">${values.map((value, index) => {
    const ref = String.fromCharCode(65 + index) + number;
    return typeof value === 'string'
      ? `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
      : `<c r="${ref}" t="str"><f>${escapeXml(value.formula)}</f>${value.cache === undefined ? '' : `<v>${escapeXml(value.cache)}</v>`}</c>`;
  }).join('')}</row>`).join('');
  const files = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + [1, 2].map((number) => `<Override PartName="/xl/worksheets/sheet${number}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
      + '</Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + `<sheets><sheet name="Hidden" sheetId="1" state="hidden" r:id="rId1"/><sheet name="${escapeXml(name)}" sheetId="2" r:id="rId2"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + [1, 2].map((number) => `<Relationship Id="rId${number}" Type="${sheetType}" Target="worksheets/sheet${number}.xml"/>`).join('')
      + '</Relationships>',
    'xl/worksheets/sheet1.xml': '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData/></worksheet>',
    'xl/worksheets/sheet2.xml': `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetData}</sheetData></worksheet>`,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, content]) => [path, strToU8(content)])),
    { mtime: new Date(2000, 0, 1, 12) });
}

export const lookupCsv = (rows: string[][]) => strToU8(Papa.unparse(rows, { newline: '\r\n' }) + '\r\n');
