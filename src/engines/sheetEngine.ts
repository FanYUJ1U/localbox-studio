import JSZip from 'jszip';
import * as XLSX from 'xlsx';

type Row = Record<string, unknown>;

function collectColumns(rows: Row[]): string[] {
  const columns = new Set<string>();
  for (const row of rows) {
    for (const column of Object.keys(row)) columns.add(column);
  }
  return [...columns];
}

function cellValue(row: Row, column: string): unknown {
  return Object.hasOwn(row, column) ? row[column] : undefined;
}

function writeWorkbook(workbook: XLSX.WorkBook): Uint8Array {
  return new Uint8Array(XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }));
}

function makeSheet(rows: Row[], columns: string[]): XLSX.WorkSheet {
  if (columns.length === 0) return XLSX.utils.aoa_to_sheet([]);

  const values = rows.map(row => columns.map(column => {
    const value = cellValue(row, column);
    if (value == null) return '';
    if (typeof value === 'number' || typeof value === 'boolean' || value instanceof Date) {
      return value;
    }
    return String(value);
  }));
  return XLSX.utils.aoa_to_sheet([columns, ...values]);
}

function fileStem(name: string): string {
  return name.replace(/\.(xlsx|xls|csv)$/i, '');
}

function sheetStem(name: string): string {
  return name.replace(/[:\\/\[\]?*\x00-\x1f]/g, '').replace(/^[\s']+/, '')
    .slice(0, 31).replace(/[\uD800-\uDBFF]$/, '').replace(/[\s']+$/, '');
}

function uniqueName(stem: string, used: Set<string>, maxLength = Infinity): string {
  for (let index = 0; ; index++) {
    const suffix = index === 0 ? '' : `_${index}`;
    const prefix = stem.slice(0, maxLength - suffix.length).replace(/[\uD800-\uDBFF]$/, '');
    const name = prefix + suffix;
    const key = name.toLowerCase();
    if (!used.has(key)) {
      used.add(key);
      return name;
    }
  }
}

export function parseSpreadsheet(name: string, bytes: Uint8Array): {
  sheetNames: string[];
  rows: Row[];
  columns: string[];
} {
  const workbook = /\.csv$/i.test(name)
    ? XLSX.read(new TextDecoder().decode(bytes), { type: 'string' })
    : XLSX.read(bytes, { type: 'array' });
  const sheetNames = workbook.SheetNames;
  const sheet = workbook.Sheets[sheetNames[0]];
  const ref = sheet?.['!ref'];
  if (!ref) return { sheetNames, rows: [], columns: [] };

  // Read headers in sheet order, including numeric names and sheets with only a header.
  const range = XLSX.utils.decode_range(ref);
  const columns: string[] = [];
  const used = new Set<string>();
  const nextSuffix = new Map<string, number>();
  for (let c = range.s.c; c <= range.e.c; c++) {
    const cell = sheet[XLSX.utils.encode_cell({ r: range.s.r, c })];
    const base = cell == null ? '__EMPTY' : XLSX.utils.format_cell(cell);
    let column = base;
    let suffix = nextSuffix.get(base) ?? 1;
    while (used.has(column)) column = `${base}_${suffix++}`;
    nextSuffix.set(base, suffix);
    used.add(column);
    columns.push(column);
  }

  const values = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1, defval: '', blankrows: false, range: range.s.r + 1
  });
  const rows = values.map(row => Object.fromEntries(
    columns.map((column, index) => [column, index in row ? row[index] : ''])
  ));
  return { sheetNames, rows, columns };
}

export function mergeSpreadsheets(
  files: Array<{ name: string; bytes: Uint8Array }>,
  options: { mode: 'stack' | 'multisheet'; addSourceColumn: boolean }
): { bytes: Uint8Array; totalRows: number; columns: string[]; previewRows: Row[] } {
  const sheets = files.map(file => ({ name: file.name, ...parseSpreadsheet(file.name, file.bytes) }));
  const workbook = XLSX.utils.book_new();
  const columns = [...new Set(sheets.flatMap(sheet => sheet.columns))];
  let rows: Row[];

  if (options.mode === 'stack') {
    const sourceColumn = '_source_file';
    const sourceIndex = columns.indexOf(sourceColumn);
    let originalSourceColumn = sourceColumn;
    if (options.addSourceColumn) {
      if (sourceIndex >= 0) {
        originalSourceColumn = uniqueName(sourceColumn, new Set(columns.map(c => c.toLowerCase())));
        columns[sourceIndex] = originalSourceColumn;
      }
      columns.push(sourceColumn);
    }

    rows = sheets.flatMap(sheet => sheet.rows.map(row => {
      if (!options.addSourceColumn) return row;
      const result: Row = { ...row, [sourceColumn]: sheet.name };
      if (Object.hasOwn(row, sourceColumn)) result[originalSourceColumn] = row[sourceColumn];
      return result;
    }));
    XLSX.utils.book_append_sheet(workbook, makeSheet(rows, columns), 'Merged');
  } else {
    const used = new Set<string>();
    for (const sheet of sheets) {
      const name = uniqueName(sheetStem(fileStem(sheet.name)) || 'Sheet', used, 31);
      XLSX.utils.book_append_sheet(workbook, makeSheet(sheet.rows, sheet.columns), name);
    }
    rows = sheets.flatMap(sheet => sheet.rows);
    if (sheets.length === 0) XLSX.utils.book_append_sheet(workbook, makeSheet([], []), 'Merged');
  }

  return { bytes: writeWorkbook(workbook), totalRows: rows.length, columns, previewRows: rows.slice(0, 20) };
}

export function deduplicateRows(rows: Row[], keyColumns: string[]): {
  uniqueRows: Row[];
  removedCount: number;
} {
  const seen = new Set<string>();
  const uniqueRows = rows.filter(row => {
    const signature = JSON.stringify(keyColumns.length
      ? keyColumns.map(column => cellValue(row, column))
      : Object.keys(row).sort().map(column => [column, row[column]]));
    if (seen.has(signature)) return false;
    seen.add(signature);
    return true;
  });
  return { uniqueRows, removedCount: rows.length - uniqueRows.length };
}

export async function splitSpreadsheetByColumn(
  rows: Row[], column: string, columns = collectColumns(rows)
): Promise<{ zipBytes: Uint8Array; groupSummary: Array<{ value: string; count: number; fileName: string }> }> {
  const groups = new Map<string | null, Row[]>();
  for (const row of rows) {
    const raw = String(cellValue(row, column) ?? '').trim();
    const key = raw === '' ? null : raw;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }

  const zip = new JSZip();
  const used = new Set<string>();
  const groupSummary = [...groups].map(([key, group]) => {
    const value = key ?? '(Empty)';
    let stem = value.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/[. ]+$/, '') || '(Empty)';
    if (/^(CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])$/i.test(stem.split('.')[0].trimEnd())) {
      stem = `_${stem}`;
    }
    const fileName = `${uniqueName(stem, used, 250)}.xlsx`;
    zip.file(fileName, exportRowsToXlsx(group, columns));
    return { value, count: group.length, fileName };
  });
  return { zipBytes: await zip.generateAsync({ type: 'uint8array' }), groupSummary };
}

export function exportRowsToXlsx(
  rows: Row[], columns = collectColumns(rows), sheetName = 'Sheet1'
): Uint8Array {
  const workbook = XLSX.utils.book_new();
  const name = uniqueName(sheetStem(sheetName) || 'Sheet1', new Set(), 31);
  XLSX.utils.book_append_sheet(workbook, makeSheet(rows, columns), name);
  return writeWorkbook(workbook);
}

export function exportRowsToCsvWithBom(rows: Row[], columns = collectColumns(rows)): Uint8Array {
  const escape = (value: unknown) => {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [columns.map(escape).join(',')];
  for (const row of rows) lines.push(columns.map(column => escape(cellValue(row, column))).join(','));
  return new TextEncoder().encode(`\uFEFF${lines.join('\r\n')}`);
}
