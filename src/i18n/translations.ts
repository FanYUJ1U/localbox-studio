export type Locale = 'zh' | 'en';

export interface Translations {
  brandName: string;
  brandSub: string;
  privacyBadge: string;
  privacyDetail: string;
  navPdf: string;
  navImage: string;
  navSheet: string;
  planFree: string;
  planPro: string;
  planOfflinePro: string;
  activateBtn: string;
  manageProBtn: string;
  langToggle: string;
  // Common
  dropHint: string;
  dropAction: string;
  clearList: string;
  moveUp: string;
  moveDown: string;
  remove: string;
  processing: string;
  downloadResult: string;
  freeLimitReached: string;
  unlockProCta: string;
  itemsCount: string;
  noFilesYet: string;
  // PDF Workbench
  pdfTitle: string;
  pdfDesc: string;
  pdfModeMerge: string;
  pdfModeSplit: string;
  pdfModeImgToPdf: string;
  pdfModeWatermark: string;
  pdfPagesUnit: string;
  pdfRangeLabel: string;
  pdfRangePlaceholder: string;
  pdfWatermarkTextLabel: string;
  pdfWatermarkTextDefault: string;
  pdfWatermarkOpacityLabel: string;
  pdfWatermarkScaleLabel: string;
  pdfWatermarkTiledLabel: string;
  pdfRunMerge: string;
  pdfRunSplit: string;
  pdfRunImgToPdf: string;
  pdfRunWatermark: string;
  pdfSuccess: string;
  // Image Workbench
  imgTitle: string;
  imgDesc: string;
  imgModeBatch: string;
  imgModeStitch: string;
  imgFormatLabel: string;
  imgQualityLabel: string;
  imgMaxWidthLabel: string;
  imgMaxWidthPlaceholder: string;
  imgWatermarkLabel: string;
  imgWatermarkPlaceholder: string;
  imgWatermarkModeLabel: string;
  imgWatermarkTiled: string;
  imgWatermarkCorner: string;
  imgExifNote: string;
  imgRunBatch: string;
  imgRunStitch: string;
  imgDownloadZip: string;
  imgDownloadSingle: string;
  imgSavedLabel: string;
  imgStitchDirLabel: string;
  imgStitchVertical: string;
  imgStitchHorizontal: string;
  imgStitchGapLabel: string;
  imgStitchBgLabel: string;
  // Sheet Workbench
  sheetTitle: string;
  sheetDesc: string;
  sheetModeMerge: string;
  sheetModeSplit: string;
  sheetModeDedupe: string;
  sheetMergeModeLabel: string;
  sheetMergeStack: string;
  sheetMergeMulti: string;
  sheetAddSourceLabel: string;
  sheetSplitColLabel: string;
  sheetDedupeColsLabel: string;
  sheetDedupeAllHint: string;
  sheetRunMerge: string;
  sheetRunSplit: string;
  sheetRunDedupe: string;
  sheetExportXlsx: string;
  sheetExportCsv: string;
  sheetExportJson: string;
  sheetPreviewTitle: string;
  sheetRowsLabel: string;
  sheetRemovedLabel: string;
  // Pro Modal
  proModalTitle: string;
  proModalSubtitle: string;
  proCompareFeature: string;
  proCompareFree: string;
  proComparePro: string;
  proRowPdf: string;
  proRowPdfFree: string;
  proRowPdfPro: string;
  proRowImg: string;
  proRowImgFree: string;
  proRowImgPro: string;
  proRowSheet: string;
  proRowSheetFree: string;
  proRowSheetPro: string;
  proRowOffline: string;
  proRowOfflineFree: string;
  proRowOfflinePro: string;
  proKeyLabel: string;
  proKeyPlaceholder: string;
  proActivateSubmit: string;
  proDeactivate: string;
  proInvalidKey: string;
  proStorageError: string;
  proActiveBanner: string;
  proBuyerLabel: string;
  proCustomTitle: string;
  close: string;
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  zh: {
    brandName: '本地方盒',
    brandSub: 'LocalBox Studio',
    privacyBadge: '100% 纯本地运行',
    privacyDetail: '文件全程在您的浏览器内存中处理，绝不上传任何服务器，断网也能正常使用。',
    navPdf: 'PDF 批处理工坊',
    navImage: '图片压缩与拼图',
    navSheet: 'Excel / CSV 清洗',
    planFree: '免费体验版',
    planPro: 'Pro 永久版已激活',
    planOfflinePro: '离线买断 Pro 版',
    activateBtn: '激活 Pro / 获取离线包',
    manageProBtn: '查看授权与定制服务',
    langToggle: 'EN',
    dropHint: '拖拽文件到此处，或点击下方按钮选择文件',
    dropAction: '选择文件',
    clearList: '清空列表',
    moveUp: '上移',
    moveDown: '下移',
    remove: '移除',
    processing: '正在本地处理...',
    downloadResult: '导出并下载结果',
    freeLimitReached: '已触发免费体验版单次额度限制',
    unlockProCta: '解锁 Pro 无限批量处理',
    itemsCount: '已载入文件',
    noFilesYet: '暂未添加文件，支持直接拖拽文件到左侧区域',

    pdfTitle: 'PDF 批处理工坊',
    pdfDesc: '合并多份 PDF、按页码拆分提取、图片一键合成 PDF、防盗中文斜纹水印',
    pdfModeMerge: '合并 PDF',
    pdfModeSplit: '拆分 / 提取页',
    pdfModeImgToPdf: '图片转 PDF',
    pdfModeWatermark: '批量防盗水印',
    pdfPagesUnit: '页',
    pdfRangeLabel: '提取页码范围（例如 1-3, 5, 8-10）',
    pdfRangePlaceholder: '1-3, 5',
    pdfWatermarkTextLabel: '水印文字（支持中英文）',
    pdfWatermarkTextDefault: '仅限内部审核 · 严禁外传',
    pdfWatermarkOpacityLabel: '水印透明度',
    pdfWatermarkScaleLabel: '水印密度与缩放',
    pdfWatermarkTiledLabel: '全页斜纹平铺（取消则单枚居中）',
    pdfRunMerge: '开始合并并导出 PDF',
    pdfRunSplit: '提取指定页并导出',
    pdfRunImgToPdf: '合成为单个 PDF 并导出',
    pdfRunWatermark: '添加水印并导出 PDF',
    pdfSuccess: '处理完成，已生成下载文件：',

    imgTitle: '图片压缩 · 转换 · 拼长图',
    imgDesc: '自动抹除 EXIF 拍摄隐私、批量瘦身转 JPG/WebP/PNG、防盗水印、高清长图拼接',
    imgModeBatch: '批量压缩 / 转格式 / 水印',
    imgModeStitch: '批量拼长图',
    imgFormatLabel: '输出格式',
    imgQualityLabel: '压缩质量（PNG 为无损）',
    imgMaxWidthLabel: '最大宽度像素（留空不缩放）',
    imgMaxWidthPlaceholder: '例如 1920',
    imgWatermarkLabel: '水印文字（可选，留空不加水印）',
    imgWatermarkPlaceholder: '例如：小红书 @你的账号',
    imgWatermarkModeLabel: '水印布局',
    imgWatermarkTiled: '斜纹平铺',
    imgWatermarkCorner: '右下角角标',
    imgExifNote: '安全提示：Canvas 重绘会自动剥离 GPS 定位、相机型号等 EXIF 隐私元数据。',
    imgRunBatch: '开始批量处理',
    imgRunStitch: '一键拼接长图并导出',
    imgDownloadZip: '打包下载全部 (ZIP)',
    imgDownloadSingle: '下载',
    imgSavedLabel: '共节省体积',
    imgStitchDirLabel: '拼接方向',
    imgStitchVertical: '纵向竖拼',
    imgStitchHorizontal: '横向横拼',
    imgStitchGapLabel: '图片间距 (px)',
    imgStitchBgLabel: '背景填充色',

    sheetTitle: 'Excel / CSV 表格清洗工坊',
    sheetDesc: '百份表格秒级合并、按列一键拆成多表 ZIP、智能去重、UTF-8 BOM 防乱码导出',
    sheetModeMerge: '多表合并',
    sheetModeSplit: '按字段智能拆表',
    sheetModeDedupe: '数据去重与格式转换',
    sheetMergeModeLabel: '合并模式',
    sheetMergeStack: '纵向堆叠为一张总表',
    sheetMergeMulti: '保留各文件为独立 Sheet',
    sheetAddSourceLabel: '追加 _source_file 来源文件名列',
    sheetSplitColLabel: '选择用于拆分文件的字段列',
    sheetDedupeColsLabel: '选择用于判重的字段（不选则按整行完全一致判重）',
    sheetDedupeAllHint: '当前未勾选特定列：将按整行内容完全一致去重。',
    sheetRunMerge: '合并并下载 .xlsx',
    sheetRunSplit: '按列拆分并下载 ZIP',
    sheetRunDedupe: '执行去重清洗',
    sheetExportXlsx: '导出 .xlsx',
    sheetExportCsv: '导出 CSV (防乱码 BOM)',
    sheetExportJson: '导出 .json',
    sheetPreviewTitle: '数据预览（前 10 行）',
    sheetRowsLabel: '总行数',
    sheetRemovedLabel: '已剔除重复行',

    proModalTitle: '激活 LocalBox Pro 永久版',
    proModalSubtitle: '一次买断，无订阅扣费，支持单文件纯离线版及全部批量上限解锁',
    proCompareFeature: '功能权益',
    proCompareFree: '免费体验版',
    proComparePro: 'Pro 永久买断版',
    proRowPdf: 'PDF 单次处理数量',
    proRowPdfFree: '最多 2 份 / 每次',
    proRowPdfPro: '无限制批量合并与加水印',
    proRowImg: '图片单次批处理张数',
    proRowImgFree: '最多 3 张 / 每次（含 ZIP 打包）',
    proRowImgPro: '无限制批量压缩 · 拼长图 · ZIP 打包',
    proRowSheet: '表格合并与行数上限',
    proRowSheetFree: '最多 2 份 / 500 行',
    proRowSheetPro: '无限制多表合并 · 按列拆包',
    proRowOffline: '双击即用单文件离线包',
    proRowOfflineFree: '需联网或受限体验',
    proRowOfflinePro: '完整离线 HTML · 永不过期',
    proKeyLabel: '输入激活码（格式 LBOX-...）',
    proKeyPlaceholder: '粘贴您的 LBOX- 激活码',
    proActivateSubmit: '立即离线验签激活',
    proDeactivate: '清除当前授权',
    proInvalidKey: '激活码无效或格式错误，请核对后重试。',
    proStorageError: '浏览器禁止写入本地存储（可能处于无痕模式或受限环境），无法保存授权状态。',
    proActiveBanner: '当前设备已完成离线数字签名验证，全部 Pro 功能已解锁。',
    proBuyerLabel: '授权归属',
    proCustomTitle: '需要企业定制或批量自动化脚本？',
    close: '关闭'
  },
  en: {
    brandName: 'LocalBox Studio',
    brandSub: 'Offline Document Suite',
    privacyBadge: '100% Local Processing',
    privacyDetail: 'Every byte stays inside your browser memory. Zero server uploads, works completely offline.',
    navPdf: 'PDF Workbench',
    navImage: 'Image & Stitch',
    navSheet: 'Excel / CSV Cleaner',
    planFree: 'Free Trial',
    planPro: 'Pro Activated',
    planOfflinePro: 'Offline Pro Edition',
    activateBtn: 'Unlock Pro / Offline',
    manageProBtn: 'License & Custom Work',
    langToggle: '中文',
    dropHint: 'Drag & drop files here, or click below to browse',
    dropAction: 'Select Files',
    clearList: 'Clear',
    moveUp: 'Up',
    moveDown: 'Down',
    remove: 'Remove',
    processing: 'Processing locally...',
    downloadResult: 'Export & Download',
    freeLimitReached: 'Free edition batch limit reached',
    unlockProCta: 'Unlock Unlimited Pro',
    itemsCount: 'Loaded files',
    noFilesYet: 'No files loaded yet. Drop files into the dropzone to begin.',

    pdfTitle: 'PDF Workbench',
    pdfDesc: 'Merge PDFs, extract page ranges, convert images to PDF, and stamp CJK/English watermarks.',
    pdfModeMerge: 'Merge PDFs',
    pdfModeSplit: 'Split / Extract',
    pdfModeImgToPdf: 'Images to PDF',
    pdfModeWatermark: 'Watermark PDF',
    pdfPagesUnit: 'pages',
    pdfRangeLabel: 'Page range expression (e.g. 1-3, 5, 8-10)',
    pdfRangePlaceholder: '1-3, 5',
    pdfWatermarkTextLabel: 'Watermark text (CJK & English supported)',
    pdfWatermarkTextDefault: 'CONFIDENTIAL · INTERNAL USE ONLY',
    pdfWatermarkOpacityLabel: 'Opacity',
    pdfWatermarkScaleLabel: 'Scale & Density',
    pdfWatermarkTiledLabel: 'Tile diagonally across page (uncheck for centered stamp)',
    pdfRunMerge: 'Merge & Download PDF',
    pdfRunSplit: 'Extract Pages & Download',
    pdfRunImgToPdf: 'Build PDF from Images',
    pdfRunWatermark: 'Apply Watermark & Download',
    pdfSuccess: 'Completed locally. Downloaded:',

    imgTitle: 'Image Batch Compressor & Stitcher',
    imgDesc: 'Strip EXIF metadata automatically, batch convert JPG/WebP/PNG, watermark, and stitch long images.',
    imgModeBatch: 'Batch Compress / Convert',
    imgModeStitch: 'Stitch Long Image',
    imgFormatLabel: 'Output Format',
    imgQualityLabel: 'Quality (lossless for PNG)',
    imgMaxWidthLabel: 'Max Width px (optional)',
    imgMaxWidthPlaceholder: 'e.g. 1920',
    imgWatermarkLabel: 'Watermark Text (optional)',
    imgWatermarkPlaceholder: 'e.g. @LocalBoxStudio',
    imgWatermarkModeLabel: 'Watermark Layout',
    imgWatermarkTiled: 'Tiled Diagonal',
    imgWatermarkCorner: 'Bottom-Right Corner',
    imgExifNote: 'Privacy: Canvas re-encoding strips GPS coordinates and camera EXIF metadata.',
    imgRunBatch: 'Process Batch',
    imgRunStitch: 'Stitch & Export Image',
    imgDownloadZip: 'Download All (ZIP)',
    imgDownloadSingle: 'Save',
    imgSavedLabel: 'Space Saved',
    imgStitchDirLabel: 'Direction',
    imgStitchVertical: 'Vertical Stack',
    imgStitchHorizontal: 'Horizontal Strip',
    imgStitchGapLabel: 'Gap (px)',
    imgStitchBgLabel: 'Background Color',

    sheetTitle: 'Excel / CSV Cleaner',
    sheetDesc: 'Stack dozens of sheets, split by column into a ZIP archive, deduplicate, and export UTF-8 BOM CSV.',
    sheetModeMerge: 'Merge Tables',
    sheetModeSplit: 'Split by Column',
    sheetModeDedupe: 'Deduplicate & Convert',
    sheetMergeModeLabel: 'Merge Strategy',
    sheetMergeStack: 'Stack into one combined sheet',
    sheetMergeMulti: 'Keep each file as a separate sheet',
    sheetAddSourceLabel: 'Append _source_file origin column',
    sheetSplitColLabel: 'Column to split files by',
    sheetDedupeColsLabel: 'Key columns for deduplication (leave empty to match entire row)',
    sheetDedupeAllHint: 'No key columns selected: exact full-row duplicates will be removed.',
    sheetRunMerge: 'Merge & Export .xlsx',
    sheetRunSplit: 'Split & Download ZIP',
    sheetRunDedupe: 'Run Deduplication',
    sheetExportXlsx: 'Export .xlsx',
    sheetExportCsv: 'Export CSV (UTF-8 BOM)',
    sheetExportJson: 'Export .json',
    sheetPreviewTitle: 'Data Preview (first 10 rows)',
    sheetRowsLabel: 'Rows',
    sheetRemovedLabel: 'Duplicates removed',

    proModalTitle: 'Activate LocalBox Pro',
    proModalSubtitle: 'One-time purchase. Offline cryptographic license verification with no tracking.',
    proCompareFeature: 'Capability',
    proCompareFree: 'Free Trial',
    proComparePro: 'Pro Lifetime',
    proRowPdf: 'PDF batch size',
    proRowPdfFree: 'Up to 2 files / run',
    proRowPdfPro: 'Unlimited files',
    proRowImg: 'Image batch size',
    proRowImgFree: 'Up to 3 images / run (ZIP included)',
    proRowImgPro: 'Unlimited batch & stitch + ZIP export',
    proRowSheet: 'Spreadsheet rows & files',
    proRowSheetFree: 'Up to 2 files / 500 rows',
    proRowSheetPro: 'Unlimited stacking & splitting',
    proRowOffline: 'Single-file offline HTML',
    proRowOfflineFree: 'Demo limits apply',
    proRowOfflinePro: 'Pre-unlocked standalone HTML',
    proKeyLabel: 'License Key (LBOX-...)',
    proKeyPlaceholder: 'Paste your LBOX- license key',
    proActivateSubmit: 'Verify & Activate Offline',
    proDeactivate: 'Remove License',
    proInvalidKey: 'Invalid or corrupted license key. Please double check.',
    proStorageError: 'Browser blocked local storage access; unable to persist license state.',
    proActiveBanner: 'Offline Ed25519 signature verified. All Pro capabilities are unlocked.',
    proBuyerLabel: 'Licensed to',
    proCustomTitle: 'Need custom automation or white-label delivery?',
    close: 'Close'
  }
};
