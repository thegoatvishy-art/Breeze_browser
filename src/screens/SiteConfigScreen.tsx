import React, { useState } from 'react';
import { ModalDialog } from '../components/BrowserSheets';
import { VishIcon } from '../components/VishIcon';
import {
  PermissionMode,
  SiteConfig,
  SiteExceptionEntry,
  SiteSettingKey,
} from '../state/extraDataModels';
import {
  getUserAgentMeta,
  USER_AGENT_PRESETS,
  VishSettingsState,
} from '../state/settingsModels';
import {
  SettingsRow,
  SettingsScaffold,
  SettingsSection,
  ViaDotToggle,
} from './SettingsHelpers';

type SiteConfigSubPage =
  | 'root'
  | 'all_sites'
  | 'text_size'
  | 'user_agent'
  | 'desktop_site'
  | 'images'
  | 'ad_blocking'
  | 'microphone'
  | 'camera'
  | 'clipboard'
  | 'open_app'
  | 'page_redirection'
  | 'location'
  | 'javascript'
  | 'cookies'
  | 'popups'
  | 'go_back_no_reload';

const permLabel = (m: PermissionMode) =>
  m === 'ask' ? 'Ask first' : m === 'allow' ? 'Allowed' : 'Blocked';

const permValueLabel = (settingKey: SiteSettingKey, val: string): string => {
  if (settingKey === 'text_size') return `${val}%`;
  if (settingKey === 'user_agent') return getUserAgentMeta(val).label;
  if (val === 'ask') return 'Ask first';
  if (val === 'allow') return 'Allowed';
  if (val === 'block') return 'Blocked';
  if (val === 'on') return 'On';
  if (val === 'off') return 'Off';
  return val;
};

const SectionLabel: React.FC<{ label: string }> = ({ label }) => (
  <div
    className="px-5 pt-4 pb-1.5 text-[13px] font-medium"
    style={{ color: 'var(--vish-primary)' }}
  >
    {label}
  </div>
);

const NavRow: React.FC<{
  title: string;
  subtitle?: string;
  onClick: () => void;
}> = ({ title, subtitle, onClick }) => (
  <SettingsRow title={title} subtitle={subtitle} showChevron onClick={onClick} />
);

const DotToggleRow: React.FC<{
  title: string;
  subtitle?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ title, subtitle, checked, onChange }) => (
  <div
    onClick={() => onChange(!checked)}
    className="w-full px-4 py-3.5 flex items-center gap-3 vish-row-interactive cursor-pointer"
  >
    <div className="flex-1 min-w-0">
      <div className="text-[15px] font-medium" style={{ color: 'var(--vish-on-surface)' }}>
        {title}
      </div>
      {subtitle && (
        <div
          className="text-[12.5px] mt-0.5 leading-[18px]"
          style={{ color: 'var(--vish-on-surface-variant)' }}
        >
          {subtitle}
        </div>
      )}
    </div>
    <ViaDotToggle checked={checked} onChange={onChange} ariaLabel={title} />
  </div>
);

const AddExceptionRow: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full px-5 py-3.5 flex items-center gap-4 text-left vish-row-interactive cursor-pointer"
  >
    <VishIcon type="PLUS" size={20} color="var(--vish-on-surface)" />
    <span className="text-[15px]" style={{ color: 'var(--vish-on-surface)' }}>
      Add site exception
    </span>
  </button>
);

const ExceptionList: React.FC<{
  settingKey: SiteSettingKey;
  exceptions: SiteExceptionEntry[];
  onDelete: (id: string) => void;
}> = ({ settingKey, exceptions, onDelete }) => {
  const list = exceptions.filter((e) => e.settingKey === settingKey);
  if (list.length === 0) return null;
  return (
    <div className="mt-1">
      {list.map((ex) => (
        <div
          key={ex.id}
          className="px-5 py-3 flex items-center gap-3 vish-row-interactive"
        >
          <div className="flex-1 min-w-0">
            <div className="text-[15px] truncate">{ex.host}</div>
            <div
              className="text-[12px]"
              style={{ color: 'var(--vish-on-surface-variant)' }}
            >
              {permValueLabel(settingKey, ex.value)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDelete(ex.id)}
            aria-label={`Remove ${ex.host}`}
            className="w-8 h-8 flex items-center justify-center rounded-full vish-icon-btn cursor-pointer"
          >
            <VishIcon type="CLOSE" size={15} color="var(--vish-on-surface-variant)" />
          </button>
        </div>
      ))}
    </div>
  );
};

export const SettingsSiteConfigScreen: React.FC<{
  settings: VishSettingsState;
  configs: SiteConfig[];
  exceptions: SiteExceptionEntry[];
  onUpdateSettings: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onSaveConfig: (cfg: SiteConfig) => void;
  onDeleteConfig: (host: string) => void;
  onSaveException: (settingKey: SiteSettingKey, host: string, value: string) => void;
  onDeleteException: (id: string) => void;
  onBack: () => void;
}> = ({
  settings,
  configs,
  exceptions,
  onUpdateSettings,
  onSaveConfig,
  onDeleteConfig,
  onSaveException,
  onDeleteException,
  onBack,
}) => {
  const [page, setPage] = useState<SiteConfigSubPage>('root');
  const [editAllSites, setEditAllSites] = useState(false);
  const [showAddSite, setShowAddSite] = useState(false);
  const [newSiteHost, setNewSiteHost] = useState('');
  const [showUaPicker, setShowUaPicker] = useState(false);

  // Exception dialog state
  const [exDialogKey, setExDialogKey] = useState<SiteSettingKey | null>(null);
  const [exHost, setExHost] = useState('');
  const [exValue, setExValue] = useState('block');

  const openExceptionModal = (key: SiteSettingKey, defaultVal: string) => {
    setExDialogKey(key);
    setExHost('');
    setExValue(defaultVal);
  };

  const renderExceptionModal = () => {
    if (!exDialogKey) return null;
    const isPerm =
      exDialogKey === 'microphone' ||
      exDialogKey === 'camera' ||
      exDialogKey === 'open_app' ||
      exDialogKey === 'location';
    const isTextSize = exDialogKey === 'text_size';
    const isUa = exDialogKey === 'user_agent';
    const isOnOff =
      exDialogKey === 'desktop_site' ||
      exDialogKey === 'ad_blocking' ||
      exDialogKey === 'go_back_no_reload';

    return (
      <ModalDialog
        title="Add site exception"
        onDismiss={() => setExDialogKey(null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setExDialogKey(null)}
              className="px-3 py-1.5 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!exHost.trim()}
              onClick={() => {
                onSaveException(exDialogKey, exHost, exValue);
                setExDialogKey(null);
              }}
              className="px-3 py-1.5 font-medium cursor-pointer disabled:opacity-40"
              style={{ color: 'var(--vish-primary)' }}
            >
              Add
            </button>
          </>
        }
      >
        <input
          value={exHost}
          onChange={(e) => setExHost(e.target.value)}
          placeholder="example.com"
          autoFocus
          className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none mb-3 text-[14px]"
          style={{ borderColor: 'var(--vish-outline)' }}
        />

        {isTextSize && (
          <div>
            <div className="flex items-center justify-between text-[13px] mb-1">
              <span>Text size</span>
              <span style={{ color: 'var(--vish-primary)' }}>{exValue}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={200}
              step={10}
              value={Number(exValue) || 100}
              onChange={(e) => setExValue(e.target.value)}
              className="w-full"
            />
          </div>
        )}

        {isUa && (
          <div className="flex flex-col max-h-[240px] overflow-y-auto vish-scroll">
            {USER_AGENT_PRESETS.map((p) => (
              <label
                key={p.wire}
                className="flex items-center gap-3 py-2 px-1 cursor-pointer rounded-lg vish-row-interactive"
              >
                <input
                  type="radio"
                  checked={exValue === p.wire}
                  onChange={() => setExValue(p.wire)}
                  className="accent-[var(--vish-primary)]"
                />
                <span className="text-[14px]">{p.label}</span>
              </label>
            ))}
          </div>
        )}

        {isPerm && (
          <div className="flex flex-col">
            {(['ask', 'allow', 'block'] as PermissionMode[]).map((m) => (
              <label
                key={m}
                className="flex items-center gap-3 py-2 px-1 cursor-pointer rounded-lg vish-row-interactive"
              >
                <input
                  type="radio"
                  checked={exValue === m}
                  onChange={() => setExValue(m)}
                  className="accent-[var(--vish-primary)]"
                />
                <span className="text-[14px]">{permLabel(m)}</span>
              </label>
            ))}
          </div>
        )}

        {isOnOff && (
          <div className="flex flex-col">
            {([['on', 'On'], ['off', 'Off']] as Array<[string, string]>).map(([val, lbl]) => (
              <label
                key={val}
                className="flex items-center gap-3 py-2 px-1 cursor-pointer rounded-lg vish-row-interactive"
              >
                <input
                  type="radio"
                  checked={exValue === val}
                  onChange={() => setExValue(val)}
                  className="accent-[var(--vish-primary)]"
                />
                <span className="text-[14px]">{lbl}</span>
              </label>
            ))}
          </div>
        )}

        {!isTextSize && !isUa && !isPerm && !isOnOff && (
          <div className="flex flex-col">
            {([['allow', 'Allowed'], ['block', 'Blocked']] as Array<[string, string]>).map(([val, lbl]) => (
              <label
                key={val}
                className="flex items-center gap-3 py-2 px-1 cursor-pointer rounded-lg vish-row-interactive"
              >
                <input
                  type="radio"
                  checked={exValue === val}
                  onChange={() => setExValue(val)}
                  className="accent-[var(--vish-primary)]"
                />
                <span className="text-[14px]">{lbl}</span>
              </label>
            ))}
          </div>
        )}
      </ModalDialog>
    );
  };

  // --- Sub-screens ---

  if (page === 'all_sites') {
    return (
      <SettingsScaffold
        title="All sites"
        onBack={() => {
          setEditAllSites(false);
          setPage('root');
        }}
        trailing={
          <button
            type="button"
            onClick={() => {
              setNewSiteHost('');
              setShowAddSite(true);
            }}
            aria-label="Add site"
            className="w-10 h-10 flex items-center justify-center rounded-full cursor-pointer vish-icon-btn mr-1"
          >
            <VishIcon type="PLUS" size={21} />
          </button>
        }
      >
        <div className="flex-1 overflow-y-auto vish-scroll flex flex-col">
          {configs.length === 0 ? (
            <div
              className="flex-1 flex items-center justify-center text-[22px] tracking-wide select-none"
              style={{ color: 'var(--vish-on-surface-variant)' }}
            >
              ¯\_(ツ)_/¯
            </div>
          ) : (
            <div className="py-1">
              {configs.map((c) => {
                const desc = [
                  c.javascriptEnabled !== undefined ? `JS: ${c.javascriptEnabled ? 'On' : 'Off'}` : null,
                  c.blockImages !== undefined ? `Images: ${c.blockImages ? 'Off' : 'On'}` : null,
                  c.adBlockEnabled !== undefined ? `Ad blocking: ${c.adBlockEnabled ? 'On' : 'Off'}` : null,
                  c.desktopMode !== undefined ? `Desktop: ${c.desktopMode ? 'On' : 'Off'}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <div
                    key={c.host}
                    className="px-5 py-3.5 flex items-center gap-3 vish-row-interactive"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-[15px] truncate">{c.host}</div>
                      {desc && (
                        <div
                          className="text-[12px] mt-0.5 truncate"
                          style={{ color: 'var(--vish-on-surface-variant)' }}
                        >
                          {desc}
                        </div>
                      )}
                    </div>
                    {editAllSites && (
                      <button
                        type="button"
                        onClick={() => onDeleteConfig(c.host)}
                        aria-label={`Delete ${c.host}`}
                        className="w-8 h-8 flex items-center justify-center rounded-full vish-icon-btn cursor-pointer"
                      >
                        <VishIcon type="TRASH" size={17} color="var(--vish-danger-text)" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom bar with right-aligned Edit button matching Via screenshot */}
        <div
          className="h-[48px] px-5 flex items-center justify-end shrink-0"
          style={{ backgroundColor: 'var(--vish-surface)' }}
        >
          <button
            type="button"
            onClick={() => setEditAllSites((v) => !v)}
            className="text-[14px] font-medium px-2 py-1 cursor-pointer transition-opacity hover:opacity-80"
            style={{
              color: editAllSites
                ? 'var(--vish-primary)'
                : configs.length === 0
                  ? 'var(--vish-on-surface-variant)'
                  : 'var(--vish-on-surface)',
            }}
          >
            {editAllSites ? 'Done' : 'Edit'}
          </button>
        </div>

        {showAddSite && (
          <ModalDialog
            title="Add site"
            onDismiss={() => setShowAddSite(false)}
            footer={
              <>
                <button
                  type="button"
                  onClick={() => setShowAddSite(false)}
                  className="px-3 py-1.5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!newSiteHost.trim()}
                  onClick={() => {
                    onSaveConfig({ host: newSiteHost.trim() });
                    setShowAddSite(false);
                  }}
                  className="px-3 py-1.5 font-medium cursor-pointer disabled:opacity-40"
                  style={{ color: 'var(--vish-primary)' }}
                >
                  Add
                </button>
              </>
            }
          >
            <input
              value={newSiteHost}
              onChange={(e) => setNewSiteHost(e.target.value)}
              placeholder="example.com"
              autoFocus
              className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none text-[14px]"
              style={{ borderColor: 'var(--vish-outline)' }}
            />
          </ModalDialog>
        )}
      </SettingsScaffold>
    );
  }

  if (page === 'text_size') {
    return (
      <SettingsScaffold title="Text size" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <div className="px-5 pt-4 pb-3">
            <div className="text-[15px] mb-1.5">Text size</div>
            <div className="flex items-center gap-4">
              <span
                className="text-[14px] w-11 shrink-0 tabular-nums"
                style={{ color: 'var(--vish-on-surface-variant)' }}
              >
                {settings.fontScalePercent}%
              </span>
              <input
                type="range"
                min={50}
                max={200}
                step={5}
                value={settings.fontScalePercent}
                onChange={(e) =>
                  onUpdateSettings((s) => ({ ...s, fontScalePercent: Number(e.target.value) }))
                }
                className="flex-1 h-1"
              />
            </div>

            {/* Rounded preview box matching Via screenshot */}
            <div
              className="mt-4 px-4 py-4 rounded-xl"
              style={{ backgroundColor: 'var(--vish-surface-variant)' }}
            >
              <div
                style={{
                  fontSize: `${Math.max(10, Math.min(30, 15 * (settings.fontScalePercent / 100)))}px`,
                  lineHeight: 1.4,
                  color: 'var(--vish-on-surface)',
                  transition: 'font-size 120ms ease',
                }}
              >
                Less is more.
              </div>
            </div>
          </div>

          <div className="mt-2">
            <AddExceptionRow onClick={() => openExceptionModal('text_size', String(settings.fontScalePercent))} />
            <ExceptionList settingKey="text_size" exceptions={exceptions} onDelete={onDeleteException} />
          </div>
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'user_agent') {
    return (
      <SettingsScaffold title="User-agent" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <NavRow
            title="User-agent"
            subtitle={getUserAgentMeta(settings.userAgentPreset).label}
            onClick={() => setShowUaPicker(true)}
          />
          <AddExceptionRow onClick={() => openExceptionModal('user_agent', settings.userAgentPreset)} />
          <ExceptionList settingKey="user_agent" exceptions={exceptions} onDelete={onDeleteException} />
        </div>

        {showUaPicker && (
          <ModalDialog title="User-agent" onDismiss={() => setShowUaPicker(false)}>
            <div className="flex flex-col">
              {USER_AGENT_PRESETS.map((p) => (
                <label
                  key={p.wire}
                  className="flex items-center gap-3 py-2.5 px-1 cursor-pointer rounded-lg vish-row-interactive"
                >
                  <input
                    type="radio"
                    checked={settings.userAgentPreset === p.wire}
                    onChange={() => {
                      onUpdateSettings((s) => ({ ...s, userAgentPreset: p.wire }));
                      setShowUaPicker(false);
                    }}
                    className="accent-[var(--vish-primary)]"
                  />
                  <span className="text-[15px]">{p.label}</span>
                </label>
              ))}
            </div>
          </ModalDialog>
        )}
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'desktop_site') {
    return (
      <SettingsScaffold title="Desktop site" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Desktop site"
            checked={settings.desktopModeDefault}
            onChange={(v) => onUpdateSettings((s) => ({ ...s, desktopModeDefault: v }))}
          />
          <AddExceptionRow onClick={() => openExceptionModal('desktop_site', settings.desktopModeDefault ? 'off' : 'on')} />
          <ExceptionList settingKey="desktop_site" exceptions={exceptions} onDelete={onDeleteException} />
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'images') {
    const allowed = !settings.blockImages;
    return (
      <SettingsScaffold title="Images" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Images"
            subtitle="Allow sites to load images"
            checked={allowed}
            onChange={(v) => onUpdateSettings((s) => ({ ...s, blockImages: !v }))}
          />
          <AddExceptionRow onClick={() => openExceptionModal('images', allowed ? 'block' : 'allow')} />
          <ExceptionList settingKey="images" exceptions={exceptions} onDelete={onDeleteException} />
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'ad_blocking') {
    return (
      <SettingsScaffold title="Ad blocking" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Ad blocking"
            checked={settings.adBlockEnabled}
            onChange={(v) => onUpdateSettings((s) => ({ ...s, adBlockEnabled: v }))}
          />
          <AddExceptionRow onClick={() => openExceptionModal('ad_blocking', settings.adBlockEnabled ? 'off' : 'on')} />
          <ExceptionList settingKey="ad_blocking" exceptions={exceptions} onDelete={onDeleteException} />
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'microphone') {
    const enabled = settings.micPermission !== 'block';
    return (
      <SettingsScaffold title="Microphone" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Microphone"
            subtitle="Ask first before allowing sites to use your microphone"
            checked={enabled}
            onChange={(v) =>
              onUpdateSettings((s) => ({ ...s, micPermission: v ? 'ask' : 'block' }))
            }
          />
          <AddExceptionRow onClick={() => openExceptionModal('microphone', 'block')} />
          <ExceptionList settingKey="microphone" exceptions={exceptions} onDelete={onDeleteException} />
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'camera') {
    const enabled = settings.cameraPermission !== 'block';
    return (
      <SettingsScaffold title="Camera" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Camera"
            subtitle="Ask first before allowing sites to use your camera"
            checked={enabled}
            onChange={(v) =>
              onUpdateSettings((s) => ({ ...s, cameraPermission: v ? 'ask' : 'block' }))
            }
          />
          <AddExceptionRow onClick={() => openExceptionModal('camera', 'block')} />
          <ExceptionList settingKey="camera" exceptions={exceptions} onDelete={onDeleteException} />
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'clipboard') {
    return (
      <SettingsScaffold title="Clipboard" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Clipboard"
            subtitle="Allow sites to use your clipboard"
            checked={settings.clipboardAllowed}
            onChange={(v) => onUpdateSettings((s) => ({ ...s, clipboardAllowed: v }))}
          />
          <AddExceptionRow onClick={() => openExceptionModal('clipboard', settings.clipboardAllowed ? 'block' : 'allow')} />
          <ExceptionList settingKey="clipboard" exceptions={exceptions} onDelete={onDeleteException} />
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'open_app') {
    const enabled = settings.openAppPermission !== 'block';
    return (
      <SettingsScaffold title="Open app" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Open app"
            subtitle="Ask first before allowing sites to open your app"
            checked={enabled}
            onChange={(v) =>
              onUpdateSettings((s) => ({ ...s, openAppPermission: v ? 'ask' : 'block' }))
            }
          />
          <AddExceptionRow onClick={() => openExceptionModal('open_app', 'block')} />
          <ExceptionList settingKey="open_app" exceptions={exceptions} onDelete={onDeleteException} />
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'page_redirection') {
    return (
      <SettingsScaffold title="Page redirection" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Page redirection"
            subtitle="Allow page redirection to any URL"
            checked={settings.pageRedirectionAllowed}
            onChange={(v) => onUpdateSettings((s) => ({ ...s, pageRedirectionAllowed: v }))}
          />
          <AddExceptionRow onClick={() => openExceptionModal('page_redirection', settings.pageRedirectionAllowed ? 'block' : 'allow')} />
          <ExceptionList settingKey="page_redirection" exceptions={exceptions} onDelete={onDeleteException} />
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'location') {
    const enabled = settings.locationPermission !== 'block';
    return (
      <SettingsScaffold title="Location" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Location"
            subtitle={enabled ? 'Ask first' : 'Blocked'}
            checked={enabled}
            onChange={(v) =>
              onUpdateSettings((s) => ({ ...s, locationPermission: v ? 'ask' : 'block' }))
            }
          />
          <AddExceptionRow onClick={() => openExceptionModal('location', 'allow')} />
          <ExceptionList settingKey="location" exceptions={exceptions} onDelete={onDeleteException} />
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'javascript') {
    return (
      <SettingsScaffold title="JavaScript" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="JavaScript"
            subtitle="Allow sites to run JavaScript"
            checked={settings.javascriptEnabled}
            onChange={(v) => onUpdateSettings((s) => ({ ...s, javascriptEnabled: v }))}
          />
          <AddExceptionRow onClick={() => openExceptionModal('javascript', settings.javascriptEnabled ? 'block' : 'allow')} />
          <ExceptionList settingKey="javascript" exceptions={exceptions} onDelete={onDeleteException} />
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  if (page === 'cookies') {
    return (
      <SettingsScaffold title="Cookies" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Cookies"
            subtitle="Allow sites to save and read cookie data"
            checked={settings.cookiesAllowed}
            onChange={(v) => onUpdateSettings((s) => ({ ...s, cookiesAllowed: v }))}
          />
          <DotToggleRow
            title="Block third-party cookies"
            checked={settings.blockThirdPartyCookies}
            onChange={(v) => onUpdateSettings((s) => ({ ...s, blockThirdPartyCookies: v }))}
          />
        </div>
      </SettingsScaffold>
    );
  }

  if (page === 'popups') {
    return (
      <SettingsScaffold title="Pop-ups" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Pop-ups"
            subtitle={settings.popupsAllowed ? 'Allowed' : 'Blocked'}
            checked={settings.popupsAllowed}
            onChange={(v) => onUpdateSettings((s) => ({ ...s, popupsAllowed: v }))}
          />
        </div>
      </SettingsScaffold>
    );
  }

  if (page === 'go_back_no_reload') {
    return (
      <SettingsScaffold title="Go back without reloading" onBack={() => setPage('root')}>
        <div className="flex-1 overflow-y-auto vish-scroll">
          <DotToggleRow
            title="Go back without reloading"
            checked={settings.goBackWithoutReload}
            onChange={(v) => onUpdateSettings((s) => ({ ...s, goBackWithoutReload: v }))}
          />
          <AddExceptionRow onClick={() => openExceptionModal('go_back_no_reload', settings.goBackWithoutReload ? 'off' : 'on')} />
          <ExceptionList settingKey="go_back_no_reload" exceptions={exceptions} onDelete={onDeleteException} />
        </div>
        {renderExceptionModal()}
      </SettingsScaffold>
    );
  }

  // --- Root Site configuration screen matching Via long screenshot ---
  return (
    <SettingsScaffold title="Site configuration" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        <SettingsSection label="Overview">
          <SettingsRow
            icon="GLOBE"
            title="All sites"
            subtitle="Manage per-site overrides"
            showChevron
            onClick={() => setPage('all_sites')}
          />
        </SettingsSection>

        <SettingsSection label="Content">
          <SettingsRow
            icon="TEXT_SIZE"
            title="Text size"
            subtitle={`${settings.fontScalePercent}%`}
            showChevron
            onClick={() => setPage('text_size')}
          />
          <SettingsRow
            icon="USER_AGENT"
            title="User-agent"
            subtitle={getUserAgentMeta(settings.userAgentPreset).label}
            showChevron
            onClick={() => setPage('user_agent')}
          />
          <SettingsRow
            icon="DESKTOP"
            title="Desktop site"
            subtitle={settings.desktopModeDefault ? 'On' : 'Off'}
            showChevron
            onClick={() => setPage('desktop_site')}
          />
          <SettingsRow
            icon="IMAGES"
            title="Images"
            subtitle={settings.blockImages ? 'Blocked' : 'Allowed'}
            showChevron
            onClick={() => setPage('images')}
          />
        </SettingsSection>

        <SettingsSection label="Basics">
          <SettingsRow
            icon="SHIELD_CHECK"
            title="Ad blocking"
            subtitle={settings.adBlockEnabled ? 'On' : 'Off'}
            showChevron
            onClick={() => setPage('ad_blocking')}
          />
        </SettingsSection>

        <SettingsSection label="Permissions">
          <SettingsRow
            icon="AUDIO"
            title="Microphone"
            subtitle={permLabel(settings.micPermission)}
            showChevron
            onClick={() => setPage('microphone')}
          />
          <SettingsRow
            icon="VIDEO"
            title="Camera"
            subtitle={permLabel(settings.cameraPermission)}
            showChevron
            onClick={() => setPage('camera')}
          />
          <SettingsRow
            icon="COPY"
            title="Clipboard"
            subtitle={settings.clipboardAllowed ? 'Allowed' : 'Blocked'}
            showChevron
            onClick={() => setPage('clipboard')}
          />
          <SettingsRow
            icon="EXTERNAL"
            title="Open app"
            subtitle={permLabel(settings.openAppPermission)}
            showChevron
            onClick={() => setPage('open_app')}
          />
          <SettingsRow
            icon="LINK"
            title="Page redirection"
            subtitle={settings.pageRedirectionAllowed ? 'Allowed' : 'Blocked'}
            showChevron
            onClick={() => setPage('page_redirection')}
          />
          <SettingsRow
            icon="GLOBE"
            title="Location"
            subtitle={permLabel(settings.locationPermission)}
            showChevron
            onClick={() => setPage('location')}
          />
        </SettingsSection>

        <SettingsSection label="Advanced">
          <SettingsRow
            icon="CODE"
            title="JavaScript"
            subtitle={settings.javascriptEnabled ? 'Allowed' : 'Blocked'}
            showChevron
            onClick={() => setPage('javascript')}
          />
          <SettingsRow
            icon="LOCK"
            title="Cookies"
            subtitle={settings.cookiesAllowed ? 'Allowed' : 'Blocked'}
            showChevron
            onClick={() => setPage('cookies')}
          />
          <SettingsRow
            icon="BAN"
            title="Pop-ups"
            subtitle={settings.popupsAllowed ? 'Allowed' : 'Blocked'}
            showChevron
            onClick={() => setPage('popups')}
          />
          <SettingsRow
            icon="BACK"
            title="Go back without reloading"
            subtitle={settings.goBackWithoutReload ? 'On' : 'Off'}
            showChevron
            onClick={() => setPage('go_back_no_reload')}
          />
        </SettingsSection>
      </div>
    </SettingsScaffold>
  );
};
