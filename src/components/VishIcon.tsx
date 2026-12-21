import React from 'react';

export type VishIconType =
  | 'SEARCH'
  | 'LOCK'
  | 'INCOGNITO'
  | 'QR_SCAN'
  | 'RELOAD'
  | 'CLOSE'
  | 'BACK'
  | 'FORWARD'
  | 'HOME'
  | 'MENU'
  | 'NIGHT'
  | 'DAY'
  | 'BOOKMARKS'
  | 'HISTORY'
  | 'DOWNLOADS'
  | 'SHARE'
  | 'ADD_BOOKMARK'
  | 'DESKTOP'
  | 'TOOLS'
  | 'SETTINGS'
  | 'FIND'
  | 'IMAGES'
  | 'USER_AGENT'
  | 'CLEAR_DATA'
  | 'TEXT_SIZE'
  | 'TOOLBARS'
  | 'CUSTOMIZE'
  | 'ARROW_UP'
  | 'ARROW_DOWN'
  | 'ARROW_LEFT'
  | 'ARROW_RIGHT'
  | 'FILL_ARROW'
  | 'POWER'
  | 'MORE_VERT'
  | 'EDIT'
  | 'GRABBER'
  | 'EXTERNAL'
  | 'PLAY'
  | 'COPY'
  | 'SORT'
  | 'VIDEO'
  | 'AUDIO'
  | 'FILE'
  | 'PLUS'
  | 'EYE'
  | 'EYE_OFF'
  | 'BAN'
  | 'INFO'
  | 'LINK'
  | 'TAB_BG'
  | 'TAB_PLUS'
  | 'IMAGE_PLUS'
  | 'COPY_IMAGE'
  | 'SHARE_ARROW'
  | 'SEARCH_IMAGE'
  | 'SELECT_TEXT'
  | 'TRASH'
  | 'TRANSLATE'
  | 'VOLUME_OFF'
  | 'VOLUME_UP'
  | 'SHIELD_CHECK'
  | 'SHIELD_ALERT'
  | 'GLOBE'
  | 'DNS'
  | 'FINGERPRINT'
  | 'SCREENSHOT_OFF'
  | 'KEYBOARD'
  | 'CLIPBOARD_OFF'
  | 'AUTOFILL'
  | 'AUTOFILL_SERVICE'
  | 'METERED'
  | 'VIDEO_OFF'
  | 'IMAGE_OFF'
  | 'PAUSE_BOX'
  | 'CODE'
  | 'PALETTE'
  | 'SPEED'
  | 'SEARCH_OFF'
  | 'UNLOCK'
  | 'CHECK_CIRCLE'
  | 'CHEVRON_RIGHT'
  | 'PIN'
  | 'UNPIN'
  | 'GROUP_ADD'
  | 'ARCHIVE'
  | 'LIST_VIEW'
  | 'DRAG_HANDLE'
  | 'CHECK'
  | 'TAB'
  | 'SELECT_CHECK'
  | 'FOLDER'
  | 'EXPAND'
  | 'SHRINK'
  | 'PASTE'
  | 'FOLDER_OPEN'
  | 'PAUSE'
  | 'REPLAY_10'
  | 'FORWARD_10'
  | 'BRIGHTNESS'
  | 'VOLUME_DOWN'
  | 'ASPECT_FIT'
  | 'FULLSCREEN'
  | 'FULLSCREEN_EXIT';

const MATERIAL_SYMBOL_MAP: Record<VishIconType, string> = {
  SEARCH: 'search',
  LOCK: 'lock',
  UNLOCK: 'lock_open',
  INCOGNITO: 'domino_mask',
  QR_SCAN: 'qr_code_scanner',
  RELOAD: 'refresh',
  CLOSE: 'close',
  BACK: 'chevron_left',
  FORWARD: 'chevron_right',
  HOME: 'home',
  MENU: 'menu',
  MORE_VERT: 'more_vert',
  GRABBER: 'video_library',
  NIGHT: 'dark_mode',
  DAY: 'light_mode',
  BOOKMARKS: 'bookmark',
  ADD_BOOKMARK: 'bookmark_add',
  HISTORY: 'history',
  DOWNLOADS: 'download',
  SHARE: 'share',
  DESKTOP: 'desktop_windows',
  TOOLS: 'grid_view',
  SETTINGS: 'settings',
  FIND: 'find_in_page',
  IMAGES: 'image',
  USER_AGENT: 'badge',
  CLEAR_DATA: 'delete_sweep',
  TEXT_SIZE: 'text_fields',
  TOOLBARS: 'view_agenda',
  CUSTOMIZE: 'tune',
  ARROW_UP: 'keyboard_arrow_up',
  ARROW_DOWN: 'keyboard_arrow_down',
  ARROW_LEFT: 'arrow_back',
  ARROW_RIGHT: 'arrow_forward',
  FILL_ARROW: 'north_west',
  POWER: 'power_settings_new',
  EDIT: 'edit',
  EXTERNAL: 'open_in_new',
  PLAY: 'play_arrow',
  COPY: 'content_copy',
  SORT: 'sort',
  VIDEO: 'movie',
  AUDIO: 'music_note',
  FILE: 'description',
  PLUS: 'add',
  EYE: 'visibility',
  EYE_OFF: 'visibility_off',
  BAN: 'block',
  INFO: 'info',
  LINK: 'link',
  TAB_BG: 'tab_move',
  TAB_PLUS: 'add_box',
  IMAGE_PLUS: 'add_photo_alternate',
  COPY_IMAGE: 'file_copy',
  SHARE_ARROW: 'forward',
  SEARCH_IMAGE: 'image_search',
  SELECT_TEXT: 'select_all',
  TRASH: 'delete',
  TRANSLATE: 'translate',
  VOLUME_OFF: 'volume_off',
  VOLUME_UP: 'volume_up',
  SHIELD_CHECK: 'verified_user',
  SHIELD_ALERT: 'gpp_maybe',
  GLOBE: 'language',
  DNS: 'dns',
  FINGERPRINT: 'fingerprint',
  SCREENSHOT_OFF: 'no_photography',
  KEYBOARD: 'keyboard',
  CLIPBOARD_OFF: 'content_paste_off',
  AUTOFILL: 'password',
  AUTOFILL_SERVICE: 'manage_accounts',
  METERED: 'signal_cellular_alt',
  VIDEO_OFF: 'videocam_off',
  IMAGE_OFF: 'hide_image',
  PAUSE_BOX: 'pause_circle',
  CODE: 'code',
  PALETTE: 'palette',
  SPEED: 'speed',
  SEARCH_OFF: 'search_off',
  CHECK_CIRCLE: 'check_circle',
  CHEVRON_RIGHT: 'chevron_right',
  PIN: 'keep',
  UNPIN: 'keep_off',
  GROUP_ADD: 'create_new_folder',
  ARCHIVE: 'archive',
  LIST_VIEW: 'view_list',
  DRAG_HANDLE: 'drag_indicator',
  CHECK: 'check',
  TAB: 'tab',
  SELECT_CHECK: 'select_check_box',
  FOLDER: 'folder',
  EXPAND: 'open_in_full',
  SHRINK: 'close_fullscreen',
  PASTE: 'content_paste',
  FOLDER_OPEN: 'folder_open',
  PAUSE: 'pause',
  REPLAY_10: 'replay_10',
  FORWARD_10: 'forward_10',
  BRIGHTNESS: 'brightness_6',
  VOLUME_DOWN: 'volume_down',
  ASPECT_FIT: 'fit_screen',
  FULLSCREEN: 'fullscreen',
  FULLSCREEN_EXIT: 'fullscreen_exit',
};

interface VishIconProps {
  type: VishIconType;
  size?: number;
  className?: string;
  color?: string;
  filled?: boolean;
  weight?: 300 | 350 | 400 | 500;
}

export const VishIcon: React.FC<VishIconProps> = ({
  type,
  size = 20,
  className = '',
  color = 'currentColor',
  filled = false,
  weight = 350,
}) => {
  const glyph = MATERIAL_SYMBOL_MAP[type];
  // Scale optical size gracefully for crisp stroke balance across compact & hero sizes
  const opticalSize = Math.max(20, Math.min(48, Math.round(size + 2)));
  // Render small icons slightly heavier so thin hairlines never vanish
  const resolvedWeight = size <= 16 ? Math.max(weight, 400) : weight;

  return (
    <span
      className={`material-symbols-rounded select-none shrink-0 ${className}`}
      style={{
        fontSize: `${size}px`,
        width: `${size}px`,
        height: `${size}px`,
        lineHeight: 1,
        color,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' ${resolvedWeight}, 'GRAD' 0, 'opsz' ${opticalSize}`,
      }}
      aria-hidden="true"
    >
      {glyph}
    </span>
  );
};

export const SearchEngineIcon: React.FC<{ engine: string; size?: number }> = ({
  engine,
  size = 18,
}) => {
  switch (engine) {
    case 'google':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
      );
    case 'brave':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#FB542B"
            d="M12 2L4.5 5.2l-.9 5.5 2.4 7.1L12 22l6-4.2 2.4-7.1-.9-5.5L12 2z"
          />
          <path
            fill="#FFFFFF"
            d="M12 6.2l-3.4 2.1 1 2.2L12 9.4l2.4 1.1 1-2.2L12 6.2zm-2.8 6.4l.8 2.6L12 16.7l2-1.5.8-2.6-2.8 1.2-2.8-1.2z"
          />
        </svg>
      );
    case 'duck_duck_go':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#DE5833" />
          <path
            fill="#FFFFFF"
            d="M12 5.5c-2.6 0-4.2 1.8-4.2 4.3 0 2.7 1 5.6 1.2 8.7h5.6c-.1-2.6-.3-4.7-.1-6.2 1.3.1 2.7-.2 2.7-1.1 0-.7-1-1-2.3-1-.2-2.7-1-4.7-2.9-4.7z"
          />
          <circle cx="11.2" cy="9.4" r="0.9" fill="#202124" />
          <path fill="#F4C430" d="M13 10.6c1.8 0 3.4.3 3.4 1.1 0 .7-1.5.9-3.1.8l-.3-1.9z" />
        </svg>
      );
    case 'startpage':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#6573FF" />
          <circle cx="10.8" cy="10.8" r="4" stroke="#FFFFFF" strokeWidth="2.1" fill="none" />
          <line x1="13.8" y1="13.8" x2="17" y2="17" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'bing':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#00A4EF"
            d="M6.5 3.5l3.6 1.3v11.1l5.2-3.1-2.5-1.2-1.5-3.8 7.2 2.5v3.6L9.7 20.5 6.5 18.7V3.5z"
          />
        </svg>
      );
    case 'yahoo':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#6001D2" />
          <path
            fill="#FFFFFF"
            d="M7.2 7.6h2.3l2.1 4.6 2.1-4.6h2.2l-3.8 7.8v2.6h-2v-2.6L7.2 7.6zm10.2 6.8a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2z"
          />
        </svg>
      );
    default:
      return <VishIcon type="SEARCH" size={size - 2} color="var(--vish-primary)" />;
  }
};
