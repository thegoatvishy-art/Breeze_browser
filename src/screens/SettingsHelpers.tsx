import React, { useState } from 'react';
import { VishSwitch } from '../components/BrowserChrome';
import { VishIcon, type VishIconType } from '../components/VishIcon';

export const SettingsDualPaneContext = React.createContext<{
  inDualPane: boolean;
  isRootCategory: boolean;
}>({ inDualPane: false, isRootCategory: false });

export const SettingsScaffold: React.FC<{
  title: string;
  onBack: () => void;
  trailing?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, onBack, trailing, children }) => {
  const { inDualPane } = React.useContext(SettingsDualPaneContext);

  return (
    <div
      className={`breeze-scaffold-root w-full h-full flex flex-col vish-page-enter ${
        inDualPane ? '' : 'breeze-settings-standalone'
      }`}
      style={{ backgroundColor: 'var(--breeze-bg)', color: 'var(--vish-on-bg)' }}
    >
      <header
        className="breeze-scaffold-header h-[58px] px-2.5 flex items-center shrink-0 gap-1"
        style={{ backgroundColor: 'var(--breeze-bg)' }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="breeze-scaffold-back w-10 h-10 flex items-center justify-center rounded-full cursor-pointer vish-icon-btn"
        >
          <VishIcon type="ARROW_LEFT" size={21} />
        </button>
        <h1 className="breeze-scaffold-title ml-1 text-[20px] font-semibold tracking-[-0.015em] flex-1 truncate">
          {title}
        </h1>
        {trailing}
      </header>
      <div className="breeze-scaffold-body flex-1 min-h-0 overflow-hidden flex flex-col">
        {children}
      </div>
    </div>
  );
};

export const SettingsIconBadge: React.FC<{
  icon: VishIconType;
  size?: number;
  active?: boolean;
}> = ({ icon, size = 19, active = true }) => (
  <div
    className="w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0 transition-colors"
    style={{
      backgroundColor: active ? 'var(--vish-primary-soft)' : 'var(--breeze-subtle-fill)',
    }}
  >
    <VishIcon
      type={icon}
      size={size}
      color={active ? 'var(--vish-primary)' : 'var(--vish-on-surface-variant)'}
    />
  </div>
);

export const SettingsSection: React.FC<{
  label?: string;
  trailing?: React.ReactNode;
  sentenceCase?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ label, trailing, sentenceCase = false, children, className = '' }) => (
  <section className={`shrink-0 ${className}`}>
    {(label || trailing) && (
      <div className="px-2 pb-2 flex items-center justify-between gap-2">
        {label && (
          <div
            className={
              sentenceCase
                ? 'text-[12.5px] font-semibold tracking-[0.01em]'
                : 'text-[11px] font-semibold tracking-[0.08em] uppercase'
            }
            style={{ color: 'var(--vish-primary)' }}
          >
            {label}
          </div>
        )}
        {trailing}
      </div>
    )}
    <div
      className="rounded-[22px] border overflow-hidden flex flex-col breeze-divide-list"
      style={{
        backgroundColor: 'var(--vish-surface)',
        borderColor: 'var(--breeze-border)',
      }}
    >
      {children}
    </div>
  </section>
);

export const SettingsCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`shrink-0 rounded-[22px] border overflow-hidden ${className}`}
    style={{
      backgroundColor: 'var(--vish-surface)',
      borderColor: 'var(--breeze-border)',
    }}
  >
    {children}
  </div>
);

export const SettingsRow: React.FC<{
  icon?: VishIconType;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  onClick?: () => void;
}> = ({ icon, title, subtitle, trailing, showChevron = false, onClick }) => (
  <div
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onClick={onClick}
    onKeyDown={
      onClick
        ? (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClick();
            }
          }
        : undefined
    }
    className={`w-full px-4 py-3.5 flex items-center gap-3.5 text-left ${onClick ? 'cursor-pointer vish-row-interactive' : ''}`}
  >
    {icon && <SettingsIconBadge icon={icon} />}
    <div className="flex-1 min-w-0">
      <div className="text-[15px] font-medium leading-snug" style={{ color: 'var(--vish-on-surface)' }}>
        {title}
      </div>
      {subtitle && (
        <div
          className="text-[12.5px] leading-snug mt-0.5"
          style={{ color: 'var(--vish-on-surface-variant)' }}
        >
          {subtitle}
        </div>
      )}
    </div>
    {trailing}
    {showChevron && !trailing && (
      <VishIcon type="CHEVRON_RIGHT" size={18} color="var(--vish-on-surface-variant)" />
    )}
  </div>
);

export const SettingsToggleRow: React.FC<{
  icon?: VishIconType;
  title: string;
  subtitle?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ icon, title, subtitle, checked, onChange }) => (
  <div
    onClick={() => onChange(!checked)}
    className="w-full px-4 py-3.5 flex items-center gap-3.5 cursor-pointer vish-row-interactive"
  >
    {icon && <SettingsIconBadge icon={icon} />}
    <div className="flex-1 min-w-0">
      <div className="text-[15px] font-medium leading-snug" style={{ color: 'var(--vish-on-surface)' }}>
        {title}
      </div>
      {subtitle && (
        <div
          className="text-[12.5px] leading-snug mt-0.5"
          style={{ color: 'var(--vish-on-surface-variant)' }}
        >
          {subtitle}
        </div>
      )}
    </div>
    <VishSwitch checked={checked} onChange={onChange} ariaLabel={title} />
  </div>
);

export const PrefItem: React.FC<{
  icon?: VishIconType;
  title: string;
  summary?: string;
  showChevron?: boolean;
  onClick?: () => void;
}> = ({ icon, title, summary, showChevron = false, onClick }) => (
  <SettingsRow
    icon={icon}
    title={title}
    subtitle={summary}
    showChevron={showChevron}
    onClick={onClick}
  />
);

export const PrefCheckbox: React.FC<{
  icon?: VishIconType;
  title: string;
  summary?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ icon, title, summary, checked, onChange }) => (
  <SettingsToggleRow
    icon={icon}
    title={title}
    subtitle={summary}
    checked={checked}
    onChange={onChange}
  />
);

export const ViaDotToggle: React.FC<{
  checked: boolean;
  onChange?: (next: boolean) => void;
  ariaLabel?: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={(e) => {
      if (onChange) {
        e.stopPropagation();
        onChange(!checked);
      }
    }}
    className="w-7 h-7 flex items-center justify-center shrink-0 cursor-pointer"
  >
    <span
      className="flex items-center justify-center rounded-full transition-all duration-200"
      style={{
        width: 22,
        height: 22,
        backgroundColor: checked ? 'var(--vish-primary)' : 'transparent',
        border: checked ? '1.8px solid var(--vish-primary)' : '1.8px solid var(--vish-outline)',
        transform: checked ? 'scale(1)' : 'scale(0.92)',
        transitionTimingFunction: 'var(--vish-ease-spring)',
      }}
    >
      {checked && (
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M3.2 8.2L6.5 11.5L12.8 4.8"
            stroke="var(--vish-on-primary)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  </button>
);

export function formatBytes(bytes: number): string {
  if (bytes < 0) return '?';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function mainMenuItemLabel(id: string): string {
  const map: Record<string, string> = {
    night_mode: 'Night mode',
    bookmarks: 'Bookmarks',
    history: 'History',
    downloads: 'Downloads',
    incognito: 'Incognito mode',
    share: 'Share',
    add_bookmark: 'Add bookmark',
    desktop_site: 'Desktop site',
    tools: 'Tools',
    settings: 'Settings',
    find: 'Find in page',
    save_page: 'Save',
    saved_pages: 'Saved pages',
    show_images: 'Show images',
    user_agent: 'User-agent',
    orientation: 'Orientation',
    ad_blocking: 'Ad blocking',
    block_elements: 'Block elements',
    text_size: 'Text size',
    clear_data: 'Clear data',
    customize_menu: 'Customize menu',
    reload: 'Reload',
    scripts: 'Scripts',
    reader_mode: 'Reader mode',
    close_tab: 'Close tab',
    site_config: 'Site config',
    view_source: 'View source',
    print_pdf: 'Print/PDF',
    add_favorite: 'Add favorite',
    translate: 'Translate',
    video_player: 'Video player',
  };
  return map[id] ?? id;
}

export function mainMenuItemIcon(id: string) {
  const map: Record<string, import('../components/VishIcon').VishIconType> = {
    night_mode: 'NIGHT',
    bookmarks: 'BOOKMARKS',
    history: 'HISTORY',
    downloads: 'DOWNLOADS',
    incognito: 'INCOGNITO',
    share: 'SHARE',
    add_bookmark: 'ADD_BOOKMARK',
    desktop_site: 'DESKTOP',
    tools: 'TOOLS',
    settings: 'SETTINGS',
    find: 'FIND',
    save_page: 'DOWNLOADS',
    saved_pages: 'BOOKMARKS',
    show_images: 'IMAGES',
    user_agent: 'USER_AGENT',
    orientation: 'DESKTOP',
    ad_blocking: 'TOOLBARS',
    block_elements: 'BAN',
    text_size: 'TEXT_SIZE',
    clear_data: 'CLEAR_DATA',
    customize_menu: 'CUSTOMIZE',
    reload: 'RELOAD',
    scripts: 'TEXT_SIZE',
    reader_mode: 'BOOKMARKS',
    close_tab: 'CLOSE',
    site_config: 'SETTINGS',
    view_source: 'FIND',
    print_pdf: 'DOWNLOADS',
    add_favorite: 'ADD_BOOKMARK',
    translate: 'TRANSLATE',
    video_player: 'VIDEO',
  };
  return map[id] ?? 'TOOLS';
}

export function contextMenuItemLabel(id: string): string {
  const map: Record<string, string> = {
    open_bg: 'Open in background',
    open_new_tab: 'Open in new tab',
    view_image: 'View image',
    save_image: 'Save image',
    download_image: 'Download image',
    copy_image: 'Copy image',
    share_image: 'Share image',
    search_by_image: 'Search by image',
    picture_mode: 'Picture mode',
    page_info: 'Page info',
    block_elements: 'Block elements',
    copy_link_text: 'Copy link text',
    select_text: 'Select text',
    scan_qr: 'Scan QR code',
    copy_link: 'Copy link',
    share: 'Share',
  };
  return map[id] ?? id;
}

export function contextMenuItemIcon(id: string): import('../components/VishIcon').VishIconType {
  const map: Record<string, import('../components/VishIcon').VishIconType> = {
    open_bg: 'TAB_BG',
    open_new_tab: 'TAB_PLUS',
    view_image: 'EYE',
    save_image: 'IMAGE_PLUS',
    download_image: 'DOWNLOADS',
    copy_image: 'COPY_IMAGE',
    share_image: 'SHARE_ARROW',
    search_by_image: 'SEARCH_IMAGE',
    picture_mode: 'IMAGES',
    page_info: 'INFO',
    block_elements: 'BAN',
    copy_link_text: 'COPY',
    select_text: 'SELECT_TEXT',
    scan_qr: 'QR_SCAN',
    copy_link: 'LINK',
    share: 'SHARE',
  };
  return map[id] ?? 'TOOLS';
}

export const Divider: React.FC = () => (
  <div className="my-2 border-t" style={{ borderColor: 'var(--breeze-divider)' }} />
);
