import { useMemo, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { formatBytes } from '../engines/imageEngine';
import {
  deduplicateRows,
  exportRowsToCsvWithBom,
  exportRowsToXlsx,
  mergeSpreadsheets,
  parseSpreadsheet,
  splitSpreadsheetByColumn
} from '../engines/sheetEngine';
import type { Translations } from '../i18n/translations';
import { triggerBlobDownload } from '../lib/download';
import { FREE_LIMITS } from '../lib/license';
import { FileDropzone } from './FileDropzone';

type SheetMode = 'merge' | 'split' | 'dedupe';

interface LoadedSheetFile {
  id: string;
  name: string;
  size: number;
  bytes: Uint8Array;
  columns: string[];
  rows: Record<string, unknown>[];
}

interface SheetWorkbenchProps {
  t: Translations;
  isPro: boolean;
  onOpenProModal: () => void;
}

export function SheetWorkbench({ t, isPro, onOpenProModal }: SheetWorkbenchProps) {
  const [mode, setMode] = useState<SheetMode>('merge');
  const [files, setFiles] = useState<LoadedSheetFile[]>([]);
  const [mergeMode, setMergeMode] = useState<'stack' | 'multisheet'>('stack');
  const [addSourceColumn, setAddSourceColumn] = useState(true);
  const [splitColumn, setSplitColumn] = useState('');
  const [dedupeColumns, setDedupeColumns] = useState<string[]>([]);
  const [dedupeResult, setDedupeResult] = useState<{
    rows: Record<string, unknown>[];
    columns: string[];
    removedCount: number;
  } | null>(null);
  const [splitSummary, setSplitSummary] = useState<
    Array<{ value: string; count: number; fileName: string }>
  >([]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const loadIdRef = useRef(0);

  function switchMode(nextMode: SheetMode) {
    loadIdRef.current += 1;
    setMode(nextMode);
    setFiles([]);
    setDedupeResult(null);
    setSplitSummary([]);
    setErrorMsg(null);
  }

  async function handleAddFiles(incoming: File[]) {
    const myLoadId = ++loadIdRef.current;
    setErrorMsg(null);
    setDedupeResult(null);
    setSplitSummary([]);
    const loaded: LoadedSheetFile[] = [];

    for (const file of incoming) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const parsed = parseSpreadsheet(file.name, bytes);
        loaded.push({
          id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          size: file.size,
          bytes,
          columns: parsed.columns,
          rows: parsed.rows
        });
      } catch (err) {
        if (myLoadId === loadIdRef.current) {
          setErrorMsg(err instanceof Error ? err.message : `${file.name}: parse failed`);
        }
      }
    }

    if (myLoadId !== loadIdRef.current || loaded.length === 0) return;

    if (mode === 'split' || mode === 'dedupe') {
      const first = loaded[0];
      setFiles(first ? [first] : []);
      if (first) {
        setSplitColumn(first.columns[0] ?? '');
        setDedupeColumns([]);
      }
    } else {
      setFiles((prev) => [...prev, ...loaded]);
    }
  }

  const totalRows = useMemo(
    () => files.reduce((sum, file) => sum + file.rows.length, 0),
    [files]
  );

  const activeColumns = useMemo(() => {
    if (dedupeResult) return dedupeResult.columns;
    const set = new Set<string>();
    for (const f of files) {
      for (const col of f.columns) set.add(col);
    }
    return [...set];
  }, [files, dedupeResult]);

  const previewRows = useMemo(() => {
    if (dedupeResult) return dedupeResult.rows.slice(0, 10);
    return files[0]?.rows.slice(0, 10) ?? [];
  }, [files, dedupeResult]);

  const limitExceeded =
    !isPro && (files.length > FREE_LIMITS.sheetFiles || totalRows > FREE_LIMITS.sheetRows);

  function toggleDedupeColumn(col: string) {
    setDedupeResult(null);
    setDedupeColumns((prev) =>
      prev.includes(col) ? prev.filter((item) => item !== col) : [...prev, col]
    );
  }

  async function handleRun() {
    if (files.length === 0 || limitExceeded) return;
    setBusy(true);
    setErrorMsg(null);

    try {
      if (mode === 'merge') {
        const merged = mergeSpreadsheets(
          files.map((f) => ({ name: f.name, bytes: f.bytes })),
          { mode: mergeMode, addSourceColumn }
        );
        triggerBlobDownload(
          merged.bytes,
          'LocalBox-Merged.xlsx',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
      } else if (mode === 'split') {
        const target = files[0];
        const col = splitColumn || target.columns[0];
        if (!col) throw new Error('No column available to split.');
        const res = await splitSpreadsheetByColumn(target.rows, col, target.columns);
        setSplitSummary(res.groupSummary);
        triggerBlobDownload(res.zipBytes, 'LocalBox-Split-Tables.zip', 'application/zip');
      } else {
        const target = files[0];
        const res = deduplicateRows(target.rows, dedupeColumns);
        setDedupeResult({
          rows: res.uniqueRows,
          columns: target.columns,
          removedCount: res.removedCount
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  function exportCleaned(kind: 'xlsx' | 'csv' | 'json') {
    if (!dedupeResult) return;
    const sourceRows = dedupeResult.rows;
    const sourceCols = dedupeResult.columns;
    if (sourceRows.length === 0 && sourceCols.length === 0) return;

    if (kind === 'xlsx') {
      const bytes = exportRowsToXlsx(sourceRows, sourceCols, 'Cleaned');
      triggerBlobDownload(
        bytes,
        'LocalBox-Cleaned.xlsx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
    } else if (kind === 'csv') {
      const bytes = exportRowsToCsvWithBom(sourceRows, sourceCols);
      triggerBlobDownload(bytes, 'LocalBox-Cleaned.csv', 'text/csv;charset=utf-8');
    } else {
      const jsonBytes = new TextEncoder().encode(JSON.stringify(sourceRows, null, 2));
      triggerBlobDownload(jsonBytes, 'LocalBox-Cleaned.json', 'application/json');
    }
  }

  return (
    <div className="main-area">
      <header className="topbar">
        <div>
          <h1 className="topbar-title">{t.sheetTitle}</h1>
          <p className="topbar-desc">{t.sheetDesc}</p>
        </div>

        <div className="mode-tabs" role="tablist">
          <button
            type="button"
            className={`mode-tab ${mode === 'merge' ? 'active' : ''}`}
            onClick={() => switchMode('merge')}
          >
            {t.sheetModeMerge}
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'split' ? 'active' : ''}`}
            onClick={() => switchMode('split')}
          >
            {t.sheetModeSplit}
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'dedupe' ? 'active' : ''}`}
            onClick={() => switchMode('dedupe')}
          >
            {t.sheetModeDedupe}
          </button>
        </div>
      </header>

      <div className="workbench-grid">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">{t.itemsCount}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="mono-stat">
                {files.length}
                {!isPro ? ` / ${FREE_LIMITS.sheetFiles}` : ''} · {totalRows} {t.sheetRowsLabel}
                {!isPro ? ` (≤${FREE_LIMITS.sheetRows})` : ''}
              </span>
              {files.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    loadIdRef.current += 1;
                    setFiles([]);
                    setDedupeResult(null);
                    setSplitSummary([]);
                  }}
                >
                  {t.clearList}
                </button>
              )}
            </div>
          </div>

          <FileDropzone
            accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            multiple={mode === 'merge'}
            t={t}
            onFilesSelected={handleAddFiles}
          />

          {files.length > 0 && (
            <ul className="file-list">
              {files.map((item) => (
                <li key={item.id} className="file-row">
                  <div className="file-meta">
                    <div className="file-name">{item.name}</div>
                    <div className="file-sub">
                      {formatBytes(item.size)} · {item.rows.length} {t.sheetRowsLabel} ·{' '}
                      {item.columns.length} cols
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-icon"
                    onClick={() => setFiles((prev) => prev.filter((f) => f.id !== item.id))}
                    title={t.remove}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {previewRows.length > 0 && activeColumns.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div className="panel-header" style={{ marginBottom: 6 }}>
                <h3 className="panel-title">{t.sheetPreviewTitle}</h3>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      {activeColumns.map((col) => (
                        <th key={col}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row, idx) => (
                      <tr key={idx}>
                        {activeColumns.map((col) => (
                          <td key={col}>{String(row[col] ?? '')}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {splitSummary.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Group</th>
                      <th>File</th>
                      <th>{t.sheetRowsLabel}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {splitSummary.map((g) => (
                      <tr key={g.fileName}>
                        <td>{g.value}</td>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>{g.fileName}</td>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>{g.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="form-stack">
            {mode === 'merge' && (
              <>
                <div className="field">
                  <label htmlFor="sheet-merge-mode" className="field-label">
                    {t.sheetMergeModeLabel}
                  </label>
                  <select
                    id="sheet-merge-mode"
                    className="select"
                    value={mergeMode}
                    onChange={(e) => setMergeMode(e.target.value as 'stack' | 'multisheet')}
                  >
                    <option value="stack">{t.sheetMergeStack}</option>
                    <option value="multisheet">{t.sheetMergeMulti}</option>
                  </select>
                </div>

                {mergeMode === 'stack' && (
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={addSourceColumn}
                      onChange={(e) => setAddSourceColumn(e.target.checked)}
                    />
                    <span>{t.sheetAddSourceLabel}</span>
                  </label>
                )}
              </>
            )}

            {mode === 'split' && files[0] && (
              <div className="field">
                <label htmlFor="sheet-split-col" className="field-label">
                  {t.sheetSplitColLabel}
                </label>
                <select
                  id="sheet-split-col"
                  className="select"
                  value={splitColumn}
                  onChange={(e) => setSplitColumn(e.target.value)}
                >
                  {files[0].columns.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === 'dedupe' && files[0] && (
              <div className="field">
                <span className="field-label">{t.sheetDedupeColsLabel}</span>
                <div className="chip-grid">
                  {files[0].columns.map((col) => {
                    const selected = dedupeColumns.includes(col);
                    return (
                      <button
                        key={col}
                        type="button"
                        className={`chip-toggle ${selected ? 'selected' : ''}`}
                        onClick={() => toggleDedupeColumn(col)}
                      >
                        {col}
                      </button>
                    );
                  })}
                </div>
                {dedupeColumns.length === 0 && (
                  <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                    {t.sheetDedupeAllHint}
                  </span>
                )}
              </div>
            )}

            {limitExceeded && (
              <div className="banner banner-warn">
                <div>
                  <strong>{t.freeLimitReached}</strong>
                  <div>
                    ({files.length} files, {totalRows} rows)
                  </div>
                </div>
                <button type="button" className="btn btn-sm btn-primary" onClick={onOpenProModal}>
                  {t.unlockProCta}
                </button>
              </div>
            )}

            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={files.length === 0 || busy || limitExceeded}
              onClick={handleRun}
            >
              {busy
                ? t.processing
                : mode === 'merge'
                  ? t.sheetRunMerge
                  : mode === 'split'
                    ? t.sheetRunSplit
                    : t.sheetRunDedupe}
            </button>

            {mode === 'dedupe' && dedupeResult && !limitExceeded && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="banner banner-ok">
                  <span>
                    {t.sheetRemovedLabel}: <strong>{dedupeResult.removedCount}</strong> ·{' '}
                    {dedupeResult.rows.length} {t.sheetRowsLabel}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => exportCleaned('xlsx')}
                  >
                    {t.sheetExportXlsx}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => exportCleaned('csv')}
                  >
                    {t.sheetExportCsv}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => exportCleaned('json')}
                  >
                    {t.sheetExportJson}
                  </button>
                </div>
              </div>
            )}

            {errorMsg && <div className="banner banner-err">{errorMsg}</div>}
          </div>
        </section>
      </div>
    </div>
  );
}
