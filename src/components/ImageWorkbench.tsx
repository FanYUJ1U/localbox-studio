import { useEffect, useRef, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import {
  formatBytes,
  processImageBatch,
  stitchImages,
  type ProcessedImageItem
} from '../engines/imageEngine';
import type { Translations } from '../i18n/translations';
import { triggerBlobDownload } from '../lib/download';
import { FREE_LIMITS } from '../lib/license';
import { FileDropzone } from './FileDropzone';

type ImageMode = 'batch' | 'stitch';
type OutputFormat = 'image/jpeg' | 'image/png' | 'image/webp';

interface ImageWorkbenchProps {
  t: Translations;
  isPro: boolean;
  onOpenProModal: () => void;
}

export function ImageWorkbench({ t, isPro, onOpenProModal }: ImageWorkbenchProps) {
  const [mode, setMode] = useState<ImageMode>('batch');
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<OutputFormat>('image/jpeg');
  const [quality, setQuality] = useState(0.82);
  const [maxWidthInput, setMaxWidthInput] = useState('');
  const [watermarkText, setWatermarkText] = useState('');
  const [watermarkMode, setWatermarkMode] = useState<'tiled' | 'corner'>('tiled');

  const [stitchDirection, setStitchDirection] = useState<'vertical' | 'horizontal'>('vertical');
  const [stitchGap, setStitchGap] = useState(8);
  const [stitchBg, setStitchBg] = useState('#FFFFFF');
  const [stitchMaxWidth, setStitchMaxWidth] = useState(1600);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [batchResult, setBatchResult] = useState<{
    items: ProcessedImageItem[];
    zipBlob: Blob;
    totalOriginalSize: number;
    totalOutputSize: number;
  } | null>(null);

  const prevResultRef = useRef<ProcessedImageItem[]>([]);
  const runIdRef = useRef(0);

  function clearResults() {
    for (const item of prevResultRef.current) {
      URL.revokeObjectURL(item.previewUrl);
    }
    prevResultRef.current = [];
    setBatchResult(null);
  }

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      for (const item of prevResultRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  function handleAddFiles(incoming: File[]) {
    runIdRef.current += 1;
    setBusy(false);
    setErrorMsg(null);
    clearResults();
    setFiles((prev) => [...prev, ...incoming]);
  }

  function removeFile(index: number) {
    runIdRef.current += 1;
    setBusy(false);
    clearResults();
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  }

  const limitExceeded = !isPro && files.length > FREE_LIMITS.imageFiles;

  async function handleRun() {
    if (files.length === 0 || limitExceeded) return;
    const myRunId = ++runIdRef.current;
    setBusy(true);
    setErrorMsg(null);
    clearResults();

    try {
      if (mode === 'batch') {
        const parsedMaxWidth = Number.parseInt(maxWidthInput.trim(), 10);
        const res = await processImageBatch(files, {
          format,
          quality,
          maxWidth: Number.isFinite(parsedMaxWidth) && parsedMaxWidth > 0 ? parsedMaxWidth : undefined,
          keepAspect: true,
          watermarkText: watermarkText.trim() || undefined,
          watermarkMode,
          watermarkColor: '#FFFFFF',
          watermarkOpacity: 0.35
        });
        if (myRunId !== runIdRef.current) {
          for (const item of res.items) {
            URL.revokeObjectURL(item.previewUrl);
          }
          return;
        }
        prevResultRef.current = res.items;
        setBatchResult(res);
      } else {
        const stitched = await stitchImages(files, {
          direction: stitchDirection,
          gap: stitchGap,
          background: stitchBg,
          maxWidth: stitchMaxWidth,
          format: format === 'image/jpeg' ? 'image/jpeg' : 'image/png',
          quality
        });
        if (myRunId !== runIdRef.current) return;
        triggerBlobDownload(stitched.blob, stitched.fileName, stitched.blob.type);
      }
    } catch (err) {
      if (myRunId === runIdRef.current) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      }
    } finally {
      if (myRunId === runIdRef.current) {
        setBusy(false);
      }
    }
  }

  const savedBytes = batchResult
    ? Math.max(0, batchResult.totalOriginalSize - batchResult.totalOutputSize)
    : 0;
  const savedPct =
    batchResult && batchResult.totalOriginalSize > 0
      ? Math.round((savedBytes / batchResult.totalOriginalSize) * 100)
      : 0;

  return (
    <div className="main-area">
      <header className="topbar">
        <div>
          <h1 className="topbar-title">{t.imgTitle}</h1>
          <p className="topbar-desc">{t.imgDesc}</p>
        </div>

        <div className="mode-tabs" role="tablist">
          <button
            type="button"
            className={`mode-tab ${mode === 'batch' ? 'active' : ''}`}
            onClick={() => {
              runIdRef.current += 1;
              setBusy(false);
              setMode('batch');
              clearResults();
            }}
          >
            {t.imgModeBatch}
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'stitch' ? 'active' : ''}`}
            onClick={() => {
              runIdRef.current += 1;
              setBusy(false);
              setMode('stitch');
              clearResults();
            }}
          >
            {t.imgModeStitch}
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
                {!isPro ? ` / ${FREE_LIMITS.imageFiles}` : ''}
              </span>
              {files.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    runIdRef.current += 1;
                    setBusy(false);
                    clearResults();
                    setFiles([]);
                  }}
                >
                  {t.clearList}
                </button>
              )}
            </div>
          </div>

          <FileDropzone accept="image/*" multiple t={t} onFilesSelected={handleAddFiles} />

          {files.length > 0 && (
            <ul className="file-list">
              {files.map((file, idx) => (
                <li key={`${file.name}-${idx}`} className="file-row">
                  <div className="file-meta">
                    <div className="file-name">{file.name}</div>
                    <div className="file-sub">{formatBytes(file.size)}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-icon"
                    onClick={() => removeFile(idx)}
                    title={t.remove}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {batchResult && (
            <div style={{ marginTop: 16 }}>
              <div className="banner banner-ok" style={{ alignItems: 'center' }}>
                <div>
                  <strong>{t.imgSavedLabel}: </strong>
                  <span className="mono-stat">
                    {formatBytes(batchResult.totalOriginalSize)} →{' '}
                    {formatBytes(batchResult.totalOutputSize)} (-{savedPct}%)
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() =>
                    triggerBlobDownload(batchResult.zipBlob, 'LocalBox-Images.zip', 'application/zip')
                  }
                >
                  <Download size={14} />
                  <span>{t.imgDownloadZip}</span>
                </button>
              </div>

              <div className="thumb-grid">
                {batchResult.items.map((item, idx) => (
                  <div key={`${item.outputName}-${idx}`} className="thumb-card">
                    <img src={item.previewUrl} alt={item.outputName} className="thumb-preview" />
                    <div className="file-name" title={item.outputName}>
                      {item.outputName}
                    </div>
                    <div className="file-sub">
                      {item.width}×{item.height} · {formatBytes(item.outputSize)}
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => triggerBlobDownload(item.blob, item.outputName, item.blob.type)}
                    >
                      {t.imgDownloadSingle}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="form-stack">
            <div className="banner banner-info">{t.imgExifNote}</div>

            {mode === 'batch' ? (
              <>
                <div className="field">
                  <label htmlFor="img-format" className="field-label">
                    {t.imgFormatLabel}
                  </label>
                  <select
                    id="img-format"
                    className="select"
                    value={format}
                    onChange={(e) => setFormat(e.target.value as OutputFormat)}
                  >
                    <option value="image/jpeg">JPG (.jpg)</option>
                    <option value="image/webp">WebP (.webp)</option>
                    <option value="image/png">PNG (.png)</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="img-quality" className="field-label">
                    {t.imgQualityLabel}: {Math.round(quality * 100)}%
                  </label>
                  <input
                    id="img-quality"
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                  />
                </div>

                <div className="field">
                  <label htmlFor="img-maxw" className="field-label">
                    {t.imgMaxWidthLabel}
                  </label>
                  <input
                    id="img-maxw"
                    type="number"
                    min={64}
                    className="input"
                    placeholder={t.imgMaxWidthPlaceholder}
                    value={maxWidthInput}
                    onChange={(e) => setMaxWidthInput(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="img-wm" className="field-label">
                    {t.imgWatermarkLabel}
                  </label>
                  <input
                    id="img-wm"
                    type="text"
                    className="input"
                    placeholder={t.imgWatermarkPlaceholder}
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                  />
                </div>

                {watermarkText.trim() && (
                  <div className="field">
                    <label htmlFor="img-wm-mode" className="field-label">
                      {t.imgWatermarkModeLabel}
                    </label>
                    <select
                      id="img-wm-mode"
                      className="select"
                      value={watermarkMode}
                      onChange={(e) => setWatermarkMode(e.target.value as 'tiled' | 'corner')}
                    >
                      <option value="tiled">{t.imgWatermarkTiled}</option>
                      <option value="corner">{t.imgWatermarkCorner}</option>
                    </select>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="stitch-dir" className="field-label">
                    {t.imgStitchDirLabel}
                  </label>
                  <select
                    id="stitch-dir"
                    className="select"
                    value={stitchDirection}
                    onChange={(e) => setStitchDirection(e.target.value as 'vertical' | 'horizontal')}
                  >
                    <option value="vertical">{t.imgStitchVertical}</option>
                    <option value="horizontal">{t.imgStitchHorizontal}</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="stitch-gap" className="field-label">
                    {t.imgStitchGapLabel}
                  </label>
                  <input
                    id="stitch-gap"
                    type="number"
                    min={0}
                    max={200}
                    className="input"
                    value={stitchGap}
                    onChange={(e) => setStitchGap(Number(e.target.value))}
                  />
                </div>

                <div className="field">
                  <label htmlFor="stitch-maxw" className="field-label">
                    {t.imgMaxWidthLabel}
                  </label>
                  <input
                    id="stitch-maxw"
                    type="number"
                    min={320}
                    className="input"
                    value={stitchMaxWidth}
                    onChange={(e) => setStitchMaxWidth(Number(e.target.value) || 1600)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="stitch-bg" className="field-label">
                    {t.imgStitchBgLabel}
                  </label>
                  <input
                    id="stitch-bg"
                    type="color"
                    className="input"
                    style={{ height: 38, padding: 3 }}
                    value={stitchBg}
                    onChange={(e) => setStitchBg(e.target.value)}
                  />
                </div>
              </>
            )}

            {limitExceeded && (
              <div className="banner banner-warn">
                <div>
                  <strong>{t.freeLimitReached}</strong>
                  <div>({files.length} &gt; {FREE_LIMITS.imageFiles})</div>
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
              {busy ? t.processing : mode === 'batch' ? t.imgRunBatch : t.imgRunStitch}
            </button>

            {errorMsg && <div className="banner banner-err">{errorMsg}</div>}
          </div>
        </section>
      </div>
    </div>
  );
}
