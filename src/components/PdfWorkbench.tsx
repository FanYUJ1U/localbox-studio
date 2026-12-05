import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { formatBytes } from '../engines/imageEngine';
import {
  imagesToPdf,
  inspectPdf,
  mergePdfs,
  renderWatermarkTilePng,
  splitPdf,
  watermarkPdfWithPng
} from '../engines/pdfEngine';
import type { Translations } from '../i18n/translations';
import { triggerBlobDownload } from '../lib/download';
import { FREE_LIMITS } from '../lib/license';
import { FileDropzone } from './FileDropzone';

type PdfMode = 'merge' | 'split' | 'img2pdf' | 'watermark';

interface LoadedFileItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  bytes: Uint8Array;
  pageCount?: number;
}

interface PdfWorkbenchProps {
  t: Translations;
  isPro: boolean;
  onOpenProModal: () => void;
}

export function PdfWorkbench({ t, isPro, onOpenProModal }: PdfWorkbenchProps) {
  const [mode, setMode] = useState<PdfMode>('merge');
  const [files, setFiles] = useState<LoadedFileItem[]>([]);
  const [rangeExpr, setRangeExpr] = useState('1');
  const [watermarkText, setWatermarkText] = useState('');
  const [opacity, setOpacity] = useState(0.22);
  const [scale, setScale] = useState(0.75);
  const [tiled, setTiled] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const loadIdRef = useRef(0);

  function switchMode(nextMode: PdfMode) {
    loadIdRef.current += 1;
    setMode(nextMode);
    setFiles([]);
    setStatusMsg(null);
  }

  async function handleAddFiles(incoming: File[]) {
    const myLoadId = ++loadIdRef.current;
    setStatusMsg(null);
    const loaded: LoadedFileItem[] = [];

    for (const file of incoming) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let pageCount: number | undefined;
        if (mode !== 'img2pdf') {
          const info = await inspectPdf(bytes);
          pageCount = info.pageCount;
        }
        loaded.push({
          id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          size: file.size,
          mimeType: file.type || (file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg'),
          bytes,
          pageCount
        });
      } catch (err) {
        if (myLoadId === loadIdRef.current) {
          const reason = err instanceof Error ? err.message : String(err);
          setStatusMsg({ kind: 'err', text: `${file.name}: ${reason}` });
        }
      }
    }

    if (myLoadId !== loadIdRef.current || loaded.length === 0) return;

    if (mode === 'split' || mode === 'watermark') {
      setFiles(loaded.slice(0, 1));
    } else {
      setFiles((prev) => [...prev, ...loaded]);
    }
  }

  function moveItem(index: number, delta: -1 | 1) {
    setFiles((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  }

  function removeItem(id: string) {
    setFiles((prev) => prev.filter((item) => item.id !== id));
  }

  const limitExceeded =
    !isPro && (mode === 'merge' || mode === 'img2pdf') && files.length > FREE_LIMITS.pdfFiles;

  async function handleRun() {
    if (files.length === 0 || limitExceeded) return;
    setBusy(true);
    setStatusMsg(null);

    try {
      let outBytes: Uint8Array;
      let outName: string;

      if (mode === 'merge') {
        outBytes = await mergePdfs(files.map((f) => ({ name: f.name, bytes: f.bytes })));
        outName = 'LocalBox-Merged.pdf';
      } else if (mode === 'split') {
        outBytes = await splitPdf(files[0].bytes, rangeExpr);
        const base = files[0].name.replace(/\.pdf$/i, '');
        outName = `${base}-extracted.pdf`;
      } else if (mode === 'img2pdf') {
        outBytes = await imagesToPdf(
          files.map((f) => ({ name: f.name, bytes: f.bytes, mimeType: f.mimeType }))
        );
        outName = 'LocalBox-Images.pdf';
      } else {
        const wmText = watermarkText.trim() || t.pdfWatermarkTextDefault;
        const tilePng = await renderWatermarkTilePng(wmText, {
          color: '#1E293B',
          fontSize: 28,
          angleDeg: -28
        });
        outBytes = await watermarkPdfWithPng(files[0].bytes, tilePng, {
          opacity,
          scale,
          tiled
        });
        const base = files[0].name.replace(/\.pdf$/i, '');
        outName = `${base}-watermarked.pdf`;
      }

      triggerBlobDownload(outBytes, outName, 'application/pdf');
      setStatusMsg({ kind: 'ok', text: `${t.pdfSuccess} ${outName}` });
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : String(err)
      });
    } finally {
      setBusy(false);
    }
  }

  const accept = mode === 'img2pdf' ? 'image/png,image/jpeg,image/webp' : '.pdf,application/pdf';
  const multiple = mode === 'merge' || mode === 'img2pdf';

  const runButtonLabel =
    mode === 'merge'
      ? t.pdfRunMerge
      : mode === 'split'
        ? t.pdfRunSplit
        : mode === 'img2pdf'
          ? t.pdfRunImgToPdf
          : t.pdfRunWatermark;

  return (
    <div className="main-area">
      <header className="topbar">
        <div>
          <h1 className="topbar-title">{t.pdfTitle}</h1>
          <p className="topbar-desc">{t.pdfDesc}</p>
        </div>

        <div className="mode-tabs" role="tablist">
          <button
            type="button"
            className={`mode-tab ${mode === 'merge' ? 'active' : ''}`}
            onClick={() => switchMode('merge')}
          >
            {t.pdfModeMerge}
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'split' ? 'active' : ''}`}
            onClick={() => switchMode('split')}
          >
            {t.pdfModeSplit}
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'img2pdf' ? 'active' : ''}`}
            onClick={() => switchMode('img2pdf')}
          >
            {t.pdfModeImgToPdf}
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'watermark' ? 'active' : ''}`}
            onClick={() => switchMode('watermark')}
          >
            {t.pdfModeWatermark}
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
                {!isPro && (mode === 'merge' || mode === 'img2pdf') ? ` / ${FREE_LIMITS.pdfFiles}` : ''}
              </span>
              {files.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    loadIdRef.current += 1;
                    setFiles([]);
                  }}
                >
                  {t.clearList}
                </button>
              )}
            </div>
          </div>

          <FileDropzone accept={accept} multiple={multiple} t={t} onFilesSelected={handleAddFiles} />

          {files.length === 0 ? (
            <p className="dropzone-hint" style={{ marginTop: 14, textAlign: 'center' }}>
              {t.noFilesYet}
            </p>
          ) : (
            <ul className="file-list">
              {files.map((item, idx) => (
                <li key={item.id} className="file-row">
                  <div className="file-meta">
                    <div className="file-name">{item.name}</div>
                    <div className="file-sub">
                      {formatBytes(item.size)}
                      {item.pageCount !== undefined ? ` · ${item.pageCount} ${t.pdfPagesUnit}` : ''}
                    </div>
                  </div>
                  <div className="file-actions">
                    {multiple && (
                      <>
                        <button
                          type="button"
                          className="btn btn-icon"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          title={t.moveUp}
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon"
                          disabled={idx === files.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          title={t.moveDown}
                        >
                          <ArrowDown size={14} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="btn btn-icon"
                      onClick={() => removeItem(item.id)}
                      title={t.remove}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="form-stack">
            {mode === 'split' && (
              <div className="field">
                <label htmlFor="pdf-range" className="field-label">
                  {t.pdfRangeLabel}
                </label>
                <input
                  id="pdf-range"
                  type="text"
                  className="input"
                  style={{ fontFamily: 'var(--font-mono)' }}
                  placeholder={t.pdfRangePlaceholder}
                  value={rangeExpr}
                  onChange={(e) => setRangeExpr(e.target.value)}
                />
              </div>
            )}

            {mode === 'watermark' && (
              <>
                <div className="field">
                  <label htmlFor="pdf-wm-text" className="field-label">
                    {t.pdfWatermarkTextLabel}
                  </label>
                  <input
                    id="pdf-wm-text"
                    type="text"
                    className="input"
                    placeholder={t.pdfWatermarkTextDefault}
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pdf-wm-opacity" className="field-label">
                    {t.pdfWatermarkOpacityLabel}: {Math.round(opacity * 100)}%
                  </label>
                  <input
                    id="pdf-wm-opacity"
                    type="range"
                    min={0.08}
                    max={0.75}
                    step={0.02}
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pdf-wm-scale" className="field-label">
                    {t.pdfWatermarkScaleLabel}: {scale.toFixed(2)}x
                  </label>
                  <input
                    id="pdf-wm-scale"
                    type="range"
                    min={0.35}
                    max={1.4}
                    step={0.05}
                    value={scale}
                    onChange={(e) => setScale(Number(e.target.value))}
                  />
                </div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={tiled}
                    onChange={(e) => setTiled(e.target.checked)}
                  />
                  <span>{t.pdfWatermarkTiledLabel}</span>
                </label>
              </>
            )}

            {limitExceeded && (
              <div className="banner banner-warn">
                <div>
                  <strong>{t.freeLimitReached}</strong>
                  <div>({files.length} &gt; {FREE_LIMITS.pdfFiles})</div>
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
              {busy ? t.processing : runButtonLabel}
            </button>

            {statusMsg && (
              <div className={`banner ${statusMsg.kind === 'ok' ? 'banner-ok' : 'banner-err'}`}>
                <span>{statusMsg.text}</span>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
