# LocalBox Studio · 本地方盒

> 100% client-side offline document, image, and spreadsheet batch workbench. Zero server uploads. Works offline even via `file://`.

**Live Web Demo**: https://fanyuj1u.github.io/localbox-studio/

---

## Features / 核心功能

- **PDF Workbench（PDF 批处理工坊）**
  - Merge multiple PDFs with drag-and-drop ordering
  - Extract / split exact page ranges (`1-3, 5, 8-10`)
  - Convert PNG / JPEG / WebP images into a single PDF
  - Stamp diagonal tiled or centered CJK & English anti-theft watermarks
- **Image Batch & Stitcher（图片压缩 · 转格式 · 拼长图）**
  - Batch compress and convert between JPG / WebP / PNG
  - Automatic EXIF metadata stripping (GPS & camera info removed via Canvas re-encoding)
  - Optional tiled or corner watermarks + one-click ZIP export
  - Vertical or horizontal long-image stitching
- **Excel / CSV Cleaner（表格清洗工坊）**
  - Stack multiple `.xlsx` / `.xls` / `.csv` files or merge into multi-sheet workbooks
  - Split one master table into multiple `.xlsx` workbooks by column value (packed as ZIP)
  - Deduplicate rows by selected key columns or full row signature
  - Export `.xlsx`, UTF-8 BOM `.csv` (zero mojibake in Windows Excel), and `.json`

## Privacy & Architecture / 隐私与技术架构

- **100% Local Execution**: Every file is processed strictly in browser memory (`pdf-lib`, `xlsx`, `jszip`, HTML5 Canvas). No backend, no telemetry, no file uploads.
- **Offline Licensing**: Ed25519 signature verification (`@noble/curves`) works without `crypto.subtle`, supporting both web hosting and standalone `file://` HTML bundles.

## Development

```bash
pnpm install
pnpm test
pnpm build
pnpm build:offline-demo
pnpm build:offline-pro
```
