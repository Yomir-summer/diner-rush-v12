// 音效播放工具 —— 所有 UI 点击、取菜上菜、错误、贵宾弹窗音效的统一入口
// 采用"音频池"策略，避免短时间内重复触发时被 HTMLAudioElement 的互斥播放打断。

type SfxName = 'click' | 'pickup' | 'error' | 'vip' | 'countdown';

const SFX_SOURCES: Record<SfxName, string> = {
  click: '/audio/dianji.mp3',
  pickup: '/audio/qucai.mp3',
  error: '/audio/cuowu.mp3',
  vip: '/audio/guibin.mp3',
  countdown: '/audio/daojishi.mp3',
};

const SFX_VOLUMES: Record<SfxName, number> = {
  click: 0.55,
  pickup: 0.75,
  error: 0.7,
  vip: 0.8,
  countdown: 0.8,
};

// 每种音效的音频池（3 个实例足够应对快速连续点击）
const POOL_SIZE = 3;
const pools: Partial<Record<SfxName, HTMLAudioElement[]>> = {};
const poolCursor: Record<SfxName, number> = { click: 0, pickup: 0, error: 0, vip: 0, countdown: 0 };

function getPool(name: SfxName): HTMLAudioElement[] {
  if (!pools[name]) {
    const arr: HTMLAudioElement[] = [];
    for (let i = 0; i < POOL_SIZE; i++) {
      const audio = new Audio(SFX_SOURCES[name]);
      audio.preload = 'auto';
      audio.volume = SFX_VOLUMES[name];
      arr.push(audio);
    }
    pools[name] = arr;
  }
  return pools[name]!;
}

// 全局音效总开关（供设置面板使用，预留）
let sfxMuted = false;
export function setSfxMuted(muted: boolean) {
  sfxMuted = muted;
}
export function isSfxMuted() {
  return sfxMuted;
}

function playSfx(name: SfxName) {
  if (sfxMuted) return;
  try {
    const pool = getPool(name);
    const audio = pool[poolCursor[name]];
    poolCursor[name] = (poolCursor[name] + 1) % POOL_SIZE;
    audio.currentTime = 0;
    const p = audio.play();
    if (p && typeof (p as Promise<void>).catch === 'function') {
      (p as Promise<void>).catch(() => {/* 浏览器尚未允许自动播放，忽略 */});
    }
  } catch {
    // ignore
  }
}

export const playClickSfx = () => playSfx('click');
export const playPickupSfx = () => playSfx('pickup');
export const playErrorSfx = () => playSfx('error');
export const playVipSfx = () => playSfx('vip');
export const playCountdownSfx = () => playSfx('countdown');

/**
 * 初始化全局点击音效。
 * 对所有 <button> 元素的 click 事件自动触发 dianji.mp3。
 * 通过 capture=true 确保即使事件被 stopPropagation 也能响应。
 * 重复调用会幂等，返回的 cleanup 用于卸载。
 */
let globalClickBound = false;
export function installGlobalClickSfx(): () => void {
  if (globalClickBound) return () => {};
  globalClickBound = true;
  const handler = (e: Event) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    // 向上找最近的可交互元素：button / role=button / 带 data-sfx="click"
    const interactive = target.closest(
      'button, [role="button"], [data-sfx="click"]'
    );
    if (!interactive) return;
    // data-sfx="none" 可以显式跳过
    if ((interactive as HTMLElement).dataset?.sfx === 'none') return;
    // disabled 按钮不发声
    if (interactive instanceof HTMLButtonElement && interactive.disabled) return;
    playClickSfx();
  };
  document.addEventListener('click', handler, true);
  return () => {
    document.removeEventListener('click', handler, true);
    globalClickBound = false;
  };
}
