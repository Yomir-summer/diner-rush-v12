
import React from 'react';
import { ShieldAlert } from 'lucide-react';

interface Props {
  timeLeft: number;
  coins: number;
  day: number;
  onPause: () => void;
  onOpenGM: () => void;
}

const HUD: React.FC<Props> = ({ timeLeft, coins, day, onPause, onOpenGM }) => {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-[50]">
      {/* ============ 左上角：金币区 + 时间区（顶部与画面最上高度一致，不留内边距） ============ */}
      <div className="absolute top-0 left-0 flex items-start gap-3 pointer-events-none">
        {/* 金币区 199*160 */}
        <div
          className="relative pointer-events-auto animate-pop flex items-center justify-center"
          style={{
            width: 199,
            height: 160,
            backgroundImage: "url('/UI/hud/jinbiqu01.png')",
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
          }}
        >
          <div className="flex flex-col items-center justify-center" style={{ paddingTop: 14 }}>
            <img
              src="/UI/jinbi_01.png"
              alt="金币"
              style={{ width: 24, height: 24, objectFit: 'contain' }}
              draggable={false}
            />
            <div
              className="text-white leading-none"
              style={{ fontSize: 46, fontFamily: "'汉仪正圆-35简', sans-serif", fontWeight: 900, marginTop: 6 }}
            >
              {coins}
            </div>
          </div>
        </div>

        {/* 时间区（天数 + 倒计时，底图上下两个椭圆标签，分别居中对齐）16栠154 */}
        <div
          className="relative pointer-events-auto animate-pop"
          style={{
            width: 160,
            height: 154,
            backgroundImage: "url('/UI/hud/shijianqu01.png')",
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
            animationDelay: '0.1s',
          }}
        >
          {/* 上椭圆：第 X 天，中心 ≈ (80, 62) */}
          <div
            className="absolute leading-none whitespace-nowrap"
            style={{
              top: 62,
              left: '50%',
              transform: 'translate(-50%, -50%)',
              fontSize: 20,
              fontFamily: "'汉仪正圆-35简', sans-serif",
              fontWeight: 700,
              color: '#634331',
            }}
          >
            第 {day} 天
          </div>
          {/* 下椭圆：倒计时，中心 ≈ (80, 130) */}
          <div
            className={`absolute leading-none whitespace-nowrap ${timeLeft < 15 ? 'animate-pulse' : ''}`}
            style={{
              top: 130,
              left: '50%',
              transform: 'translate(-50%, -50%)',
              fontSize: 28,
              fontFamily: "'汉仪正圆-35简', sans-serif",
              fontWeight: 800,
              color: timeLeft < 15 ? '#ff6b6b' : '#ffffff',
            }}
          >
            {formatTime(timeLeft)}
          </div>
        </div>
      </div>

      {/* ============ 右上角：控制中心 + 暂停按钮 ============ */}
      <div className="absolute top-6 right-6 flex items-center gap-4 pointer-events-auto animate-pop" style={{ animationDelay: '0.2s' }}>
        {/* GM Trigger */}
        <button
          onClick={(e) => { e.stopPropagation(); onOpenGM(); }}
          className="splat-button-secondary px-6 py-3 flex items-center gap-2 group bg-splat-purple text-white"
        >
          <ShieldAlert size={20} className="text-white group-hover:scale-110 transition-transform" />
          <span className="font-game text-white text-xs hidden md:inline">控制中心</span>
        </button>

        {/* 暂停按钮 70*70（ESC 在上靠上边缘，双竖条图标在下、与底图居中对齐） */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onPause();
          }}
          className="relative hover:scale-105 active:scale-95 transition-transform"
          style={{
            width: 70,
            height: 70,
            background: 'url(/UI/hud/guanbi01.png) center/100% 100% no-repeat',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            color: '#634331',
          }}
        >
          {/* ESC 贴上边缘（下移4px） */}
          <div
            className="absolute"
            style={{
              top: 9,
              left: '50%',
              transform: 'translateX(-50%)',
              fontSize: 12,
              color: '#634331',
              fontFamily: "'汉仪正圆-35简', sans-serif",
              fontWeight: 800,
              letterSpacing: '0.05em',
              lineHeight: 1,
            }}
          >
            ESC
          </div>
          {/* 双竖条暂停图标（与底图居中对齐） */}
          <div
            className="absolute flex items-center justify-center"
            style={{
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              gap: 4,
              marginTop: 4,
            }}
          >
            <div style={{ width: 5, height: 18, background: '#634331', borderRadius: 1 }} />
            <div style={{ width: 5, height: 18, background: '#634331', borderRadius: 1 }} />
          </div>
        </button>
      </div>

      {/* ============ 左下角：按键提示（只用底图，去除描边和深色面板） ============ */}
      <div className="absolute bottom-8 left-8 pointer-events-auto">
        <div
          className="relative flex items-center gap-8 animate-pop"
          style={{
            animationDelay: '0.3s',
            backgroundImage: "url('/UI/hud/anjian01.png')",
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
            padding: '16px 28px',
            minWidth: 320,
          }}
        >
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              {['W', 'A', 'S', 'D'].map(key => (
                <kbd
                  key={key}
                  className="flex items-center justify-center rounded-md"
                  style={{
                    width: 24,
                    height: 24,
                    background: 'rgba(255,255,255,0.12)',
                    color: '#ffffff',
                    fontSize: 11,
                    fontFamily: "'汉仪正圆-45简', sans-serif",
                    fontWeight: 700,
                    border: 'none',
                    boxShadow: 'none',
                  }}
                >
                  {key}
                </kbd>
              ))}
            </div>
            <span style={{ fontSize: 11, color: '#ffffff', fontFamily: "'汉仪正圆-45简', sans-serif", letterSpacing: '0.1em' }}>
              移动
            </span>
          </div>

          <div className="flex items-center gap-3">
            <kbd
              className="flex items-center justify-center rounded-md"
              style={{
                padding: '0 10px',
                height: 24,
                background: 'rgba(255,255,255,0.12)',
                color: '#ffffff',
                fontSize: 11,
                fontFamily: "'汉仪正圆-45简', sans-serif",
                fontWeight: 700,
                border: 'none',
                boxShadow: 'none',
              }}
            >
              SHIFT
            </kbd>
            <span style={{ fontSize: 11, color: '#ffffff', fontFamily: "'汉仪正圆-45简', sans-serif", letterSpacing: '0.1em' }}>
              冲刺
            </span>
          </div>

          <div className="flex items-center gap-3">
            <kbd
              className="flex items-center justify-center rounded-md"
              style={{
                padding: '0 12px',
                height: 24,
                background: 'rgba(255,255,255,0.12)',
                color: '#ffffff',
                fontSize: 11,
                fontFamily: "'汉仪正圆-45简', sans-serif",
                fontWeight: 700,
                border: 'none',
                boxShadow: 'none',
              }}
            >
              SPACE
            </kbd>
            <span style={{ fontSize: 11, color: '#ffffff', fontFamily: "'汉仪正圆-45简', sans-serif", letterSpacing: '0.1em' }}>
              交互
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HUD;
