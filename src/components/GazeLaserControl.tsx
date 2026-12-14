import { Eye, Flame } from 'lucide-react';
import { useI18n } from '../i18n/translations';

const COPY = {
  'zh-CN': { on: '开启电眼', off: '关闭电眼', idle: '开启电眼后用鼠标瞄准，面捕时跟随视线', live: '电眼跟随视线 · 再次点击关闭', waiting: '等待人脸 · 电眼已暂停' },
  'zh-TW': { on: '開啟電眼', off: '關閉電眼', idle: '開啟電眼後用滑鼠瞄準，面捕時跟隨視線', live: '電眼跟隨視線 · 再次點擊關閉', waiting: '等待人臉 · 電眼已暫停' },
  en: { on: 'Enable eye lasers', off: 'Disable eye lasers', idle: 'Enable lasers for pointer aim, or start face tracking for gaze aim', live: 'Lasers follow your gaze · Click again to stop', waiting: 'Waiting for a face · Lasers paused' },
  ja: { on: '目レーザー ON', off: '目レーザー OFF', idle: '顔トラッキングを開始して視線で照準', live: '視線で照準 · もう一度押して停止', waiting: '顔を待機中 · レーザー一時停止' },
  ko: { on: '눈 레이저 켜기', off: '눈 레이저 끄기', idle: '페이스 트래킹을 시작하고 시선으로 조준', live: '시선 추적 중 · 다시 누르면 종료', waiting: '얼굴 대기 중 · 레이저 일시 정지' },
};

export interface GazeLaserControlProps {
  enabled: boolean;
  trackingActive: boolean;
  faceDetected: boolean;
  onToggle: () => void;
  shortcut?: string;
}

export function GazeLaserControl({ enabled, trackingActive, faceDetected, onToggle, shortcut }: GazeLaserControlProps) {
  const { locale } = useI18n();
  const copy = COPY[locale];
  return (
    <div className="flex flex-col gap-1 shrink-0" data-gaze-laser-control>
      <button type="button" onClick={onToggle} aria-pressed={enabled}
        className="md3-interactive w-full min-h-9 px-3 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-default"
        style={{ background: enabled ? '#a92b20' : 'var(--md-sys-color-surface-container-high)',
          color: enabled ? '#fff3d6' : 'var(--md-sys-color-on-surface)' }}>
        {enabled ? <Flame className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        {enabled ? copy.off : copy.on}
        {shortcut && <kbd aria-hidden="true" className="studio-kbd">{shortcut}</kbd>}
      </button>
      <span role="status" className="text-[10px] leading-relaxed text-center text-[var(--md-sys-color-on-surface-variant)]">
        {enabled ? trackingActive ? faceDetected ? copy.live : copy.waiting : (locale === 'zh-CN' || locale === 'zh-TW' ? '电眼跟随鼠标 / 触控 · 开启面捕后跟随视线' : 'Pointer aim · Start face tracking for gaze aim') : copy.idle}
      </span>
    </div>
  );
}
