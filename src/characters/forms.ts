import type { CharacterId, CharacterPack, PackLocale } from './types';

/**
 * Next form in the pack's own `forms` cycle, or null when the pack has no alternate forms or the
 * next one is not installed. Pure data: no character is hardcoded here.
 */
export function resolveNextFormId(
  pack: CharacterPack,
  isAvailable: (id: CharacterId) => boolean
): CharacterId | null {
  const forms = pack.forms;
  if (!forms || forms.length < 2) return null;
  const idx = forms.indexOf(pack.id);
  for (let step = 1; step < forms.length; step++) {
    const candidate = forms[(Math.max(0, idx) + step) % forms.length];
    if (candidate !== pack.id && isAvailable(candidate)) return candidate;
  }
  return null;
}

export const FORM_SWITCH_LABEL: Record<PackLocale, string> = {
  'zh-CN': '切换形态',
  'zh-TW': '切換形態',
  en: 'Switch form',
  ja: 'フォーム切替',
  ko: '폼 전환',
};
