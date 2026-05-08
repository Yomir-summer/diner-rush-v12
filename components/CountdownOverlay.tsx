import React from 'react';

interface CountdownOverlayProps {
  text: string;
}

const CountdownOverlay: React.FC<CountdownOverlayProps> = ({ text }) => {
  return (
    <div className="absolute inset-0 z-[100] flex items-center justify-center pointer-events-none">
      <div 
        key={text} 
        className="text-8xl md:text-9xl graffiti-text drop-shadow-[0_0_30px_rgba(255,246,224,0.8)]"
        style={{
          animation: 'zoomIn 0.5s ease-out forwards',
          fontFamily: "'汉仪正圆-35简', 'PingFang SC', sans-serif",
          fontWeight: 900,
          letterSpacing: '0.05em',
          color: '#fff6e0',
        }}
      >
        {text}
      </div>
      <style>{`
        @keyframes zoomIn {
          0% { transform: scale(0.5); opacity: 0; }
          70% { transform: scale(1.1); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default CountdownOverlay;
