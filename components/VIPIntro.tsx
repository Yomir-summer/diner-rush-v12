
import React, { useEffect, useState } from 'react';
import { VIPProfile } from '../types';

/**
 * 贵宾立绘映射：VIPProfile.id → /UI/vip/<拼音>.png（尺寸 350*390，透明 PNG）
 * 资源位于 public/UI/vip/ 下，文件名与拼音一一对应
 *  - v1  鱼干爷爷        → yugangyeye.png
 *  - v2  小鲑鱼          → xiaoguiyu.png
 *  - v3  麻辣鱿物-萤     → malayouwu_ying.png
 *  - v4  麻辣鱿物-亚     → malayouwu_ya.png
 *  - v5  鱼浆帮-莎莎     → yujiangbang_sasha.png
 *  - v14 鱼浆帮-曼曼     → yujiangbang_manman.png
 *  - v15 鱼浆帮-鬼福     → yujiangbang_guifu.png
 */
const VIP_PORTRAIT_MAP: Record<string, string> = {
  v1: '/UI/vip/yugangyeye.png',
  v2: '/UI/vip/xiaoguiyu.png',
  v3: '/UI/vip/malayouwu_ying.png',
  v4: '/UI/vip/malayouwu_ya.png',
  v5: '/UI/vip/yujiangbang_sasha.png',
  v14: '/UI/vip/yujiangbang_manman.png',
  v15: '/UI/vip/yujiangbang_guifu.png',
};

interface Props {
  vip: VIPProfile;
  onComplete: () => void;
  /** 调试模式：锁定弹窗在画面上不自动消失 (GM: show vip) */
  lockOnScreen?: boolean;
}

const VIPIntro: React.FC<Props> = ({ vip, onComplete, lockOnScreen = false }) => {
  const [stage, setStage] = useState<'flash' | 'intro' | 'out'>('flash');

  useEffect(() => {
    // Stage 1: Initial flash (80ms)
    const timer1 = setTimeout(() => setStage('intro'), 80);

    // 调试锁定模式：只执行 flash -> intro，不自动退出
    if (lockOnScreen) {
      const handleKeyDown = (e: KeyboardEvent) => {
        // 锁定模式下 Esc 也不关闭，必须通过 GM "hide vip" 命令
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        clearTimeout(timer1);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }

    // Stage 2: Stay on screen for roughly 2.5s, then start 'out' animation (at 2.6s)
    const timer2 = setTimeout(() => setStage('out'), 2600);

    // Stage 3: Complete the full sequence (at 3s)
    const timer3 = setTimeout(() => onComplete(), 3000);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onComplete();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onComplete, lockOnScreen]);

  return (
    <div className="absolute inset-0 z-[250] flex items-center justify-center overflow-hidden pointer-events-auto">
      {/* 1. Flash layer */}
      {stage === 'flash' && <div className="absolute inset-0 bg-splat-yellow z-[120]" />}

      {/* 1.5 模糊遮罩层 - 底图下面的一层毛玻璃 + 半透明暗化，让后方游戏画面虚化，聚焦弹窗内容 */}
      <div
        className={`absolute inset-0 transition-opacity duration-300 ${stage === 'intro' ? 'opacity-100' : 'opacity-0'}`}
        style={{
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          backgroundColor: 'rgba(0, 0, 0, 0.35)',
          zIndex: 0,
        }}
      />

      {/* 2. 贵宾底图：铺满整个视口宽度（100vw），垂直居中。让画面左右无黑边。
           底图原图 2572*1137，按视口宽度等比缩放，高度 auto */}
      <img
        src="/UI/guibindibu01.png?v=2"
        alt="vip-bg"
        className={`absolute left-0 top-1/2 select-none pointer-events-none transition-opacity duration-300 ${stage === 'intro' ? 'opacity-100' : 'opacity-0'}`}
        style={{
          width: '100vw',
          height: 'auto',
          transform: 'translateY(-50%)',
          zIndex: 1,
        }}
        draggable={false}
      />

      {/* 2.5 VIP 立绘容器：独立使用 1920×1080 设计基准容器，保证立绘位置与 UI 文字坐标系一致 */}
      <div
        className={`absolute left-1/2 top-1/2 overflow-visible pointer-events-none transition-opacity duration-300 ${stage === 'intro' ? 'opacity-100' : 'opacity-0'}`}
        style={{
          width: '1920px',
          height: '1080px',
          transform: 'translate(-50%, -50%)',
          zIndex: 2,
        }}
      >
        {/* VIP 立绘：在 1920×1080 容器内绝对定位 */}
        {VIP_PORTRAIT_MAP[vip.id] && (
          <img
            src={VIP_PORTRAIT_MAP[vip.id]}
            alt={`vip-portrait-${vip.id}`}
            draggable={false}
            className="absolute select-none"
            style={{
              top: '400px',
              left: '262px',
              width: '350px',
              height: '390px',
              objectFit: 'contain',
              zIndex: 100,
            }}
          />
        )}
      </div>

      {/* 3. Dynamic Comic Stripes - 已移除（用户要求）*/}

      {/* 4. Main Content Section - zIndex:10 高于底图(1)与立绘容器(2)，确保文字内容可见 */}
      <div
        className={`relative flex flex-col items-center gap-8 max-w-6xl transition-all duration-300 ${stage === 'intro' ? 'opacity-100' : 'opacity-0 scale-95 translate-y-10'}`}
        style={{ zIndex: 10 }}
      >
        
        {/* VIP 到访大字标题 - 字号90px，整体下移22px（16+6）*/}
        <div className={`relative ${stage === 'intro' ? 'animate-pop' : ''}`} style={{ marginTop: '22px' }}>
          <h3
            className="text-white graffiti-text uppercase tracking-tighter text-center"
            style={{ fontFamily: "'汉仪正圆-35简', sans-serif", fontWeight: 'bold', fontSize: '90px', lineHeight: 1.1 }}
          >
            餐厅贵宾降临 !
          </h3>
          <div className="absolute -inset-2 bg-splat-yellow/20 blur-xl rounded-full -z-10 animate-pulse" />
        </div>

        <div className="flex items-center gap-16">
          {/* VIP Portrait Section - 按用户要求已移除 Trophy 奖杯 和 Sparkles 黑底+星星装饰块，保留占位容器维持布局 */}
          <div className={`relative group w-80 h-80 flex items-center justify-center ${stage === 'intro' ? 'animate-street' : ''}`}>
          </div>

          {/* Text Info Section */}
          <div className="flex flex-col gap-6 text-left">
            {/* Tags with Pop animation - 固定尺寸 138*63px，背景 guibinbiaoqian02.png，无描边无投影；整体下移 6px + wrapper 左移 180px 并 justify-center 让标签在 wrapper 内居中，与大标题中轴对齐 */}
            <div className="flex gap-4 justify-center" style={{ marginTop: '6px', transform: 'translateX(-180px)' }}>
              {vip.tags.map((tag, i) => (
                <span
                  key={tag}
                  className={`inline-flex items-center justify-center text-white text-3xl italic ${stage === 'intro' ? 'animate-pop' : ''}`}
                  style={{
                    animationDelay: `${i * 150 + 600}ms`,
                    fontFamily: "'汉仪正圆-35简', sans-serif",
                    fontWeight: 'normal',
                    width: '138px',
                    height: '63px',
                    backgroundImage: "url('/UI/guibinbiaoqian02.png')",
                    backgroundSize: '100% 100%',
                    backgroundRepeat: 'no-repeat',
                    backgroundPosition: 'center',
                    flex: '0 0 auto',
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
            
            {/* Name with Heavy Pop animation - 字色 #634331；外层 wrapper 负责 translateX(-180px) 与中轴对齐，内层 h2 负责 animate-pop 动效，避免动画 forwards 覆盖位移 */}
            <div style={{ transform: 'translateX(-180px)' }}>
              <h2
                className={`text-8xl graffiti-text tracking-tighter text-center ${stage === 'intro' ? 'animate-pop' : ''}`}
                style={{
                  animationDelay: '400ms',
                  fontFamily: "'汉仪正圆-35简', sans-serif",
                  fontWeight: 'bold',
                  color: '#634331',
                }}
              >
                {vip.name}
              </h2>
            </div>            
            {/* Description - 视觉左移 180px 与大标题中轴对齐；上移 2px（marginTop 6px） */}
            <p
              className={`text-2xl text-gray-400 italic max-w-xl text-center mx-auto transition-all duration-500 delay-800 ${stage === 'intro' ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-10'}`}
              style={{
                fontFamily: "'汉仪正圆-35简', sans-serif",
                fontWeight: 'normal',
                marginTop: '6px',
                transform: 'translateX(-180px)',
              }}
            >
              {vip.description}
            </p>

            {/* Bonus Cards - 固定尺寸 275*84px，背景 buffbiaoqian01.png，无描边无投影；字号 30px + 微倾斜（保留弹出动效）； wrapper 左移 180px 并 justify-center 让加成卡在 wrapper 内居中，与大标题中轴对齐 */}
            <div
              className={`mt-6 flex gap-6 justify-center transition-all duration-500 delay-1000 ${stage === 'intro' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}
              style={{ transform: 'translateX(-180px)' }}
            >
              <div
                className="inline-flex items-center justify-center text-splat-dark rotate-3"
                style={{
                  fontFamily: "'汉仪正圆-35简', sans-serif",
                  fontWeight: 'normal',
                  fontSize: '30px',
                  width: '275px',
                  height: '84px',
                  backgroundImage: "url('/UI/buffbiaoqian01.png')",
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'center',
                  flex: '0 0 auto',
                }}
              >
                金币加成 x{vip.tipMultiplier}
              </div>
              <div
                className="inline-flex items-center justify-center text-splat-dark -rotate-2"
                style={{
                  fontFamily: "'汉仪正圆-35简', sans-serif",
                  fontWeight: 'normal',
                  fontSize: '30px',
                  width: '275px',
                  height: '84px',
                  backgroundImage: "url('/UI/buffbiaoqian01.png')",
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'center',
                  flex: '0 0 auto',
                }}
              >
                品质要求: {vip.patienceMultiplier < 1 ? '极高' : '极低'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VIPIntro;
