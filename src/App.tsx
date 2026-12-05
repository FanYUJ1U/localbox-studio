import { useState } from 'react';
import { ImageWorkbench } from './components/ImageWorkbench';
import { PdfWorkbench } from './components/PdfWorkbench';
import { ProModal } from './components/ProModal';
import { SheetWorkbench } from './components/SheetWorkbench';
import { Sidebar, type ActiveTab } from './components/Sidebar';
import { TRANSLATIONS, type Locale } from './i18n/translations';
import { getLicenseStatus } from './lib/license';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('pdf');
  const [locale, setLocale] = useState<Locale>('zh');
  const [licenseStatus, setLicenseStatus] = useState(() => getLicenseStatus());
  const [proModalOpen, setProModalOpen] = useState(false);

  const t = TRANSLATIONS[locale];

  function refreshLicense() {
    setLicenseStatus(getLicenseStatus());
  }

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        locale={locale}
        onToggleLocale={() => setLocale((prev) => (prev === 'zh' ? 'en' : 'zh'))}
        t={t}
        licenseStatus={licenseStatus}
        onOpenProModal={() => setProModalOpen(true)}
      />

      {activeTab === 'pdf' && (
        <PdfWorkbench
          t={t}
          isPro={licenseStatus.active}
          onOpenProModal={() => setProModalOpen(true)}
        />
      )}
      {activeTab === 'image' && (
        <ImageWorkbench
          t={t}
          isPro={licenseStatus.active}
          onOpenProModal={() => setProModalOpen(true)}
        />
      )}
      {activeTab === 'sheet' && (
        <SheetWorkbench
          t={t}
          isPro={licenseStatus.active}
          onOpenProModal={() => setProModalOpen(true)}
        />
      )}

      <ProModal
        open={proModalOpen}
        onClose={() => setProModalOpen(false)}
        locale={locale}
        t={t}
        licenseStatus={licenseStatus}
        onLicenseChange={refreshLicense}
      />
    </div>
  );
}

export default App;
