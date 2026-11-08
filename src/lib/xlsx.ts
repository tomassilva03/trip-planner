/**
 * A small .xlsx writer: enough for the trip spreadsheet (several sheets, a bold header row
 * that stays in view, column widths, filters, money formats and links). Runs in the browser
 * and in Node; the file is a zip of a few XML parts.
 */
import { strToU8, zipSync } from "fflate";

export type Money = "EUR" | "USD" | "GBP";
export type Cell =
  | string
  | number
  | null
  | { money: number; currency: Money; bold?: boolean }
  | { link: string; text: string }
  | { bold: string | number };
export type Row = Cell[];
export type Sheet = {
  /** Up to 31 characters, no []:*?/\ */
  name: string;
  columns: { header: string; width: number }[];
  rows: Row[];
};

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
// Characters XML 1.0 does not allow.
const BAD = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
const esc = (s: string) =>
  s
    .replace(BAD, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Column letters: 0 -> A, 25 -> Z, 26 -> AA. */
export function colName(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26))
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

// Style ids in styles.xml below.
const S = { text: 0, header: 1, EUR: 2, USD: 3, GBP: 4, boldEUR: 5, link: 6, bold: 7 } as const;

function cellXml(c: Cell, ref: string, header = false): string {
  if (c === null || c === "") return "";
  if (typeof c === "number") return Number.isFinite(c) ? `<c r="${ref}"><v>${c}</v></c>` : "";
  if (typeof c === "string") {
    const s = header ? S.header : S.text;
    return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(c)}</t></is></c>`;
  }
  if ("money" in c) {
    const s = c.bold && c.currency === "EUR" ? S.boldEUR : S[c.currency];
    return `<c r="${ref}" s="${s}"><v>${Math.round(c.money * 100) / 100}</v></c>`;
  }
  if ("link" in c) {
    // HYPERLINK arguments are limited to 255 characters; longer links stay as text.
    if (c.link.length > 250 || c.text.length > 250)
      return `<c r="${ref}" s="${S.text}" t="inlineStr"><is><t>${esc(c.link)}</t></is></c>`;
    const f = `HYPERLINK("${c.link.replace(/"/g, '""')}","${c.text.replace(/"/g, '""')}")`;
    return `<c r="${ref}" s="${S.link}" t="str"><f>${esc(f)}</f><v>${esc(c.text)}</v></c>`;
  }
  const v = c.bold;
  return typeof v === "number"
    ? `<c r="${ref}" s="${S.bold}"><v>${v}</v></c>`
    : `<c r="${ref}" s="${S.bold}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
}

function sheetXml(sheet: Sheet): string {
  const width = sheet.columns.length;
  const last = colName(width - 1);
  const rows = [sheet.columns.map((c) => c.header), ...sheet.rows];
  const body = rows
    .map((r, i) => {
      const cells = r
        .slice(0, width)
        .map((c, j) => cellXml(c, `${colName(j)}${i + 1}`, i === 0))
        .join("");
      return `<row r="${i + 1}">${cells}</row>`;
    })
    .join("");
  const cols = sheet.columns
    .map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width}" customWidth="1"/>`)
    .join("");
  return (
    XML +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetViews><sheetView workbookViewId="0">' +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
    "</sheetView></sheetViews>" +
    `<cols>${cols}</cols>` +
    `<sheetData>${body}</sheetData>` +
    `<autoFilter ref="A1:${last}${rows.length}"/>` +
    "</worksheet>"
  );
}

const STYLES =
  XML +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<numFmts count="3">' +
  '<numFmt numFmtId="164" formatCode="&quot;€&quot;#,##0.00"/>' +
  '<numFmt numFmtId="165" formatCode="&quot;$&quot;#,##0.00"/>' +
  '<numFmt numFmtId="166" formatCode="&quot;£&quot;#,##0.00"/>' +
  "</numFmts>" +
  '<fonts count="3">' +
  '<font><sz val="11"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><name val="Calibri"/></font>' +
  '<font><u/><sz val="11"/><color rgb="FF1C5FD0"/><name val="Calibri"/></font>' +
  "</fonts>" +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFEBE8E2"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="8">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' + // 0 text
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' + // 1 header
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' + // 2 EUR
  '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' + // 3 USD
  '<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' + // 4 GBP
  '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' + // 5 bold EUR
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' + // 6 link
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' + // 7 bold
  "</cellXfs>" +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  "</styleSheet>";

/** Builds the .xlsx file. */
export function buildXlsx(sheets: Sheet[]): Uint8Array {
  const clean = (n: string) => n.replace(/[[\]:*?/\\]/g, " ").slice(0, 31);
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      XML +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        sheets
          .map(
            (_, i) =>
              `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
          )
          .join("") +
        "</Types>",
    ),
    "_rels/.rels": strToU8(
      XML +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        "</Relationships>",
    ),
    "xl/workbook.xml": strToU8(
      XML +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        "<sheets>" +
        sheets
          .map(
            (s, i) => `<sheet name="${esc(clean(s.name))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
          )
          .join("") +
        "</sheets>" +
        "<definedNames>" +
        sheets
          .map(
            (s, i) =>
              `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(clean(s.name)).replace(/'/g, "''")}'!$A$1:$${colName(s.columns.length - 1)}$${s.rows.length + 1}</definedName>`,
          )
          .join("") +
        "</definedNames>" +
        "</workbook>",
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      XML +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets
          .map(
            (_, i) =>
              `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
          )
          .join("") +
        `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        "</Relationships>",
    ),
    "xl/styles.xml": strToU8(STYLES),
  };
  sheets.forEach((s, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(sheetXml(s))));
  return zipSync(files, { level: 6 });
}
