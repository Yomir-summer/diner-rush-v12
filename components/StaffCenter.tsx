
import React, { useState, useMemo, useEffect } from 'react';
import { PlayerStats, StaffRole, StaffMember, Rarity } from '../types';
import { generateRandomStaff } from '../constants';
import { X, Users, ShoppingBag, Trash2, ChefHat, Footprints, Coins, Info } from 'lucide-react';

interface Props {
  stats: PlayerStats;
  onHire: (staff: StaffMember) => boolean;
  onFire: (staffId: string) => void;
  onClose: () => void;
}

const StaffCenter: React.FC<Props> = ({ stats, onHire, onFire, onClose }) => {
  const [activeTab, setActiveTab] = useState<'team' | 'market'>('team');
  const [candidates, setCandidates] = useState<StaffMember[]>(() => [
    generateRandomStaff(StaffRole.CHEF),
    generateRandomStaff(StaffRole.CHEF),
    generateRandomStaff(StaffRole.WAITER),
    generateRandomStaff(StaffRole.WAITER)
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const chefs = stats.hiredStaff.filter(s => s.role === StaffRole.CHEF);
  const waiters = stats.hiredStaff.filter(s => s.role === StaffRole.WAITER);

  const handleHire = (staff: StaffMember) => {
    if (onHire(staff)) {
      setCandidates(prev => prev.filter(c => c.id !== staff.id));
    }
  };

  return (
    <div className="absolute inset-0 z-[200] flex flex-col items-center p-4 md:p-8 animate-pop overflow-hidden">
      {/* Background Image - 与首页背景保持一致 */}
      <img 
        src="/UI/bg_01.jpg" 
        alt="Background"
        className="absolute inset-0 w-full h-full object-cover"
      />

      <div className="w-full max-w-5xl flex flex-col h-full rounded-[2rem] p-6 md:p-8 overflow-hidden relative z-10" style={{ background: 'transparent', boxShadow: 'none' }}>
        {/* Header */}
        <div className="flex justify-between items-center pb-4 mb-6 whitespace-nowrap relative">
          <img
            src="/UI/zhuangshixian01.png"
            alt="装饰线"
            className="absolute left-1/2 -translate-x-1/2 bottom-0 pointer-events-none select-none"
            style={{ width: '1148px', height: '7px', maxWidth: 'none' }}
            draggable={false}
          />
          <div className="flex items-center gap-4">
            <div className="p-2 md:p-3 rounded-2xl border-4 border-splat-dark shadow-lg" style={{ backgroundColor: '#C0926E' }}>
              <Users size={32} color="#FFFFFF" />
            </div>
            <div>
              <h2 className="text-3xl md:text-4xl font-street text-white graffiti-text">员工管理平台</h2>
              <p className="text-sm md:text-base text-white font-block uppercase tracking-widest">管理和招募你的员工</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div
              className="px-6 py-3 md:px-8 md:py-4 flex items-center gap-3 whitespace-nowrap bg-no-repeat bg-center"
              style={{
                backgroundImage: `url('/UI/huobi_01.png')`,
                backgroundSize: '100% 100%',
                minWidth: '140px',
                minHeight: '60px',
                boxShadow: 'none',
                border: 'none'
              }}
            >
              <img src="/UI/jinbi_01.png" alt="金币" className="w-6 h-6 md:w-8 md:h-8" style={{ objectFit: 'contain', transform: 'translateY(5px)' }} draggable={false} />
              <span className="font-street text-white" style={{ fontSize: '24px', textShadow: 'none', transform: 'translateY(5px)', display: 'inline-block' }}>{stats.coins}</span>
            </div>
            <button
              onClick={onClose}
              className="flex items-center justify-center transition-transform active:scale-95 relative"
              style={{
                width: 70,
                height: 70,
                backgroundImage: "url('/UI/hud/guanbi01.png')",
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'center',
                border: 'none',
                boxShadow: 'none',
                padding: 0,
              }}
              aria-label="关闭"
            >
              <X size={32} color="#634331" strokeWidth={3} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 mb-6 whitespace-nowrap">
          <button 
            onClick={() => setActiveTab('team')}
            className={`splat-button-secondary flex items-center gap-2 px-6 py-3 font-street text-xl transition-all ${activeTab === 'team' ? 'bg-splat-purple text-splat-dark scale-105' : 'bg-splat-dark text-gray-400'}`}
          >
            <Users size={20} /> 管理 ({stats.hiredStaff.length}/6)
          </button>
          <button 
            onClick={() => setActiveTab('market')}
            className={`splat-button-secondary flex items-center gap-2 px-6 py-3 font-street text-xl transition-all ${activeTab === 'market' ? 'bg-splat-yellow text-splat-dark scale-105' : 'bg-splat-dark text-gray-400'}`}
          >
            <ShoppingBag size={20} /> 招募市场
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto pr-2 no-scrollbar">
          {activeTab === 'team' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Kitchen Staff */}
              <section>
                <div className="flex items-center gap-3 mb-4 border-l-4 border-splat-purple pl-3 whitespace-nowrap">
                  <ChefHat size={24} className="text-splat-purple" />
                  <h3 className="text-xl font-street text-white">烹饪小队 ({chefs.length}/3)</h3>
                </div>
                <div className="space-y-4">
                  {chefs.map(staff => (
                    <StaffCard key={staff.id} staff={staff} type="team" onAction={() => onFire(staff.id)} />
                  ))}
                  {chefs.length === 0 && (
                    <div
                      className="flex items-center justify-center text-center font-block text-lg italic whitespace-nowrap relative overflow-hidden"
                      style={{
                        width: 463,
                        height: 117,
                        backgroundImage: "url('/UI/yeqian_02.png')",
                        backgroundSize: '100% 100%',
                        border: 'none',
                        boxShadow: 'none',
                        borderRadius: '58px',
                        color: '#d9d3c7',
                      }}
                    >
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{ backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: '58px' }}
                      />
                      <span className="relative z-10">未招募伙伴</span>
                    </div>
                  )}
                </div>
              </section>

              {/* Waiting Staff */}
              <section>
                <div className="flex items-center gap-3 mb-4 border-l-4 border-splat-cyan pl-3 whitespace-nowrap">
                  <Footprints size={24} className="text-splat-cyan" />
                  <h3 className="text-xl font-street text-white">后勤小队 ({waiters.length}/3)</h3>
                </div>
                <div className="space-y-4">
                  {waiters.map(staff => (
                    <StaffCard key={staff.id} staff={staff} type="team" onAction={() => onFire(staff.id)} />
                  ))}
                  {waiters.length === 0 && (
                    <div
                      className="flex items-center justify-center text-center font-block text-lg italic whitespace-nowrap relative overflow-hidden"
                      style={{
                        width: 463,
                        height: 117,
                        backgroundImage: "url('/UI/yeqian_02.png')",
                        backgroundSize: '100% 100%',
                        border: 'none',
                        boxShadow: 'none',
                        borderRadius: '58px',
                        color: '#d9d3c7',
                      }}
                    >
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{ backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: '58px' }}
                      />
                      <span className="relative z-10">未招募伙伴</span>
                    </div>
                  )}
                </div>
              </section>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {candidates.map(staff => (
                <StaffCard 
                  key={staff.id} 
                  staff={staff} 
                  type="market" 
                  onAction={() => handleHire(staff)} 
                  disabled={stats.coins < staff.hiringCost}
                />
              ))}
              {candidates.length === 0 && <div className="col-span-2 p-12 text-center text-gray-500 font-block text-2xl italic whitespace-nowrap">正在寻找新的餐厅伙伴...</div>}
            </div>
          )}
        </div>

        {/* Daily Wage Summary */}
        {stats.hiredStaff.length > 0 && (
          <div
            className="mt-6 flex justify-between items-center whitespace-nowrap bg-no-repeat bg-center"
            style={{
              width: 953,
              height: 60,
              maxWidth: '100%',
              backgroundImage: "url('/UI/yeqian_03.png')",
              backgroundSize: '100% 100%',
              border: 'none',
              boxShadow: 'none',
              borderRadius: 0,
              padding: '0 20px',
              alignSelf: 'center',
            }}
          >
            <div className="flex items-center gap-4" style={{ color: '#634331' }}>
              <Info size={24} style={{ color: '#634331' }} />
              <p className="text-lg font-block uppercase tracking-widest" style={{ color: '#634331' }}>每日员工工资：<span className="font-street text-xl inline-flex items-center gap-1 align-middle" style={{ color: '#634331' }}><img src="/UI/jinbi_01.png" alt="金币" style={{ width: 24, height: 24, objectFit: 'contain' }} draggable={false} />{stats.hiredStaff.reduce((sum, s) => sum + s.dailyWage, 0)}</span></p>
            </div>
            <p className="italic font-block uppercase" style={{ color: '#634331', fontSize: '16px' }}>※ 金币不足将导致伙伴罢工</p>
          </div>
        )}
      </div>
    </div>
  );
};

const StaffCard: React.FC<{ staff: StaffMember, type: 'team' | 'market', onAction: () => void, disabled?: boolean }> = ({ staff, type, onAction, disabled }) => {
  const isChef = staff.role === StaffRole.CHEF;
  const rarityColor = staff.rarity === Rarity.SR ? 'text-splat-yellow' : staff.rarity === Rarity.R ? 'text-splat-cyan' : 'text-gray-500';

  return (
    <div
      className="p-4 transition-all flex items-center justify-between group whitespace-nowrap bg-no-repeat bg-center relative"
      style={{
        width: '463px',
        height: '117px',
        backgroundImage: `url('/UI/yeqian_02.png')`,
        backgroundSize: '100% 100%',
        border: 'none',
        boxShadow: 'none',
        borderRadius: 0
      }}
    >
      <div className="flex items-center gap-4">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-street border-2 text-white"
          style={{ backgroundColor: '#C0926E', borderColor: '#C0926E' }}
        >
          {isChef ? <ChefHat size={32} color="#FFFFFF" /> : <Footprints size={32} color="#FFFFFF" />}
        </div>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-street font-bold" style={{ color: '#634331', fontSize: '24px', fontWeight: 700 }}>{staff.name.replace(/\s*[（(]\s*(N|R|SR)\s*[）)]\s*$/i, '')}</h4>
            <span
              className="flex items-center justify-center font-block"
              style={{
                width: 18,
                height: 16,
                borderRadius: '9999px',
                border: '1px solid #634331',
                backgroundColor: 'transparent',
                color: '#634331',
                fontSize: '14px',
                lineHeight: 1,
              }}
            >
              {staff.rarity}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 font-block" style={{ color: '#634331' }}>
              <span className="uppercase" style={{ fontSize: '18px', fontWeight: 400 }}>金币消耗:</span>
              <span className="font-street text-lg inline-flex items-center gap-1 align-middle" style={{ color: '#634331' }}><img src="/UI/jinbi_01.png" alt="金币" style={{ width: 24, height: 24, objectFit: 'contain' }} draggable={false} />{staff.dailyWage}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-24 h-2 bg-splat-dark rounded-full overflow-hidden border border-splat-dark shadow-inner">
                <div 
                  className={`h-full ${isChef ? 'bg-splat-purple' : 'bg-splat-cyan'}`} 
                  style={{ width: `${((isChef ? staff.cookingSpeed! / 2.5 : staff.moveSpeed! / 6.0) * 100)}%` }} 
                />
              </div>
              <span className="font-block uppercase" style={{ fontSize: '16px', color: '#634331' }}>{isChef ? '烹饪速度' : '移动速度'}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-end gap-2">
        {type === 'market' ? (
          <>
            <div className="text-right">
              <div className="font-block uppercase" style={{ fontSize: '16px', color: '#634331' }}>招募成本</div>
              <div className="text-xl font-street graffiti-text" style={{ color: '#634331' }}>${staff.hiringCost}</div>
            </div>
            <button 
              disabled={disabled}
              onClick={onAction}
              className="splat-button-secondary px-4 py-1.5 text-white font-street text-base disabled:opacity-30 transition-all active:scale-95"
              style={{ borderRadius: '10px' }}
            >
              招募
            </button>
          </>
        ) : (
          <button 
            onClick={onAction}
            className="splat-button-secondary p-2 bg-splat-dark border-splat-dark transition-all active:scale-90"
            style={{ borderRadius: '10px', color: '#ffffff' }}
          >
            <Trash2 size={20} color="#ffffff" />
          </button>
        )}
      </div>
    </div>
  );
};

export default StaffCenter;
