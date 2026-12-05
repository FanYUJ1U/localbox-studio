import { useState } from 'react';
import { CheckCircle2, KeyRound, X } from 'lucide-react';
import { SELLER_CONFIG } from '../config/seller';
import type { Locale, Translations } from '../i18n/translations';
import {
  clearStoredLicense,
  saveStoredLicense,
  verifyLicenseKey,
  type LicenseStatus
} from '../lib/license';

interface ProModalProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  t: Translations;
  licenseStatus: LicenseStatus;
  onLicenseChange: () => void;
}

export function ProModal({
  open,
  onClose,
  locale,
  t,
  licenseStatus,
  onLicenseChange
}: ProModalProps) {
  const [inputKey, setInputKey] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    const res = verifyLicenseKey(inputKey);
    if (!res.valid) {
      setErrorMsg(t.proInvalidKey);
      return;
    }
    if (!saveStoredLicense(inputKey.trim())) {
      setErrorMsg(t.proStorageError);
      return;
    }
    setErrorMsg(null);
    setInputKey('');
    onLicenseChange();
  }

  function handleDeactivate() {
    if (!clearStoredLicense()) {
      setErrorMsg(t.proStorageError);
      return;
    }
    setErrorMsg(null);
    onLicenseChange();
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pro-modal-title">
      <div className="modal-card">
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 id="pro-modal-title" style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
              {t.proModalTitle}
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              {t.proModalSubtitle}
            </p>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label={t.close}>
            <X size={16} />
          </button>
        </div>

        <table className="compare-table">
          <thead>
            <tr>
              <th>{t.proCompareFeature}</th>
              <th>{t.proCompareFree}</th>
              <th>{t.proComparePro}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{t.proRowPdf}</td>
              <td>{t.proRowPdfFree}</td>
              <td><strong>{t.proRowPdfPro}</strong></td>
            </tr>
            <tr>
              <td>{t.proRowImg}</td>
              <td>{t.proRowImgFree}</td>
              <td><strong>{t.proRowImgPro}</strong></td>
            </tr>
            <tr>
              <td>{t.proRowSheet}</td>
              <td>{t.proRowSheetFree}</td>
              <td><strong>{t.proRowSheetPro}</strong></td>
            </tr>
            <tr>
              <td>{t.proRowOffline}</td>
              <td>{t.proRowOfflineFree}</td>
              <td><strong>{t.proRowOfflinePro}</strong></td>
            </tr>
          </tbody>
        </table>

        {licenseStatus.active ? (
          <div className="banner banner-ok">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <CheckCircle2 size={16} />
                <span>{t.proActiveBanner}</span>
              </div>
              {licenseStatus.payload && (
                <div className="mono-stat">
                  {t.proBuyerLabel}: {licenseStatus.payload.buyer} ({licenseStatus.payload.id})
                </div>
              )}
            </div>
            {!licenseStatus.preset && (
              <button type="button" className="btn btn-sm" onClick={handleDeactivate}>
                {t.proDeactivate}
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={handleActivate} className="form-stack">
            <div className="field">
              <label htmlFor="license-input" className="field-label">
                {t.proKeyLabel}
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="license-input"
                  type="text"
                  className="input"
                  style={{ fontFamily: 'var(--font-mono)' }}
                  placeholder={t.proKeyPlaceholder}
                  value={inputKey}
                  onChange={(e) => setInputKey(e.target.value)}
                />
                <button type="submit" className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
                  <KeyRound size={15} />
                  <span>{t.proActivateSubmit}</span>
                </button>
              </div>
            </div>
            {errorMsg && <div className="banner banner-err">{errorMsg}</div>}
          </form>
        )}

        <div className="banner banner-info" style={{ flexDirection: 'column', gap: 4 }}>
          <strong>{t.proCustomTitle}</strong>
          <span>{locale === 'zh' ? SELLER_CONFIG.xianyuNoteZh : SELLER_CONFIG.xianyuNoteEn}</span>
          <span>{locale === 'zh' ? SELLER_CONFIG.customServiceDescZh : SELLER_CONFIG.customServiceDescEn}</span>
          <span className="mono-stat">
            {locale === 'zh' ? SELLER_CONFIG.contactPlaceholderZh : SELLER_CONFIG.contactPlaceholderEn}
          </span>
        </div>
      </div>
    </div>
  );
}
