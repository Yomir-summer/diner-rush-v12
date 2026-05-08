import React, { useEffect } from 'react';

interface Props {
  onContinue: () => void;
  onNewGame: () => void;
  onOpenSettings: () => void;
  hasProgress: boolean;
  disabled?: boolean;
}

const StartScreen: React.FC<Props> = ({ onContinue, onNewGame, onOpenSettings, hasProgress, disabled }) => {
  const containerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 尝试自动获取焦点，以确保键盘事件能被捕获
    if (containerRef.current) {
      containerRef.current.focus();
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (disabled) return;
      
      const isSpace = e.code === 'Space' || e.key === ' ';
      const isF = e.code === 'KeyF' || e.key === 'f' || e.key === 'F';

      if (isSpace) {
        e.preventDefault();
        if (hasProgress) {
          onContinue();
        } else {
          onNewGame();
        }
      } else if (isF && hasProgress) {
        e.preventDefault();
        onNewGame();
      }
    };

    // 绑定到 window 以确保能捕获到事件
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasProgress, onContinue, onNewGame, disabled]);

  return (
    <div 
      ref={containerRef}
      tabIndex={0}
      className="flex-1 flex flex-col items-center justify-center p-4 md:p-8 relative overflow-hidden outline-none"
    >
      {/* 背景循环视频 */}
      <video
        src="/UI/bg_02.mp4"
        autoPlay
        loop
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover -z-10"
      />

      {/* 视频之上叠加一层暗色蒙层，让前景文字更清晰 */}
      <div className="absolute inset-0 bg-black/30 pointer-events-none" />

      {/* 动态背景装饰：极速涂鸦 */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-20">
        <div className="absolute top-0 -left-1/4 w-[150%] h-64 bg-splat-yellow/20 rounded-full blur-[120px] animate-float" />
        <div className="absolute bottom-0 -left-1/4 w-[150%] h-80 bg-splat-purple/20 rounded-full blur-[150px] animate-float" style={{ animationDelay: '1s' }} />
      </div>

      <div className="relative text-center space-y-8 md:space-y-12 animate-pop">
        <div className="flex flex-col items-center">
          {/* 游戏标题图片（替代原黑色方框 + "极速上菜"文字） */}
          <img
            src="/UI/biaoti.png"
            alt="极速上菜"
            className="select-none pointer-events-none drop-shadow-2xl"
            style={{ width: '750px', height: '661px', transform: 'translateY(-100px) rotate(1.5deg)' }}
            draggable={false}
          />
        </div>

        {/* 副标题图片 —— 绝对定位于视口顶部 490px，水平居中 */}
        <img
          src="/UI/fubiaoti01.png"
          alt="副标题"
          className="select-none pointer-events-none drop-shadow-xl"
          style={{
            position: 'fixed',
            top: '490px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '560px',
            height: '125px',
            zIndex: 5,
          }}
          draggable={false}
        />
        
        <div className="flex flex-col items-center gap-4 md:gap-6">
          {hasProgress && (
            <button 
              onClick={onContinue}
              className="splat-button group flex items-center justify-center gap-4 md:gap-6 px-12 py-3 md:px-20 md:py-6 text-splat-dark font-street active:scale-95 transition-all duration-150 whitespace-nowrap w-full max-w-md relative"
              style={{ fontSize: '28px' }}
            >
              <div
                className="absolute left-4 md:left-6 px-2 py-1 font-block text-white pointer-events-none flex items-center justify-center"
                style={{ backgroundColor: '#35271a', borderRadius: '12px', fontSize: '14px' }}
              >
                SPACE
              </div>
              继续游戏
            </button>
          )}
          
          <button 
            onClick={onNewGame}
            className="splat-button group flex items-center justify-center gap-4 md:gap-6 px-12 py-3 md:px-20 md:py-6 text-splat-dark font-street active:scale-95 transition-all duration-150 whitespace-nowrap w-full max-w-md relative"
            style={{ fontSize: '28px' }}
          >
            <div
              className="absolute left-4 md:left-6 px-2 py-1 text-sm md:text-base font-block text-white pointer-events-none"
              style={{ backgroundColor: '#35271a', border: 'none', borderRadius: '12px' }}
            >
              {hasProgress ? 'F' : 'SPACE'}
            </div>
            新游戏
          </button>
        </div>
      </div>
    </div>
  );
};

export default StartScreen;
