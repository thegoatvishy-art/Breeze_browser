import React, { useRef, useState } from 'react';
import { ModalDialog } from '../components/BrowserSheets';
import { VishIcon } from '../components/VishIcon';
import { SavedCredential } from '../state/extraDataModels';
import { VishSettingsState } from '../state/settingsModels';
import {
  SettingsRow,
  SettingsScaffold,
  SettingsSection,
  SettingsToggleRow,
} from './SettingsHelpers';

type PwSubPage = 'root' | 'passwords' | 'never_save';

export const SettingsPasswordsScreen: React.FC<{
  settings: VishSettingsState;
  credentials: SavedCredential[];
  onUpdateSettings: (fn: (s: VishSettingsState) => VishSettingsState) => void;
  onAdd: (host: string, user: string, pass: string) => void;
  onUpdate: (id: string, host: string, user: string, pass: string) => void;
  onDelete: (id: string) => void;
  onImportCsv: (csvText: string) => number;
  onExportCsv: () => string;
  onAddNeverSaveHost: (host: string) => void;
  onRemoveNeverSaveHost: (host: string) => void;
  onShowStatus: (msg: string) => void;
  onBack: () => void;
}> = ({
  settings,
  credentials,
  onUpdateSettings,
  onAdd,
  onUpdate,
  onDelete,
  onImportCsv,
  onExportCsv,
  onAddNeverSaveHost,
  onRemoveNeverSaveHost,
  onShowStatus,
  onBack,
}) => {
  const [page, setPage] = useState<PwSubPage>('root');
  const [search, setSearch] = useState('');
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [showExportWarning, setShowExportWarning] = useState(false);

  // Add / Edit credential modal
  const [editingCred, setEditingCred] = useState<SavedCredential | null>(null);
  const [showCredModal, setShowCredModal] = useState(false);
  const [host, setHost] = useState('');
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');

  // Never-save modal
  const [showAddNever, setShowAddNever] = useState(false);
  const [neverHost, setNeverHost] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openAddCred = () => {
    setEditingCred(null);
    setHost('');
    setUser('');
    setPass('');
    setShowCredModal(true);
  };

  const openEditCred = (c: SavedCredential) => {
    setEditingCred(c);
    setHost(c.host);
    setUser(c.username);
    setPass(c.password);
    setShowCredModal(true);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportCsv(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const triggerCsvExport = () => {
    const csv = onExportCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vish-passwords.csv';
    a.click();
    URL.revokeObjectURL(url);
    setShowExportWarning(false);
    onShowStatus('Passwords exported to vish-passwords.csv');
  };

  // --- Sub-screen: Passwords list ---
  if (page === 'passwords') {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? credentials.filter(
          (c) =>
            c.host.toLowerCase().includes(q) || c.username.toLowerCase().includes(q)
        )
      : credentials;

    return (
      <SettingsScaffold
        title="Passwords"
        onBack={() => {
          setSearch('');
          setPage('root');
        }}
        trailing={
          <button
            type="button"
            onClick={openAddCred}
            aria-label="Add password"
            className="w-10 h-10 flex items-center justify-center rounded-full cursor-pointer vish-icon-btn mr-1"
          >
            <VishIcon type="PLUS" size={21} />
          </button>
        }
      >
        {credentials.length > 0 && (
          <div className="px-4 pt-3 pb-1 shrink-0">
            <div
              className="flex items-center gap-2 px-3 h-9 rounded-full"
              style={{ backgroundColor: 'var(--vish-surface-variant)' }}
            >
              <VishIcon type="SEARCH" size={16} color="var(--vish-on-surface-variant)" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search passwords"
                className="flex-1 bg-transparent outline-none text-[14px]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="cursor-pointer opacity-70 hover:opacity-100"
                >
                  <VishIcon type="CLOSE" size={14} />
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto vish-scroll flex flex-col">
          {filtered.length === 0 ? (
            <div
              className="flex-1 flex items-center justify-center text-[22px] tracking-wide select-none"
              style={{ color: 'var(--vish-on-surface-variant)' }}
            >
              ¯\_(ツ)_/¯
            </div>
          ) : (
            <div className="py-1">
              {filtered.map((c) => {
                const shown = revealedId === c.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => openEditCred(c)}
                    className="px-5 py-3.5 flex items-center gap-2 vish-row-interactive cursor-pointer"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-[15px] font-medium truncate">{c.host}</div>
                      <div
                        className="text-[13px] truncate mt-0.5"
                        style={{ color: 'var(--vish-on-surface-variant)' }}
                      >
                        {c.username}
                      </div>
                      <div
                        className="text-[12px] truncate mt-0.5 font-mono"
                        style={{ color: shown ? 'var(--vish-on-surface)' : 'var(--vish-on-surface-variant)' }}
                      >
                        {shown ? c.password : '••••••••••'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRevealedId(shown ? null : c.id);
                      }}
                      aria-label={shown ? 'Hide password' : 'Show password'}
                      className="w-8 h-8 flex items-center justify-center rounded-full vish-icon-btn cursor-pointer"
                    >
                      <VishIcon
                        type={shown ? 'EYE_OFF' : 'EYE'}
                        size={17}
                        color="var(--vish-on-surface-variant)"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigator.clipboard?.writeText(c.password).catch(() => {});
                        onShowStatus('Password copied');
                      }}
                      aria-label="Copy password"
                      className="w-8 h-8 flex items-center justify-center rounded-full vish-icon-btn cursor-pointer"
                    >
                      <VishIcon type="COPY" size={16} color="var(--vish-on-surface-variant)" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(c.id);
                      }}
                      aria-label="Delete password"
                      className="w-8 h-8 flex items-center justify-center rounded-full vish-icon-btn cursor-pointer"
                    >
                      <VishIcon type="TRASH" size={16} color="var(--vish-danger-text)" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {showCredModal && (
          <ModalDialog
            title={editingCred ? 'Edit password' : 'Add password'}
            onDismiss={() => setShowCredModal(false)}
            footer={
              <>
                <button
                  type="button"
                  onClick={() => setShowCredModal(false)}
                  className="px-3 py-1.5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!host.trim() || !user.trim() || !pass}
                  onClick={() => {
                    if (editingCred) {
                      onUpdate(editingCred.id, host, user, pass);
                    } else {
                      onAdd(host, user, pass);
                    }
                    setShowCredModal(false);
                  }}
                  className="px-3 py-1.5 font-medium cursor-pointer disabled:opacity-40"
                  style={{ color: 'var(--vish-primary)' }}
                >
                  Save
                </button>
              </>
            }
          >
            <div className="flex flex-col gap-3">
              <input
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="Site (example.com)"
                autoFocus
                className="px-3 py-2 rounded-lg border bg-transparent outline-none text-[14px]"
                style={{ borderColor: 'var(--vish-outline)' }}
              />
              <input
                value={user}
                onChange={(e) => setUser(e.target.value)}
                placeholder="Username / Email"
                className="px-3 py-2 rounded-lg border bg-transparent outline-none text-[14px]"
                style={{ borderColor: 'var(--vish-outline)' }}
              />
              <input
                type="password"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                placeholder="Password"
                className="px-3 py-2 rounded-lg border bg-transparent outline-none text-[14px]"
                style={{ borderColor: 'var(--vish-outline)' }}
              />
            </div>
          </ModalDialog>
        )}
      </SettingsScaffold>
    );
  }

  // --- Sub-screen: Sites that never save passwords ---
  if (page === 'never_save') {
    const hosts = settings.neverSavePasswordHosts ?? [];
    return (
      <SettingsScaffold
        title="Sites that never save passwords"
        onBack={() => setPage('root')}
        trailing={
          <button
            type="button"
            onClick={() => {
              setNeverHost('');
              setShowAddNever(true);
            }}
            aria-label="Add site"
            className="w-10 h-10 flex items-center justify-center rounded-full cursor-pointer vish-icon-btn mr-1"
          >
            <VishIcon type="PLUS" size={21} />
          </button>
        }
      >
        <div className="flex-1 overflow-y-auto vish-scroll flex flex-col">
          {hosts.length === 0 ? (
            <div
              className="flex-1 flex items-center justify-center text-[22px] tracking-wide select-none"
              style={{ color: 'var(--vish-on-surface-variant)' }}
            >
              ¯\_(ツ)_/¯
            </div>
          ) : (
            <div className="py-1">
              {hosts.map((h) => (
                <div
                  key={h}
                  className="px-5 py-3.5 flex items-center gap-3 vish-row-interactive"
                >
                  <span className="flex-1 text-[15px] truncate">{h}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveNeverSaveHost(h)}
                    aria-label={`Remove ${h}`}
                    className="w-8 h-8 flex items-center justify-center rounded-full vish-icon-btn cursor-pointer"
                  >
                    <VishIcon type="CLOSE" size={15} color="var(--vish-on-surface-variant)" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {showAddNever && (
          <ModalDialog
            title="Add site"
            onDismiss={() => setShowAddNever(false)}
            footer={
              <>
                <button
                  type="button"
                  onClick={() => setShowAddNever(false)}
                  className="px-3 py-1.5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!neverHost.trim()}
                  onClick={() => {
                    onAddNeverSaveHost(neverHost);
                    setShowAddNever(false);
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
              value={neverHost}
              onChange={(e) => setNeverHost(e.target.value)}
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

  // --- Root Password manager: Exact 5 rows matching Via screenshot ---
  return (
    <SettingsScaffold title="Password manager" onBack={onBack}>
      <div className="flex-1 overflow-y-auto vish-scroll px-3.5 pb-8 pt-2 flex flex-col gap-5">
        <SettingsSection label="Saving & Vault">
          <SettingsToggleRow
            icon="LOCK"
            title="Offer to save passwords"
            subtitle="Prompt to save logins when signing in to websites"
            checked={settings.offerToSavePasswords}
            onChange={(v) => onUpdateSettings((s) => ({ ...s, offerToSavePasswords: v }))}
          />
          <SettingsRow
            icon="AUTOFILL"
            title="Passwords"
            subtitle={`${credentials.length} saved credential(s)`}
            showChevron
            onClick={() => setPage('passwords')}
          />
          <SettingsRow
            icon="BAN"
            title="Sites that never save passwords"
            subtitle={`${settings.neverSavePasswordHosts.length} excluded site(s)`}
            showChevron
            onClick={() => setPage('never_save')}
          />
        </SettingsSection>

        <SettingsSection label="Import & Export">
          <SettingsRow
            icon="PLUS"
            title="Import passwords"
            subtitle="Import passwords from a CSV file"
            showChevron
            onClick={() => fileInputRef.current?.click()}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportFile}
            className="hidden"
          />
          <SettingsRow
            icon="DOWNLOADS"
            title="Export passwords"
            subtitle="After you're done using the passwords file, delete it to avoid data leakage"
            showChevron
            onClick={() => setShowExportWarning(true)}
          />
        </SettingsSection>
      </div>

      {showExportWarning && (
        <ModalDialog
          title="Export passwords"
          onDismiss={() => setShowExportWarning(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setShowExportWarning(false)}
                className="px-3 py-1.5 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={triggerCsvExport}
                className="px-3 py-1.5 font-medium cursor-pointer"
                style={{ color: 'var(--vish-primary)' }}
              >
                Export
              </button>
            </>
          }
        >
          <p
            className="text-[14px] leading-[20px]"
            style={{ color: 'var(--vish-on-surface-variant)' }}
          >
            Your saved passwords ({credentials.length}) will be exported as a plain-text CSV file.
            After you're done using the passwords file, delete it to avoid data leakage.
          </p>
        </ModalDialog>
      )}
    </SettingsScaffold>
  );
};
