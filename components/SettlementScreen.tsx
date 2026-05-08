
import React, { useEffect } from 'react';
import { DailyReport } from '../types';
import { CheckCircle, XCircle, DollarSign } from 'lucide-react';

interface Props {
  report: DailyReport;
  onContinue: () => void;
}

const SettlementScreen: React.FC<Props> = ({ report, onContinue }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        e.preventDefault();
        e.stopPropagation();
        onContinue();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onContinue]);
  return (
    <div className="absolute inset-0 bg-splat-bg/90 backdrop-blur-xl flex items-center justify-center p-8 z-40 overflow-hidden">
      <div
        className="p-12 animate-pop"
        style={{
          width: 584,
          height: 717,
          backgroundImage: "url('/UI/tangchuang_02.png')",
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center',
        }}
      >
        <div className="text-center mb-12 whitespace-nowrap">
          <h2
            className="text-4xl font-bold text-white mb-3"
            style={{
              fontFamily: "'汉仪正圆-35简', sans-serif",
              textShadow: 'none',
              WebkitTextStroke: '0',
              transform: 'translateY(-20px)',
            }}
          >
            打烊啦！
          </h2>
          <p
            className="uppercase tracking-[0.3em] font-block"
            style={{ color: '#634331', fontSize: 18 }}
          >
            今日经营报告
          </p>
        </div>

        <div className="space-y-6 mb-14">
          <div className="flex items-center justify-between p-6 whitespace-nowrap" style={{ paddingRight: 14 }}>
            <div className="flex items-center gap-5">
              <div className="p-3 bg-splat-purple/20 rounded-2xl">
                <DollarSign size={24} className="text-splat-purple" />
              </div>
              <span className="font-block leading-none" style={{ color: '#634331', fontSize: 24 }}>金币收益</span>
            </div>
            <span className="text-4xl font-game flex items-center gap-1 leading-none" style={{ color: '#634331', marginRight: 20 }}>
              <img src="/UI/jinbi_01.png" alt="金币" style={{ width: 30, height: 30, objectFit: 'contain' }} />
              {report.earned}
            </span>
          </div>

          <div className="flex items-center justify-between p-6 whitespace-nowrap" style={{ paddingRight: 14, transform: 'translateY(7px)' }}>
            <div className="flex items-center gap-5">
              <div className="p-3 bg-splat-cyan/20 rounded-2xl">
                <CheckCircle size={24} className="text-splat-cyan" />
              </div>
              <span className="font-block leading-none" style={{ color: '#634331', fontSize: 24 }}>客流量</span>
            </div>
            <span className="text-4xl font-game leading-none" style={{ color: '#634331', marginRight: 20 }}>{report.served}</span>
          </div>

          <div className="flex items-center justify-between p-6 whitespace-nowrap" style={{ paddingRight: 14, transform: 'translateY(14px)' }}>
            <div className="flex items-center gap-5">
              <div className="p-3 bg-splat-yellow/20 rounded-2xl">
                <XCircle size={24} className="text-splat-yellow" />
              </div>
              <span className="font-block leading-none" style={{ color: '#634331', fontSize: 24 }}>差评数</span>
            </div>
            <span className="text-4xl font-game leading-none" style={{ color: '#634331', marginRight: 20 }}>{report.failed}</span>
          </div>
        </div>

        <div className="flex justify-center">
          <button
            onClick={onContinue}
            className="splat-button group flex items-center justify-center gap-4 px-12 py-4 md:px-16 md:py-6 text-splat-dark font-street text-2xl md:text-3xl active:scale-95 transition-all whitespace-nowrap relative w-full max-w-md"
            style={{ backgroundSize: '100% 100%' }}
          >
            <div className="absolute left-4 md:left-6 px-2 py-1 text-sm md:text-base font-block text-white pointer-events-none" style={{ backgroundColor: '#35271a', border: 'none', borderRadius: '12px' }}>ESC</div>
            返回
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettlementScreen;
