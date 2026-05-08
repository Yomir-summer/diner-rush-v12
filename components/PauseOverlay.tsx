import React, { useEffect } from 'react';
import { Play, RotateCcw, LogOut } from 'lucide-react';

interface Props {
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
}

const PauseOverlay: React.FC<Props> = ({ onResume, onRestart, onQuit }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        e.preventDefault();
        e.stopPropagation();
        onResume();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onResume]);
  return (
    <div className="absolute inset-0 bg-splat-bg/80 backdrop-blur-md flex items-center justify-center z-[300]">
      <div
        className="flex flex-col items-center text-center animate-pop"
        style={{
          width: 584,
          height: 717,
          padding: 40,
          gap: 20,
          backgroundImage: "url('/UI/tangchuang_03.png')",
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center',
          justifyContent: 'center',
        }}
      >
        <h2
          className="text-4xl font-street font-bold text-white mb-4 text-center"
          style={{
            textShadow: 'none',
            WebkitTextStroke: '0',
            transform: 'translateY(-102px)',
          }}
        >
          餐厅暂停
        </h2>

        <button
          onClick={onResume}
          className="flex items-center justify-center gap-4 font-street text-2xl active:scale-95 transition-all whitespace-nowrap"
          style={{
            width: 452,
            height: 89,
            backgroundImage: "url('/UI/yijianniu_02.png')",
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'center',
            color: '#2d1b0f',
            border: 'none',
          }}
        >
          <Play fill="currentColor" size={24} />
          继续餐厅
        </button>

        <button
          onClick={onRestart}
          className="flex items-center justify-center gap-4 font-street text-2xl active:scale-95 transition-all whitespace-nowrap"
          style={{
            width: 452,
            height: 89,
            backgroundImage: "url('/UI/erjianniu_02.png')",
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'center',
            color: '#ffffff',
            border: 'none',
          }}
        >
          <RotateCcw size={24} />
          重置今日
        </button>

        <button
          onClick={onQuit}
          className="flex items-center justify-center gap-4 font-street text-2xl active:scale-95 transition-all whitespace-nowrap"
          style={{
            width: 452,
            height: 89,
            backgroundImage: "url('/UI/erjianniu_02.png')",
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'center',
            color: '#ffffff',
            border: 'none',
          }}
        >
          <LogOut size={24} />
          结束餐厅
        </button>

        <p
          className="uppercase font-block tracking-[0.3em]"
          style={{ color: '#634331', fontSize: 16, marginTop: 32 }}
        >
          按 ESC 继续餐厅
        </p>
      </div>
    </div>
  );
};

export default PauseOverlay;
