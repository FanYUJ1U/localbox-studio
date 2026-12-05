import { FileText, Globe, Image, KeyRound, ShieldCheck, Table2 } from 'lucide-react';
import type { Locale, Translations } from '../i18n/translations';
import type { LicenseStatus } from '../lib/license';

export type ActiveTab = 'pdf' | 'image' | 'sheet';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  locale: Locale;
  onToggleLocale: () => void;
  t: Translations;
  licenseStatus: LicenseStatus;
  onOpenProModal: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  locale,
  onToggleLocale,
  t,
  licenseStatus,
  onOpenProModal
}: SidebarProps) {
  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof FileText }> = [
    { id: 'pdf', label: t.navPdf, icon: FileText },
    { id: 'image', label: t.navImage, icon: Image },
    { id: 'sheet', label: t.navSheet, icon: Table2 }
  ];

  const planLabel = licenseStatus.preset
    ? t.planOfflinePro
    : licenseStatus.active
      ? t.planPro
      : t.planFree;

  return (
    <aside className="sidebar" aria-label={t.brandName}>
      <div>
        <div className="brand-block">
          <div className="brand-row">
            <div className="brand-mark" aria-hidden="true">LB</div>
            <div>
              <div className="brand-title">{t.brandName}</div>
              <div className="brand-sub">{t.brandSub}</div>
            </div>
          </div>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => onSelectTab(item.id)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-footer">
        <div className="privacy-card">
          <div className="privacy-head">
            <ShieldCheck size={15} />
            <span>{t.privacyBadge}</span>
          </div>
          <p className="privacy-copy">{t.privacyDetail}</p>
        </div>

        <div className="plan-card">
          <div className={`plan-badge ${licenseStatus.active ? 'pro' : ''}`}>
            <KeyRound size={14} />
            <span>{planLabel}</span>
          </div>
          <div className="sidebar-actions-row">
            <button
              type="button"
              className={`btn btn-sm ${licenseStatus.active ? '' : 'btn-primary'}`}
              style={{ flex: 1 }}
              onClick={onOpenProModal}
            >
              {licenseStatus.active ? t.manageProBtn : t.activateBtn}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onToggleLocale}
              title={locale === 'zh' ? 'Switch to English' : '切换为中文'}
            >
              <Globe size={14} />
              <span>{t.langToggle}</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
