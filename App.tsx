
import React, { useState, useEffect } from 'react';
import { GameState, PlayerStats, FoodType, DailyReport, StaffRole, StaffMember, Rarity, VIPProfile } from './types.ts';
import { INITIAL_SEATS, DAY_DURATION, VIP_PROFILES } from './constants.tsx';
import StartScreen from './components/StartScreen.tsx';
import GameWorld from './components/GameWorld.tsx';
import ShopOverlay from './components/ShopOverlay.tsx';
import SettlementScreen from './components/SettlementScreen.tsx';
import HUD from './components/HUD.tsx';
import PauseOverlay from './components/PauseOverlay.tsx';
import GMCommandPanel from './components/GMCommandPanel.tsx';
import StaffCenter from './components/StaffCenter.tsx';
import CountdownOverlay from './components/CountdownOverlay.tsx';
import VIPIntro from './components/VIPIntro.tsx';
import { installGlobalClickSfx, playCountdownSfx } from './utils/soundEffects.ts';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [isPaused, setIsPaused] = useState(false);
  const [showGMPanel, setShowGMPanel] = useState(false);
  const [showStaffCenter, setShowStaffCenter] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [gameKey, setGameKey] = useState(0);
  const [hasProgress, setHasProgress] = useState(false);
  
  const [showNewGameConfirm, setShowNewGameConfirm] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [isCountingDown, setIsCountingDown] = useState(false);
  const [countdownText, setCountdownText] = useState<string | null>(null);

  // 背景音乐 BGM
  const bgmRef = React.useRef<HTMLAudioElement | null>(null);
  const [musicOn, setMusicOn] = useState(true);
  const [bgmStarted, setBgmStarted] = useState(false);

  // GM 调试：锁定展示 VIP 弹窗（方便调整样式）
  const [debugVIP, setDebugVIP] = useState<VIPProfile | null>(null);
  
  // 默认赠送一名初级厨师，解决“厨师消失”导致的无法游戏问题
  const starterChef: StaffMember = {
    id: 'starter-chef',
    name: '小叮当 (N)',
    role: StaffRole.CHEF,
    rarity: Rarity.N,
    hiringCost: 0,
    dailyWage: 5,
    cookingSpeed: 1.0,
    isOnStrike: false
  };

  const initialStats: PlayerStats = {
    coins: 500, 
    tablesUnlocked: INITIAL_SEATS,
    decorLevel: 1,
    recipesUnlocked: [FoodType.BURGER, FoodType.DRINK],
    day: 1,
    hiredStaff: [starterChef]
  };

  const [stats, setStats] = useState<PlayerStats>(initialStats);

  const [currentReport, setCurrentReport] = useState<DailyReport>({ 
    earned: 0, served: 0, failed: 0, wageExpense: 0, strikeCount: 0 
  });
  const [timeLeft, setTimeLeft] = useState(DAY_DURATION);

  // 全局按钮点击音效（dianji.mp3）
  useEffect(() => {
    const cleanup = installGlobalClickSfx();
    return cleanup;
  }, []);

  // Load progress on mount
  useEffect(() => {
    const savedStats = localStorage.getItem('poly_diner_stats');
    if (savedStats) {
      try {
        const parsed = JSON.parse(savedStats);
        if (parsed.day > 1 || parsed.coins !== 500 || parsed.hiredStaff.length > 1) {
          setHasProgress(true);
        }
      } catch (e) {
        console.error("Failed to parse saved stats", e);
      }
    }
  }, []);

  // Save progress whenever stats change
  useEffect(() => {
    if (gameState !== GameState.START) {
      localStorage.setItem('poly_diner_stats', JSON.stringify(stats));
    }
  }, [stats, gameState]);

  // BGM 首次用户交互后自动播放（浏览器策略限制）
  useEffect(() => {
    const tryStart = () => {
      if (bgmStarted) return;
      const audio = bgmRef.current;
      if (!audio) return;
      audio.volume = 0.5;
      audio.loop = true;
      audio.muted = !musicOn;
      audio.play().then(() => {
        setBgmStarted(true);
      }).catch(() => {
        // 播放失败（浏览器未允许），等待下次交互
      });
    };
    const handleInteraction = () => {
      tryStart();
    };
    // 立即尝试一次（部分环境允许）
    tryStart();
    window.addEventListener('pointerdown', handleInteraction);
    window.addEventListener('keydown', handleInteraction);
    window.addEventListener('touchstart', handleInteraction);
    return () => {
      window.removeEventListener('pointerdown', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
    };
  }, [bgmStarted, musicOn]);

  // 音乐开关控制静音
  useEffect(() => {
    if (bgmRef.current) {
      bgmRef.current.muted = !musicOn;
      if (musicOn && bgmStarted && bgmRef.current.paused) {
        bgmRef.current.play().catch(() => {});
      }
    }
  }, [musicOn, bgmStarted]);

  // Global ESC key listener for overlays
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        if (notification) {
          e.preventDefault();
          e.stopPropagation();
          setNotification(null);
        } else if (showNewGameConfirm) {
          e.preventDefault();
          e.stopPropagation();
          setShowNewGameConfirm(false);
        } else if (showSettings) {
          e.preventDefault();
          e.stopPropagation();
          setShowSettings(false);
        } else if (gameState === GameState.PLAYING && !isCountingDown) {
          e.preventDefault();
          e.stopPropagation();
          setIsPaused(prev => !prev);
        }
      } else if (e.code === 'Space' || e.key === ' ') {
        if (showNewGameConfirm) {
          e.preventDefault();
          e.stopPropagation();
          executeNewGame();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [notification, showNewGameConfirm, showSettings, gameState, isCountingDown]);

  useEffect(() => {
    if (!isCountingDown || !countdownText) return;

    // 只在倒计时开始（'3'）时播放一次完整音效，避免 2/1/开始营业 步骤重复播放
    if (countdownText === '3') {
      playCountdownSfx();
    }

    if (countdownText === '3') {
      const timer = setTimeout(() => setCountdownText('2'), 1000);
      return () => clearTimeout(timer);
    } else if (countdownText === '2') {
      const timer = setTimeout(() => setCountdownText('1'), 1000);
      return () => clearTimeout(timer);
    } else if (countdownText === '1') {
      const timer = setTimeout(() => setCountdownText('开始营业'), 1000);
      return () => clearTimeout(timer);
    } else if (countdownText === '开始营业') {
      const timer = setTimeout(() => {
        setIsCountingDown(false);
        setCountdownText(null);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isCountingDown, countdownText]);

  const startGame = () => {
    let currentCoins = stats.coins;
    let wageExpense = 0;
    let strikeCount = 0;
    
    const updatedStaff = stats.hiredStaff.map(staff => {
      if (currentCoins >= staff.dailyWage) {
        currentCoins -= staff.dailyWage;
        wageExpense += staff.dailyWage;
        return { ...staff, isOnStrike: false };
      } else {
        strikeCount++;
        return { ...staff, isOnStrike: true };
      }
    });

    setStats(prev => ({ ...prev, coins: currentCoins, hiredStaff: updatedStaff }));
    setCurrentReport({ earned: 0, served: 0, failed: 0, wageExpense, strikeCount });
    setTimeLeft(DAY_DURATION);
    setIsPaused(false);
    setGameState(GameState.PLAYING);
    setIsCountingDown(true);
    setCountdownText('3');
  };

  const endDay = (report: DailyReport) => {
    setCurrentReport(report);
    setStats(prev => ({
      ...prev,
      coins: prev.coins + report.earned,
      day: prev.day + 1
    }));
    setGameState(GameState.SETTLEMENT);
  };

  const handleHire = (staff: StaffMember) => {
    const roleCount = stats.hiredStaff.filter(s => s.role === staff.role).length;
    if (roleCount >= 3) {
      setNotification("该职位已满 (上限 3 人)");
      return false;
    }
    if (stats.coins < staff.hiringCost) return false;

    setStats(prev => ({
      ...prev,
      coins: prev.coins - staff.hiringCost,
      hiredStaff: [...prev.hiredStaff, staff]
    }));
    return true;
  };

  const handleFire = (staffId: string) => {
    if (stats.hiredStaff.length <= 1 && stats.hiredStaff.find(s => s.id === staffId)?.role === StaffRole.CHEF) {
      setNotification("你需要至少保留一名厨师来维持营业！");
      return;
    }
    setStats(prev => ({
      ...prev,
      hiredStaff: prev.hiredStaff.filter(s => s.id !== staffId)
    }));
  };

  const handleUpgrade = (type: string, cost: number) => {
    if (stats.coins < cost) return false;
    setStats(prev => {
      const newStats = { ...prev, coins: prev.coins - cost };
      if (type === 'table') newStats.tablesUnlocked += 2;
      if (type === 'decor') newStats.decorLevel += 1;
      if (type === 'recipe') {
        const remaining = [FoodType.RAMEN, FoodType.SUSHI, FoodType.PIZZA, FoodType.STEAK, FoodType.LOBSTER, FoodType.CAVIAR].filter(r => !prev.recipesUnlocked.includes(r));
        if (remaining.length > 0) newStats.recipesUnlocked = [...prev.recipesUnlocked, remaining[0]];
      }
      return newStats;
    });
    return true;
  };

  const handleRestart = () => {
    setGameKey(prev => prev + 1);
    setCurrentReport(prev => ({ ...prev, earned: 0, served: 0, failed: 0, strikeCount: 0 }));
    setTimeLeft(DAY_DURATION);
    setIsPaused(false);
    setIsCountingDown(true);
    setCountdownText('3');
  };

  const handleContinue = () => {
    const savedStats = localStorage.getItem('poly_diner_stats');
    if (savedStats) {
      setStats(JSON.parse(savedStats));
    }
    setGameState(GameState.SHOP);
  };

  const handleNewGame = () => {
    if (hasProgress) {
      setShowNewGameConfirm(true);
      return;
    }
    executeNewGame();
  };

  const executeNewGame = () => {
    setStats(initialStats);
    localStorage.removeItem('poly_diner_stats');
    setHasProgress(false);
    setGameState(GameState.SHOP);
    setShowNewGameConfirm(false);
  };

  const handleGMCommand = (command: string, args: string[]) => {
    if (command === 'add' && args[0] === 'coins') {
      const amount = parseInt(args[1], 10);
      if (!isNaN(amount)) setStats(prev => ({ ...prev, coins: prev.coins + amount }));
    } else if (command === 'show' && args[0] === 'vip') {
      // 锁定显示 VIP 弹窗（方便调整样式）
      // 支持 show vip <index> 指定哪个 VIP，默认第 0 个
      const idx = args[1] ? parseInt(args[1], 10) : 0;
      const safeIdx = isNaN(idx) ? 0 : Math.max(0, Math.min(idx, VIP_PROFILES.length - 1));
      setDebugVIP(VIP_PROFILES[safeIdx]);
    } else if (command === 'hide' && args[0] === 'vip') {
      setDebugVIP(null);
    }
  };

  return (
    <div className="relative w-full h-full bg-splat-dark flex items-center justify-center overflow-hidden text-white select-none">
      {/* 背景音乐 BGM */}
      <audio
        ref={bgmRef}
        src="/audio/bgm_main.mp3"
        loop
        preload="auto"
        style={{ display: 'none' }}
      />
      {/* Fullscreen Game Frame (black borders removed) */}
      <div className="w-full h-full bg-black overflow-hidden relative flex flex-col">
        
        {/* Game Screen */}
        <div className="flex-1 overflow-hidden flex flex-col bg-black relative">
          {/* Background Video */}
          <video 
            src="/UI/bg_02.mp4"
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover opacity-70"
          />

          {/* Retro Stripe Overlay */}
          <div 
            className="absolute inset-0 pointer-events-none z-0"
            style={{
              backgroundImage: `
                repeating-linear-gradient(
                  -45deg,
                  rgba(0, 0, 0, 0.4),
                  rgba(0, 0, 0, 0.4) 2px,
                  rgba(255, 255, 255, 0.05) 2px,
                  rgba(255, 255, 255, 0.05) 4px
                )
              `
            }}
          />

          <div className="relative z-10 flex-1 flex flex-col overflow-hidden">
            {gameState === GameState.START && (
              <StartScreen 
                onContinue={handleContinue} 
                onNewGame={handleNewGame}
                onOpenSettings={() => setShowSettings(true)}
                hasProgress={hasProgress}
                disabled={showSettings || showNewGameConfirm || !!notification}
              />
            )}
            
            {gameState === GameState.SHOP && (
              <ShopOverlay 
                stats={stats} 
                onUpgrade={handleUpgrade} 
                onStartDay={startGame}
                onOpenGM={() => setShowGMPanel(true)}
                onOpenStaff={() => setShowStaffCenter(true)}
                disabled={showGMPanel || showStaffCenter || showSettings || !!notification}
              />
            )}

            {gameState === GameState.PLAYING && (
              <div className="flex-1 relative overflow-hidden">
                <GameWorld 
                  key={gameKey}
                  stats={stats} 
                  onEndDay={endDay}
                  onReportUpdate={(r) => setCurrentReport(prev => ({ ...prev, ...r }))}
                  onTimeUpdate={setTimeLeft}
                  isPaused={isPaused || isCountingDown}
                  onTogglePause={() => setIsPaused(p => !p)}
                />
                <HUD 
                  timeLeft={timeLeft} 
                  coins={currentReport.earned} 
                  day={stats.day} 
                  onPause={() => !isCountingDown && setIsPaused(true)}
                  onOpenGM={() => setShowGMPanel(true)}
                />
                {isCountingDown && countdownText && (
                  <CountdownOverlay text={countdownText} />
                )}
                {isPaused && !isCountingDown && (
                  <PauseOverlay 
                    onResume={() => setIsPaused(false)}
                    onRestart={handleRestart}
                    onQuit={() => setGameState(GameState.SHOP)}
                  />
                )}
              </div>
            )}

            {gameState === GameState.SETTLEMENT && (
              <SettlementScreen 
                report={currentReport} 
                onContinue={() => setGameState(GameState.SHOP)} 
              />
            )}

            {showGMPanel && (
              <GMCommandPanel onClose={() => setShowGMPanel(false)} onExecute={handleGMCommand} />
            )}

            {/* GM 调试：锁定展示 VIP 弹窗 */}
            {debugVIP && (
              <VIPIntro
                vip={debugVIP}
                lockOnScreen
                onComplete={() => setDebugVIP(null)}
              />
            )}

            {showStaffCenter && (
              <StaffCenter 
                stats={stats} 
                onHire={handleHire} 
                onFire={handleFire} 
                onClose={() => setShowStaffCenter(false)} 
              />
            )}

            {notification && (
              <div className="absolute inset-0 z-[300] flex items-center justify-center bg-black/60 p-4">
                <div className="splat-panel bg-splat-ink border-8 border-splat-dark p-8 max-w-sm w-full space-y-6 animate-pop">
                  <p className="text-xl font-block text-white text-center">{notification}</p>
                  <button 
                    onClick={() => setNotification(null)}
                    className="w-full splat-button py-3 text-xl font-game text-splat-dark bg-splat-yellow"
                  >
                    知道了 (ESC)
                  </button>
                </div>
              </div>
            )}

            {showNewGameConfirm && (
              <div className="absolute inset-0 z-[200] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm">
                <div className="splat-panel bg-splat-ink border-8 border-splat-dark p-8 max-w-md w-full space-y-8 animate-pop">
                  <div className="text-center space-y-4">
                    <h2 className="text-4xl font-game text-red-500 uppercase tracking-tighter">警告！</h2>
                    <p className="text-xl font-block text-white leading-relaxed">
                      确定要开启新游戏吗？<br/>
                      <span className="text-splat-yellow">这会覆盖当前已有的进度。</span>
                    </p>
                  </div>
                  <div className="flex flex-col gap-4">
                    <button
                      onClick={executeNewGame}
                      className="w-full splat-button py-4 text-2xl text-splat-dark relative flex items-center justify-center"
                      style={{ fontFamily: "'汉仪正圆-35简', sans-serif", fontWeight: 700, backgroundSize: '100% 100%', backgroundImage: "url('/UI/primary-btn-texture.png')" }}
                    >
                      <div
                        className="absolute left-4 md:left-6 px-2 py-1 text-sm md:text-base text-white pointer-events-none"
                        style={{ backgroundColor: '#35271a', border: 'none', borderRadius: '12px', fontFamily: "'汉仪正圆-45简', sans-serif" }}
                      >SPACE</div>
                      确定覆盖
                    </button>
                    <button
                      onClick={() => setShowNewGameConfirm(false)}
                      className="w-full splat-button py-4 text-2xl text-splat-dark relative flex items-center justify-center"
                      style={{ fontFamily: "'汉仪正圆-35简', sans-serif", fontWeight: 700, backgroundSize: '100% 100%', backgroundImage: "url('/UI/primary-btn-texture.png')" }}
                    >
                      <div
                        className="absolute left-4 md:left-6 px-2 py-1 text-sm md:text-base text-white pointer-events-none"
                        style={{ backgroundColor: '#35271a', border: 'none', borderRadius: '12px', fontFamily: "'汉仪正圆-45简', sans-serif" }}
                      >ESC</div>
                      取消
                    </button>
                  </div>
                </div>
              </div>
            )}

            {showSettings && (
              <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
                <div className="splat-panel bg-splat-ink border-8 border-splat-dark p-8 max-w-md w-full space-y-6">
                  <h2 className="text-4xl font-game text-splat-yellow uppercase tracking-tighter">游戏设置</h2>
                  <div className="space-y-4 font-block text-lg">
                    <div className="flex justify-between items-center">
                      <span>音效</span>
                      <div className="w-12 h-6 bg-splat-cyan rounded-full relative cursor-pointer">
                        <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full" />
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>音乐</span>
                      <div
                        className="w-12 h-6 rounded-full relative cursor-pointer transition-colors"
                        style={{ backgroundColor: musicOn ? '#a855f7' : '#4b5563' }}
                        onClick={() => setMusicOn(v => !v)}
                      >
                        <div
                          className="absolute top-1 w-4 h-4 bg-white rounded-full transition-all"
                          style={{ left: musicOn ? '28px' : '4px' }}
                        />
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>语言</span>
                      <span className="text-splat-yellow">简体中文</span>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowSettings(false)}
                    className="w-full splat-button py-4 text-2xl font-game text-splat-dark"
                  >
                    返回 (ESC)
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Glass Reflection Effect (removed for fullscreen) */}
        </div>
        
        {/* CRT Scanline Overlay (removed for fullscreen) */}
      </div>
    </div>
  );
};

export default App;
