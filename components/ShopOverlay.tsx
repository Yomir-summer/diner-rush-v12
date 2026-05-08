import React, { useState, useEffect } from 'react';
import { PlayerStats, FoodType } from '../types';
import { UPGRADES, FOOD_DATA, FOOD_ICONS, FOOD_NAMES } from '../constants';
import { ArrowRight, Table, Sparkles, ChefHat, Coins, ShieldAlert, Users, X, Info, Footprints, Lock } from 'lucide-react';

interface Props {
  stats: PlayerStats;
  onUpgrade: (type: string, cost: number) => boolean;
  onStartDay: () => void;
  onOpenGM: () => void;
  onOpenStaff: () => void;
  disabled?: boolean;
}

const ShopOverlay: React.FC<Props> = ({ stats, onUpgrade, onStartDay, onOpenGM, onOpenStaff, disabled }) => {
  const [showMenu, setShowMenu] = useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.focus();
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (disabled) return;
      
      if ((e.key === 'Escape' || e.keyCode === 27) && showMenu) {
        e.preventDefault();
        e.stopPropagation();
        setShowMenu(false);
        return;
      }

      const isSpace = e.code === 'Space' || e.key === ' ';
      if (isSpace && !showMenu) {
        e.preventDefault();
        onStartDay();
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showMenu, disabled, onStartDay]);
  const tableCost = UPGRADES.NEW_TABLE.cost(stats.tablesUnlocked);
  const decorCost = UPGRADES.DECOR.cost(stats.decorLevel);
  
  const nextRecipe = [FoodType.RAMEN, FoodType.SUSHI, FoodType.PIZZA, FoodType.STEAK, FoodType.LOBSTER, FoodType.CAVIAR].find(r => !stats.recipesUnlocked.includes(r));
  const recipeCost = nextRecipe ? UPGRADES.NEW_RECIPE.cost(stats.recipesUnlocked.length) : 0;

  return (
    <div 
      ref={containerRef}
      tabIndex={0}
      className="flex-1 overflow-y-auto flex flex-col items-center p-4 md:p-8 relative outline-none"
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

      {/* 视频之上叠加一层暗色蒙层，让前景内容更清晰 */}
      <div className="absolute inset-0 bg-black/40 pointer-events-none" />

      <div className="relative w-full max-w-5xl flex flex-col gap-6 md:gap-8 animate-pop">
        <header className="flex justify-between items-center pb-4 md:pb-6 relative">
          <img
            src="/UI/zhuangshixian01.png"
            alt="装饰线"
            className="absolute left-1/2 pointer-events-none select-none"
            style={{ width: '1148px', height: '7px', maxWidth: 'none', bottom: 0, transform: 'translate(-50%, -12px)' }}
            draggable={false}
          />
          <div className="flex items-center gap-4 md:gap-6" style={{ marginTop: '16px' }}>
            <div className="whitespace-nowrap flex flex-col items-start">
              <img
                src="/UI/biaoti_01.png"
                alt="餐厅休息中"
                className="w-auto mb-1 select-none pointer-events-none drop-shadow-lg"
                style={{ height: '88px', transform: 'translateY(6px)' }}
                draggable={false}
              />
              <p className="text-sm md:text-base text-white font-block uppercase tracking-widest" style={{ marginTop: '-2px', marginLeft: '85px' }}>花金币提升餐厅各项指标</p>
            </div>
          </div>
          <div
            className="px-6 py-3 md:px-8 md:py-4 flex items-center gap-3 whitespace-nowrap bg-no-repeat bg-center"
            style={{
              backgroundImage: `url('/UI/huobi_01.png')`,
              backgroundSize: '100% 100%',
              minWidth: '140px',
              minHeight: '60px',
              boxShadow: 'none',
              border: 'none',
              marginTop: '32px',
              transform: 'translate(-10px, 0)'
            }}
          >
            <img src="/UI/jinbi_01.png" alt="金币" className="w-6 h-6 md:w-8 md:h-8" style={{ objectFit: 'contain', transform: 'translateY(5px)' }} draggable={false} />
            <span className="font-street text-white" style={{ fontSize: '24px', textShadow: 'none', transform: 'translateY(5px)', display: 'inline-block' }}>{stats.coins}</span>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10" style={{ transform: 'translateY(-30px)' }}>
          <div className="splat-panel relative p-8 md:p-10 flex flex-col justify-end bg-transparent hover:scale-[1.02] transition-transform min-h-[400px] md:min-h-[440px]"
               style={{ backgroundImage: `url("https://zhiyan-ai-agent-with-1258344702.cos.ap-guangzhou.tencentcos.cn/copilot/894ea1f4-4891-48e4-b91f-e171f0aeea49/image-019da663004d733f8b67d10458c5b8df.png")`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat', boxShadow: 'none', border: 'none' }}>
            <h3 className="absolute left-0 right-0 text-xl md:text-2xl font-street font-bold drop-shadow-sm text-center pointer-events-none" style={{ top: '40%', color: '#1A1A1A' }}>{UPGRADES.NEW_TABLE.name}</h3>
            <p className="absolute left-0 right-0 font-block leading-tight text-center px-8 md:px-12 pointer-events-none" style={{ top: '48%', color: '#3a3a3a', fontSize: '16px', transform: 'translateY(4px)' }}>{UPGRADES.NEW_TABLE.description}</p>
            <p className="absolute left-0 right-0 font-block uppercase tracking-wider text-center px-6 md:px-10 pointer-events-none" style={{ top: '58%', color: '#FFFFFF', fontSize: '16px', transform: 'translateY(44px)' }}>
              增加 <span className="font-street" style={{ color: '#FFFFFF', fontSize: '18px' }}>2</span> 个座位
            </p>
            <button 
              disabled={stats.coins < tableCost || stats.tablesUnlocked >= 8} 
              onClick={() => onUpgrade('table', tableCost)} 
              className="splat-button py-2 md:py-3 font-street disabled:opacity-30 transition-all whitespace-nowrap text-white flex items-center justify-center gap-2"
              style={{ width: 'calc(100% + 20px)', marginLeft: '-10px', transform: 'translateY(20px)', backgroundSize: '100% 100%', fontSize: '24px' }}
            >
              {stats.tablesUnlocked >= 8 ? (
                '容量已满'
              ) : (
                <>
                  <img src="/UI/jinbi_01.png" alt="金币" style={{ width: 24, height: 24, objectFit: 'contain' }} draggable={false} />
                  <span>{tableCost}</span>
                </>
              )}
            </button>
          </div>

          <div className="splat-panel relative p-8 md:p-10 flex flex-col justify-end bg-transparent hover:scale-[1.02] transition-transform min-h-[400px] md:min-h-[440px]"
               style={{ backgroundImage: `url("https://zhiyan-ai-agent-with-1258344702.cos.ap-guangzhou.tencentcos.cn/copilot/2766586f-e2c4-444f-b830-5c658c95311b/image-019da66183f9733f8b6786a1f84da9d1.png")`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat', boxShadow: 'none', border: 'none' }}>
            <h3 className="absolute left-0 right-0 text-xl md:text-2xl font-street font-bold drop-shadow-sm text-center pointer-events-none" style={{ top: '41%', color: '#1A1A1A', transform: 'translateX(-6px)' }}>{UPGRADES.DECOR.name}</h3>
            <p className="absolute left-0 right-0 font-block leading-tight text-center px-8 md:px-12 pointer-events-none" style={{ top: '48%', color: '#3a3a3a', fontSize: '16px', transform: 'translate(-6px, 4px)' }}>
              用街头涂鸦装点餐厅<br />增加小费收入
            </p>
            <p className="absolute left-0 right-0 font-block uppercase tracking-wider text-center px-6 md:px-10 pointer-events-none flex items-center justify-center gap-1" style={{ top: '58%', color: '#FFFFFF', fontSize: '16px', transform: 'translate(-6px, 44px)' }}>
              小费收入增加 <span className="font-street" style={{ color: '#FFFFFF', fontSize: '18px' }}>20%</span>
            </p>
            <button 
              disabled={stats.coins < decorCost} 
              onClick={() => onUpgrade('decor', decorCost)} 
              className="splat-button py-2 md:py-3 font-street disabled:opacity-30 transition-all whitespace-nowrap text-white flex items-center justify-center gap-2"
              style={{ width: 'calc(100% + 20px)', marginLeft: '-15px', transform: 'translateY(20px)', backgroundSize: '100% 100%', fontSize: '24px' }}
            >
              <img src="/UI/jinbi_01.png" alt="金币" style={{ width: 24, height: 24, objectFit: 'contain' }} draggable={false} />
              <span>{decorCost}</span>
            </button>
          </div>

          <div className="splat-panel relative p-8 md:p-10 flex flex-col justify-end bg-transparent hover:scale-[1.02] transition-transform min-h-[400px] md:min-h-[440px]"
               style={{ backgroundImage: `url("https://zhiyan-ai-agent-with-1258344702.cos.ap-guangzhou.tencentcos.cn/copilot/fb3653a7-2baf-448e-bd2e-504b0c60d3ca/image-019da6599cef733f8b66c922a652a7d7.png")`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat', boxShadow: 'none', border: 'none' }}>
            <h3 className="absolute left-0 right-0 text-xl md:text-2xl font-street font-bold drop-shadow-sm text-center pointer-events-none" style={{ top: '41%', color: '#1A1A1A', transform: 'translateX(-14px)' }}>{UPGRADES.NEW_RECIPE.name}</h3>
            <p className="absolute left-0 right-0 font-block leading-tight text-center px-8 md:px-12 pointer-events-none" style={{ top: '48%', color: '#3a3a3a', fontSize: '16px', transform: 'translate(-14px, 4px)' }}>{nextRecipe ? <>解锁 <strong style={{ fontWeight: 900 }}>{FOOD_NAMES[nextRecipe]}</strong></> : '全部解锁'}</p>
            <div className="absolute left-0 right-0 flex justify-center" style={{ top: '57%', transform: 'translate(-14px, 40px)' }}>
              <button 
                onClick={() => setShowMenu(true)}
                className="splat-button-secondary inline-flex items-center gap-1.5 text-white font-block uppercase tracking-wider hover:text-white transition-all hover:scale-105 active:scale-95 bg-black/70 px-8 py-3 rounded-lg border border-white/10 focus:outline-none pointer-events-auto"
                style={{ fontSize: '16px' }}
              >
                菜单总览
              </button>
            </div>
            <button 
              disabled={!nextRecipe || stats.coins < recipeCost} 
              onClick={() => onUpgrade('recipe', recipeCost)} 
              className="splat-button py-2 md:py-3 font-street disabled:opacity-30 transition-all whitespace-nowrap text-white flex items-center justify-center gap-2"
              style={{ width: 'calc(100% + 20px)', marginLeft: '-20px', transform: 'translateY(20px)', backgroundSize: '100% 100%', fontSize: '24px' }}
            >
              {!nextRecipe ? (
                '已完成'
              ) : (
                <>
                  <img src="/UI/jinbi_01.png" alt="金币" style={{ width: 24, height: 24, objectFit: 'contain' }} draggable={false} />
                  <span>{recipeCost}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="p-6 md:p-10 flex flex-col md:flex-row items-center justify-between gap-6 mt-8 md:mt-12 bg-no-repeat bg-center"
             style={{
               backgroundImage: `url('/UI/yuangon_01.png')`,
               backgroundSize: '100% 100%',
               minHeight: '180px',
               transform: 'translateY(-70px)'
             }}>
          <div className="flex flex-col gap-2 w-full md:w-auto">
            <div className="flex items-center gap-3">
              <Users color="#FFFFFF" size={24} />
              <h3 className="text-2xl font-street font-bold text-white uppercase tracking-tighter">员工管理</h3>
              <span className="font-block uppercase font-bold" style={{ color: '#b6b4ad', fontSize: '16px' }}>({stats.hiredStaff.length} / 6)</span>
            </div>
            <div className="flex items-center gap-2 mt-2">
              {/* Chefs Section */}
              <div className="flex gap-2">
                {stats.hiredStaff.filter(s => s.role === 'CHEF').map((staff) => (
                  <div 
                    key={staff.id}
                    onClick={onOpenStaff}
                    className={`w-10 h-10 md:w-12 md:h-12 rounded-xl border-2 flex items-center justify-center shadow-lg transition-transform hover:scale-110 cursor-pointer ${
                      staff.rarity === 'SR' ? 'border-splat-yellow bg-splat-yellow/20' : 
                      staff.rarity === 'R' ? 'border-splat-cyan bg-splat-cyan/20' : 
                      'border-white'
                    }`}
                    style={staff.rarity === 'N' || !staff.rarity ? { backgroundColor: 'rgba(255,255,255,0.2)' } : undefined}
                    title={`${staff.name} (厨师) - 点击管理`}
                  >
                    <ChefHat size={20} color="#FFFFFF" />
                  </div>
                ))}
                {Array.from({ length: 3 - stats.hiredStaff.filter(s => s.role === 'CHEF').length }).map((_, i) => (
                  <div key={`empty-chef-${i}`} className="w-10 h-10 md:w-12 md:h-12 rounded-xl border-2 border-dashed flex items-center justify-center opacity-30" style={{ borderColor: '#b6b4ad', backgroundColor: 'rgba(255,255,255,0.2)' }}>
                    <ChefHat size={18} style={{ color: '#b6b4ad' }} />
                  </div>
                ))}
              </div>

              {/* Vertical Divider */}
              <div className="w-0.5 h-8 bg-white/10 mx-1" />

              {/* Waiters Section */}
              <div className="flex gap-2">
                {stats.hiredStaff.filter(s => s.role === 'WAITER').map((staff) => (
                  <div 
                    key={staff.id}
                    onClick={onOpenStaff}
                    className={`w-10 h-10 md:w-12 md:h-12 rounded-xl border-2 flex items-center justify-center shadow-lg transition-transform hover:scale-110 cursor-pointer ${
                      staff.rarity === 'SR' ? 'border-splat-yellow bg-splat-yellow/20' : 
                      staff.rarity === 'R' ? 'border-splat-cyan bg-splat-cyan/20' : 
                      'border-white'
                    }`}
                    style={staff.rarity === 'N' || !staff.rarity ? { backgroundColor: 'rgba(255,255,255,0.2)' } : undefined}
                    title={`${staff.name} (跑堂) - 点击管理`}
                  >
                    <Footprints size={20} color="#FFFFFF" />
                  </div>
                ))}
                {Array.from({ length: 3 - stats.hiredStaff.filter(s => s.role === 'WAITER').length }).map((_, i) => (
                  <div key={`empty-waiter-${i}`} className="w-10 h-10 md:w-12 md:h-12 rounded-xl border-2 border-dashed flex items-center justify-center opacity-30" style={{ borderColor: '#b6b4ad', backgroundColor: 'rgba(255,255,255,0.2)' }}>
                    <Footprints size={18} style={{ color: '#b6b4ad' }} />
                  </div>
                ))}
              </div>
            </div>
          </div>

            <div className="flex flex-col md:flex-row items-center gap-6 w-full md:w-auto">
            <div className="text-center md:text-right">
              <p className="font-block uppercase tracking-widest mb-1" style={{ color: '#b6b4ad', fontSize: '16px' }}>每日员工工资</p>
              <div className="flex items-center justify-center md:justify-end gap-2">
                <img src="/UI/jinbi_01.png" alt="金币" style={{ width: 24, height: 24, objectFit: 'contain' }} draggable={false} />
                <span className="text-2xl font-street text-splat-yellow" style={{ textShadow: 'none' }}>
                  {stats.hiredStaff.reduce((s, st) => s + st.dailyWage, 0)}
                </span>
              </div>
            </div>
            <button 
              onClick={onOpenStaff}
              className="splat-button-secondary px-8 py-3 font-street text-xl text-white whitespace-nowrap w-full md:w-auto"
            >
              招募伙伴
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center gap-4 md:gap-6 py-0 w-full mt-0 md:-mt-2" style={{ transform: 'translateY(-30px)' }}>
          <button 
            onClick={onStartDay} 
            className="splat-button group flex items-center justify-center gap-4 px-12 py-4 md:px-16 md:py-6 text-splat-dark font-street active:scale-95 transition-all whitespace-nowrap relative w-full max-w-md"
            style={{ backgroundSize: '100% 100%' }}
          >
            <div className="absolute left-4 md:left-6 px-2 py-1 text-sm md:text-base font-block text-white pointer-events-none" style={{ backgroundColor: '#35271a', border: 'none', borderRadius: '12px' }}>SPACE</div>
            <span style={{ transform: 'translateX(10px)', display: 'inline-flex', alignItems: 'center', gap: '1rem', fontSize: '28px' }}>
              开启第 {stats.day} 天
              <ArrowRight size={32} />
            </span>
          </button>
        </div>
      </div>

      {showMenu && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
          <div 
            className="p-6 md:p-10 w-full relative animate-pop"
            style={{ 
              maxWidth: '1100px',
              backgroundColor: 'transparent',
              backgroundImage: `url('/UI/caidangdi_01.png')`,
              backgroundSize: '100% 100%',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat'
            }}
          >
            <div className="relative pb-6 mb-8 flex justify-center items-center" style={{ marginTop: '-5px' }}>
              <h2 className="text-4xl font-street uppercase tracking-tighter text-center relative z-10" style={{ fontSize: '40px', fontWeight: 900, textShadow: 'none', WebkitTextStroke: '0', color: '#FFFFFF' }}>
                菜品解锁
              </h2>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 justify-items-center" style={{ marginTop: '60px', rowGap: '20px' }}>
              {Object.values(FoodType).map((type) => {
                const isUnlocked = stats.recipesUnlocked.includes(type);
                const isNextRecipe = type === nextRecipe;
                const food = FOOD_DATA[type];
                // 品质分档：01 - 饮料/汉堡；02 - 拉面/寿司/披萨；03 - 牛排/龙虾/鱼子酱
                const tier1 = [FoodType.DRINK, FoodType.BURGER];
                const tier2 = [FoodType.RAMEN, FoodType.SUSHI, FoodType.PIZZA];
                const pinzhiBg = tier1.includes(type)
                  ? '/UI/pinzhikuang_01.png'
                  : tier2.includes(type)
                    ? '/UI/pinzhikuang_02.png'
                    : '/UI/pinzhikuang_03.png';
                return (
                  <div 
                    key={type}
                    className={`relative p-4 flex items-center gap-4 ${!isUnlocked && !isNextRecipe ? 'opacity-60' : ''}`}
                    style={{
                      width: '671px',
                      height: '128px',
                      maxWidth: '100%',
                      marginTop: '-2px',
                      backgroundImage: `url('/UI/yeqian_01.png')`,
                      backgroundSize: '100% 100%',
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'center',
                      border: 'none'
                    }}
                  >
                    {!isUnlocked && !isNextRecipe && (
                      <div className="absolute inset-0 bg-black/10 pointer-events-none" style={{ borderRadius: '60px' }} />
                    )}
                    <div 
                      className="relative z-10 flex-shrink-0"
                      style={{
                        width: '138px',
                        height: '122px',
                        marginTop: '-2px',
                        backgroundImage: `url('${pinzhiBg}')`,
                        backgroundSize: '100% 100%',
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'center',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center'
                      }}
                    >
                      {FOOD_ICONS[type]}
                    </div>
                    <div className="relative z-10 flex-1">
                      <h4 className="font-street font-bold" style={{ color: '#1a1a1a', fontSize: '24px' }}>{FOOD_NAMES[type]}</h4>
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <img src="/UI/jinbi_01.png" alt="金币" style={{ width: 24, height: 24, objectFit: 'contain', display: 'block', flexShrink: 0 }} draggable={false} />
                        <span className="font-block whitespace-nowrap" style={{ color: '#3d3027', fontSize: '18px', lineHeight: '24px', flexShrink: 0 }}>售卖单价：</span>
                        <span className="font-block font-bold whitespace-nowrap" style={{ color: '#3d3027', fontSize: '20px', lineHeight: '24px', flexShrink: 0, marginLeft: '-6px' }}>{food.price}</span>
                      </div>
                    </div>
                    {!isUnlocked && !isNextRecipe && <Lock size={28} className="relative z-10 text-gray-500" style={{ marginRight: '30px' }} />}
                    {!isUnlocked && isNextRecipe && (
                      <button 
                        onClick={() => {
                          if (stats.coins >= recipeCost) {
                            onUpgrade('recipe', recipeCost);
                          }
                        }}
                        className="splat-button-secondary relative z-10 inline-flex items-center justify-center gap-1.5 text-white font-block hover:text-white transition-all hover:scale-105 active:scale-95 bg-black/70 rounded-lg border border-white/10 focus:outline-none pointer-events-auto whitespace-nowrap"
                        style={{ fontSize: '16px', width: 145, height: 52, padding: 0, backgroundSize: '100% 100%' }}
                      >
                        <span style={{ fontSize: 24, lineHeight: 1 }}>{recipeCost}</span>
                        <img src="/UI/jinbi_01.png" alt="金币" style={{ width: 24, height: 24, objectFit: 'contain' }} draggable={false} />
                        <span>解锁</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            
            <div className="flex justify-center mt-8">
              <button 
                onClick={() => setShowMenu(false)}
                className="splat-button group flex items-center justify-center gap-4 px-12 py-4 md:px-16 md:py-6 text-splat-dark font-street text-2xl md:text-3xl active:scale-95 transition-all whitespace-nowrap relative w-full max-w-md"
                style={{ backgroundSize: '100% 100%' }}
              >
                <div className="absolute left-4 md:left-6 px-2 py-1 text-sm md:text-base font-block text-white pointer-events-none" style={{ backgroundColor: '#35271a', border: 'none', borderRadius: '12px' }}>ESC</div>
                返回
              </button>
            </div>
          </div>
        </div>
      )}    </div>
  );
};

export default ShopOverlay;
