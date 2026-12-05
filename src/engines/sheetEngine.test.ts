import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  deduplicateRows,
  exportRowsToCsvWithBom,
  exportRowsToXlsx,
  mergeSpreadsheets,
  parseSpreadsheet,
  splitSpreadsheetByColumn
} from './sheetEngine';

const utf8 = new TextEncoder();

function csv(name: string, text: string) {
  return { name, bytes: utf8.encode(text) };
}

describe('parseSpreadsheet', () => {
  it.each(['xlsx', 'xls'] as const)('reads the first %s sheet, including sparse rows', extension => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
      ['10', '姓名', '2', '城市', '城市', ''],
      [undefined, '张三', 2, '北京'],
      ['甲', '李四', undefined, '上海', '浦东', '备注']
    ]), '人员');
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['其他'], ['忽略']]), '附件');
    const bytes = new Uint8Array(XLSX.write(book, {
      type: 'array', bookType: extension === 'xls' ? 'biff8' : 'xlsx'
    }));

    expect(parseSpreadsheet(`人员.${extension}`, bytes)).toEqual({
      sheetNames: ['人员', '附件'],
      columns: ['10', '姓名', '2', '城市', '城市_1', ''],
      rows: [
        { '10': '', 姓名: '张三', '2': 2, 城市: '北京', 城市_1: '', '': '' },
        { '10': '甲', 姓名: '李四', '2': '', 城市: '上海', 城市_1: '浦东', '': '备注' }
      ]
    });
  });

  it.each(['', '\uFEFF'])('decodes UTF-8 CSV with prefix %j', prefix => {
    const { name, bytes } = csv('名单.CSV', `${prefix}姓名,城市,备注\r\n张三,北京,"第一行\n第二行"\r\n李四,,你好`);
    expect(parseSpreadsheet(name, bytes)).toMatchObject({
      columns: ['姓名', '城市', '备注'],
      rows: [{ 姓名: '张三', 城市: '北京', 备注: '第一行\n第二行' }, { 姓名: '李四', 城市: '', 备注: '你好' }]
    });
  });

  it('keeps headers when there are no data rows and handles a blank workbook', () => {
    expect(parseSpreadsheet('模板.xlsx', exportRowsToXlsx([], ['姓名', '城市']))).toMatchObject({
      columns: ['姓名', '城市'], rows: []
    });
    expect(parseSpreadsheet('空.xlsx', exportRowsToXlsx([]))).toMatchObject({ columns: [], rows: [] });
  });
});

describe('mergeSpreadsheets', () => {
  const people = csv('人员.csv', '姓名,城市\r\n张三,北京');
  const addresses = { name: '地址.xlsx', bytes: exportRowsToXlsx([{ 邮编: 200000, 姓名: '李四' }]) };

  it('stacks sheets in file order and keeps the union of headers in first-seen order', () => {
    const headerOnly = csv('模板.csv', '邮箱,城市');
    const result = mergeSpreadsheets([people, addresses, headerOnly], { mode: 'stack', addSourceColumn: true });
    const columns = ['姓名', '城市', '邮编', '邮箱', '_source_file'];
    expect(result).toMatchObject({
      totalRows: 2,
      columns,
      previewRows: [
        { 姓名: '张三', 城市: '北京', _source_file: '人员.csv' },
        { 姓名: '李四', 邮编: 200000, _source_file: '地址.xlsx' }
      ]
    });
    expect(parseSpreadsheet('merged.xlsx', result.bytes)).toEqual({
      sheetNames: ['Merged'],
      columns,
      rows: [
        { 姓名: '张三', 城市: '北京', 邮编: '', 邮箱: '', _source_file: '人员.csv' },
        { 姓名: '李四', 城市: '', 邮编: 200000, 邮箱: '', _source_file: '地址.xlsx' }
      ]
    });
  });

  it('omits source metadata when disabled and preserves imported source values if enabled', () => {
    const file = csv('来源.csv', '姓名,_source_file,_source_file_1\r\n张三,原值,已有');
    const withoutSource = mergeSpreadsheets([file], { mode: 'stack', addSourceColumn: false });
    expect(withoutSource.previewRows).toEqual([{ 姓名: '张三', _source_file: '原值', _source_file_1: '已有' }]);

    const withSource = mergeSpreadsheets([file], { mode: 'stack', addSourceColumn: true });
    expect(parseSpreadsheet('merged.xlsx', withSource.bytes).rows).toEqual([
      { 姓名: '张三', _source_file_2: '原值', _source_file_1: '已有', _source_file: '来源.csv' }
    ]);
  });

  it('creates one sheet per file with safe, unique, case-insensitive names', () => {
    const longName = '中'.repeat(31);
    const result = mergeSpreadsheets([
      { ...people, name: '报:[表]?\\/*A.csv' },
      { ...addresses, name: '报表a.xlsx' },
      { ...people, name: `${longName}甲.csv` },
      { ...people, name: `${longName}乙.csv` },
      { ...people, name: '[]?.csv' }
    ], { mode: 'multisheet', addSourceColumn: true });

    const book = XLSX.read(result.bytes, { type: 'array' });
    expect(book.SheetNames).toEqual(['报表A', '报表a_1', longName, `${'中'.repeat(29)}_1`, 'Sheet']);
    expect(result).toMatchObject({ totalRows: 5, columns: ['姓名', '城市', '邮编'] });
    expect(XLSX.utils.sheet_to_json(book.Sheets['报表A'])).toEqual([{ 姓名: '张三', 城市: '北京' }]);
    expect(XLSX.utils.sheet_to_json(book.Sheets['报表a_1'])).toEqual([{ 邮编: 200000, 姓名: '李四' }]);
  });

  it.each(['stack', 'multisheet'] as const)('returns a readable workbook with no %s inputs', mode => {
    const result = mergeSpreadsheets([], { mode, addSourceColumn: false });
    expect(result).toMatchObject({ totalRows: 0, columns: [], previewRows: [] });
    expect(parseSpreadsheet('merged.xlsx', result.bytes)).toMatchObject({ rows: [], columns: [] });
  });
});

describe('deduplicateRows', () => {
  it('compares full rows independent of property order and preserves the first object', () => {
    const first = { 姓名: '张三', 城市: '北京' };
    const different = { 姓名: '张三', 城市: '上海' };
    const result = deduplicateRows([first, { 城市: '北京', 姓名: '张三' }, different], []);
    expect(result).toEqual({ uniqueRows: [first, different], removedCount: 1 });
    expect(result.uniqueRows[0]).toBe(first);
  });

  it('preserves typed composite keys without delimiter collisions', () => {
    const first = { 甲: '北|京', 乙: '上海', 备注: '保留' };
    const different = { 甲: '北', 乙: '京|上海' };
    const number = { 甲: 1, 乙: '北京' };
    const string = { 甲: '1', 乙: '北京' };
    expect(deduplicateRows([first, different, { ...first, 备注: '重复' }, number, string], ['甲', '乙']))
      .toEqual({ uniqueRows: [first, different, number, string], removedCount: 1 });
    expect(deduplicateRows([], ['甲'])).toEqual({ uniqueRows: [], removedCount: 0 });
  });
});

describe('splitSpreadsheetByColumn', () => {
  it('trims keys, handles empties and Windows filenames, and exports every group', async () => {
    const rows = [
      { 区域: ' 华北 ', 姓名: '张三' },
      { 区域: '华北', 姓名: '李四' },
      { 区域: ' ', 姓名: '王五' },
      { 区域: null, 姓名: '赵六' },
      { 姓名: '孙七' },
      { 区域: '华/东', 姓名: '钱八' },
      { 区域: '华:东', 姓名: '周九' },
      { 区域: '华?东', 姓名: '吴十' },
      { 区域: 'a\\/:*?"<>|b', 姓名: '郑一' },
      { 区域: 'CON.txt', 姓名: '冯二' }
    ];
    const result = await splitSpreadsheetByColumn(rows, '区域', ['姓名', '区域']);
    const groupSummary = [
      { value: '华北', count: 2, fileName: '华北.xlsx' },
      { value: '(Empty)', count: 3, fileName: '(Empty).xlsx' },
      { value: '华/东', count: 1, fileName: '华_东.xlsx' },
      { value: '华:东', count: 1, fileName: '华_东_1.xlsx' },
      { value: '华?东', count: 1, fileName: '华_东_2.xlsx' },
      { value: 'a\\/:*?"<>|b', count: 1, fileName: 'a_________b.xlsx' },
      { value: 'CON.txt', count: 1, fileName: '_CON.txt.xlsx' }
    ];
    expect(result.groupSummary).toEqual(groupSummary);
    const zip = await JSZip.loadAsync(result.zipBytes);
    expect(Object.keys(zip.files)).toEqual(groupSummary.map(group => group.fileName));
    for (const { value, fileName } of groupSummary) {
      const entry = zip.file(fileName);
      expect(entry).toBeTruthy();
      const bytes = await entry!.async('uint8array');
      const expected = rows
        .filter(row => (row.区域?.trim() || '(Empty)') === value)
        .map(row => ({ 姓名: row.姓名, 区域: row.区域 ?? '' }));
      expect(parseSpreadsheet(fileName, bytes)).toMatchObject({ columns: ['姓名', '区域'], rows: expected });
    }
  });

  it('uses shared inferred headers and exports an empty ZIP for empty input', async () => {
    const result = await splitSpreadsheetByColumn([{ 组: 'A', 姓名: '张三' }, { 组: 'a', 城市: '北京' }], '组');
    expect(result.groupSummary.map(group => group.fileName)).toEqual(['A.xlsx', 'a_1.xlsx']);
    const zip = await JSZip.loadAsync(result.zipBytes);
    const bytes = await zip.file('A.xlsx')!.async('uint8array');
    expect(parseSpreadsheet('A.xlsx', bytes)).toMatchObject({
      columns: ['组', '姓名', '城市'], rows: [{ 组: 'A', 姓名: '张三', 城市: '' }]
    });
    const empty = await splitSpreadsheetByColumn([], '组');
    expect(empty.groupSummary).toEqual([]);
    expect(Object.keys((await JSZip.loadAsync(empty.zipBytes)).files)).toEqual([]);
  });

  it('keeps blank cells separate from literal "(Empty)" group values', async () => {
    const result = await splitSpreadsheetByColumn(
      [{ 组: '', 姓名: '甲' }, { 组: '(Empty)', 姓名: '乙' }],
      '组'
    );
    expect(result.groupSummary).toEqual([
      { value: '(Empty)', count: 1, fileName: '(Empty).xlsx' },
      { value: '(Empty)', count: 1, fileName: '(Empty)_1.xlsx' }
    ]);
    const zip = await JSZip.loadAsync(result.zipBytes);
    expect(parseSpreadsheet('(Empty).xlsx', await zip.file('(Empty).xlsx')!.async('uint8array')).rows).toEqual([
      { 组: '', 姓名: '甲' }
    ]);
    expect(parseSpreadsheet('(Empty)_1.xlsx', await zip.file('(Empty)_1.xlsx')!.async('uint8array')).rows).toEqual([
      { 组: '(Empty)', 姓名: '乙' }
    ]);
  });
});

describe('row exports', () => {
  const rows = [{ 姓名: '张三', 已审核: false }, { 姓名: '李四', 数量: 0 }];

  it('exports an XLSX with explicit column order, blanks, and primitive cell types', () => {
    const bytes = exportRowsToXlsx(rows, ['数量', '姓名', '已审核'], '明细');
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(parseSpreadsheet('明细.xlsx', bytes)).toEqual({
      sheetNames: ['明细'],
      columns: ['数量', '姓名', '已审核'],
      rows: [{ 数量: '', 姓名: '张三', 已审核: false }, { 数量: 0, 姓名: '李四', 已审核: '' }]
    });
    expect(parseSpreadsheet('明细.xlsx', exportRowsToXlsx(rows)).columns).toEqual(['姓名', '已审核', '数量']);
  });

  it('exports a UTF-8 BOM and escapes headers and values using CRLF record separators', () => {
    const bytes = exportRowsToCsvWithBom([
      { '姓名,昵称': '张三,"小张"', 备注: '第一行\r\n第二行\r第三行\n第四行' },
      { '姓名,昵称': '李四' }
    ], ['备注', '姓名,昵称']);
    expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes)).toBe(
      '备注,"姓名,昵称"\r\n"第一行\r\n第二行\r第三行\n第四行","张三,""小张"""\r\n,李四'
    );
    expect(new TextDecoder().decode(exportRowsToCsvWithBom(rows))).toBe('姓名,已审核,数量\r\n张三,false,\r\n李四,,0');
    expect([...exportRowsToCsvWithBom([])]).toEqual([0xef, 0xbb, 0xbf]);
  });
});
