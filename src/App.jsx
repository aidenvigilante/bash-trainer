import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { 
  Terminal, 
  RefreshCw, 
  User, 
  LogOut, 
  BookOpen, 
  Palette, 
  Lock, 
  Unlock,
  ChevronDown,
  Sparkles,
  HelpCircle,
  Snowflake,
  Compass,
  MousePointer
} from 'lucide-react';
import SidebarTasks from './components/SidebarTasks';
import TerminalView from './components/TerminalView';
import CheatSheet from './components/CheatSheet';
import AuthModal from './components/AuthModal';
import OnboardingTutorial from './components/OnboardingTutorial';
import ScorpionCursor from './components/ScorpionCursor';
import SnowEffect from './components/SnowEffect';
import NeonIceIntro from './components/NeonIceIntro';
import { distros, generateDistroStages } from './data/distroData';
import { cheatSheetData } from './data/trainerData';
import { themes } from './data/themes';
import { VirtualFS } from './utils/VirtualFS';
import { authService } from './utils/authService';
import { sound } from './utils/soundEffects';

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    const login = authService.getCurrentUser();
    if (login) {
      const users = authService.getAllUsers();
      return users[login] || null;
    }
    return null;
  });

  const [currentDistroId, setCurrentDistroId] = useState(() => {
    return currentUser?.activeDistro || "ubuntu";
  });

  const [currentThemeId, setCurrentThemeId] = useState(() => {
    return currentUser?.theme || "darkBlack";
  });
  const theme = themes[currentThemeId] || themes.darkBlack;

  const currentDistro = distros.find(d => d.id === currentDistroId) || distros[0];
  const stages = generateDistroStages(currentDistro);

  const [fs, setFs] = useState(() => new VirtualFS());
  const [currentStageId, setCurrentStageId] = useState(1);
  const [completedStages, setCompletedStages] = useState([]);
  const [history, setHistory] = useState([]);
  const [inputVal, setInputVal] = useState('');
  const [showCelebrationModal, setShowCelebrationModal] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [mobileTab, setMobileTab] = useState('terminal');
  const [showDistroMenu, setShowDistroMenu] = useState(false);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [showScorpionCursor, setShowScorpionCursor] = useState(() => {
    try {
      const saved = localStorage.getItem('bash_trainer_scorpion_cursor');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [showSnow, setShowSnow] = useState(() => {
    try {
      const saved = localStorage.getItem('bash_trainer_snow');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [mukadeFollowCursor, setMukadeFollowCursor] = useState(() => {
    try {
      const saved = localStorage.getItem('bash_trainer_mukade_follow');
      return saved === 'true'; // Default false: Mukade wanders autonomously on its own
    } catch {
      return false;
    }
  });
  const [mukadeBonusGrowth, setMukadeBonusGrowth] = useState(0);
  const [mukadePulse, setMukadePulse] = useState(null);
  const [showIceIntro, setShowIceIntro] = useState(true);
  const [isScreenFrozen, setIsScreenFrozen] = useState(true);
  const mukadePlowRef = useRef({ active: false, speed: 0, bite: 0, vx: 0, vy: 0, points: [] });

  const updateScorpionCursor = (nextVal) => {
    setShowScorpionCursor(nextVal);
    try {
      localStorage.setItem('bash_trainer_scorpion_cursor', String(nextVal));
    } catch {}
  };

  const updateMukadeFollow = (nextVal) => {
    setMukadeFollowCursor(nextVal);
    try {
      localStorage.setItem('bash_trainer_mukade_follow', String(nextVal));
    } catch {}
  };

  const updateSnow = (nextVal) => {
    setShowSnow(nextVal);
    try {
      localStorage.setItem('bash_trainer_snow', String(nextVal));
    } catch {}
  };

  useEffect(() => {
    if (currentUser && currentUser.seenTutorial === false) {
      setShowTutorial(true);
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      const data = authService.getDistroProgress(currentUser.login, currentDistroId);
      if (data) {
        setCurrentStageId(data.currentStageId || 1);
        setCompletedStages(data.completedStages || []);
        setHistory(data.history || []);
        if (data.fs) {
          setFs(new VirtualFS(data.fs));
        } else {
          setFs(new VirtualFS());
        }
      } else {
        setCurrentStageId(1);
        setCompletedStages([]);
        setHistory([]);
        setFs(new VirtualFS());
      }
    }
  }, [currentUser?.login, currentDistroId]);

  useEffect(() => {
    if (currentUser) {
      const updatedUser = authService.saveDistroProgress(currentUser.login, currentDistroId, {
        currentStageId,
        completedStages,
        fsData: fs.toJSON(),
        history
      });
      if (updatedUser && updatedUser.unlockedDistros?.length !== currentUser.unlockedDistros?.length) {
        setCurrentUser(updatedUser);
      }
    }
  }, [currentUser, currentDistroId, currentStageId, completedStages, fs, history]);

  const triggerConfetti = () => {
    confetti({
      particleCount: 160,
      spread: 90,
      origin: { y: 0.6 }
    });
  };

  const handleCommandSubmit = (commandText) => {
    if (!commandText.trim()) return;

    const currentPathBefore = fs.getDisplayPath();
    const result = fs.execute(commandText);
    let outputText = result.output;

    if (result.snowAction) {
      if (result.snowAction === 'status') {
        outputText = `Qor yog'ishi hozir: ${showSnow ? "yoqilgan (ON)" : "o'chirilgan (OFF)"}. Pastda yig'ilgan qorni kursor bilan supurib tashlashingiz mumkin!`;
      } else {
        const nextVal = result.snowAction === 'on' ? true : result.snowAction === 'off' ? false : !showSnow;
        updateSnow(nextVal);
        outputText = `Qor yog'ishi ${nextVal ? "yoqildi! Pastda yig'ilgan qorni kursor bilan supuring." : "o'chirildi!"} (qor on | qor off)`;
      }
    }

    if (result.scorpionAction) {
      if (result.scorpionAction === 'status') {
        const progressExtra = Math.min(20, completedStages.length) + Math.floor(Math.max(0, completedStages.length - 20) / 3);
        const totalSegs = Math.min(48, 12 + progressExtra + mukadeBonusGrowth);
        const modeStr = mukadeFollowCursor ? "Kursor ortidan yurish (Kursor)" : "O'zi erkin kezish (Avto)";
        outputText = `Mukade hozir: ${showScorpionCursor ? "yoqilgan (ON)" : "o'chirilgan (OFF)"} | Rejim: ${modeStr} | Uzunligi: ${totalSegs} ta bo'g'im (${totalSegs * 2} ta oyoq) | Buyruqlar: mukade [on|off|auto|follow|grow|reset]`;
      } else if (result.scorpionAction === 'auto') {
        updateScorpionCursor(true);
        updateMukadeFollow(false);
        outputText = "Mukade avtonom rejimga o'tdi: u ekranda o'zi erkin kezib yuradi va qorlarni tozalaydi! (Kursorga qaytarish uchun: mukade follow yoki yuqoridagi tugma)";
      } else if (result.scorpionAction === 'follow') {
        updateScorpionCursor(true);
        updateMukadeFollow(true);
        outputText = "Mukade kursor rejimiga o'tdi: u sichqoncha kursori ortidan yuradi! (O'zi yurishi uchun: mukade auto yoki yuqoridagi tugma)";
      } else if (result.scorpionAction === 'toggleMode') {
        const nextMode = !mukadeFollowCursor;
        updateMukadeFollow(nextMode);
        outputText = `Mukade rejimi o'zgartirildi: ${nextMode ? "Kursor ortidan yurish" : "O'zi erkin yurish (Avto)"}`;
      } else if (result.scorpionAction === 'grow') {
        updateScorpionCursor(true);
        const nextBonus = Math.min(16, mukadeBonusGrowth + 2);
        setMukadeBonusGrowth(nextBonus);
        setMukadePulse({ id: Date.now(), type: 'grow' });
        outputText = `Mukade RC hujayra yutdi va kattalashdi! (+2 bo'g'im, bonus: ${nextBonus}/16)`;
      } else if (result.scorpionAction === 'reset') {
        setMukadeBonusGrowth(0);
        setMukadePulse({ id: Date.now(), type: 'command' });
        outputText = "Mukade bonus o'sishi boshlang'ich holatga qaytarildi.";
      } else {
        const nextVal = result.scorpionAction === 'on' ? true : result.scorpionAction === 'off' ? false : !showScorpionCursor;
        updateScorpionCursor(nextVal);
        outputText = `Tokyo Ghoul Centipede (Mukade) ${nextVal ? "yoqildi!" : "o'chirildi!"} (Buyruqlar: mukade on | off | auto | follow | grow | reset)`;
      }
    }

    const currentStage = stages.find(s => s.id === currentStageId);
    let taskCompletedNow = false;

    if (currentStage && currentStage.validate(commandText, fs, fs.currentPath)) {
      if (!completedStages.includes(currentStage.id)) {
        const nextCompleted = [...completedStages, currentStage.id];
        setCompletedStages(nextCompleted);
        taskCompletedNow = true;
        sound.playSuccess();
        triggerConfetti();
        setMukadePulse({ id: Date.now(), type: 'grow' });

        if (nextCompleted.length === stages.length) {
          setShowCelebrationModal(true);
        } else {
          setTimeout(() => {
            setCurrentStageId(prev => Math.min(stages.length, prev + 1));
          }, 800);
        }
      }
    } else if (result.success === false) {
      sound.playError();
      setMukadePulse({ id: Date.now(), type: 'error' });
    } else if (result.success && !result.scorpionAction) {
      setMukadeBonusGrowth(prev => Math.min(12, prev + 1));
      setMukadePulse({ id: Date.now(), type: 'command' });
    }

    if (result.clear) {
      if (taskCompletedNow) {
        setHistory([
          {
            command: commandText,
            path: currentPathBefore,
            output: "",
            isSuccess: true,
            notification: `🎉 Barakalla! ${currentDistro.name} bo'yicha barcha 45 ta topshiriq yakunlandi! Keyingi distro ochildi!`
          }
        ]);
      } else {
        setHistory([]);
      }
      return;
    }

    setHistory(prev => [
      ...prev,
      {
        command: commandText,
        path: currentPathBefore,
        output: outputText,
        isSuccess: result.success,
        notification: taskCompletedNow ? `Barakalla! "${currentStage.title}" muvaffaqiyatli bajarildi!` : null
      }
    ]);
  };

  const handleResetTerminal = () => {
    const newFs = new VirtualFS();
    setFs(newFs);
    setHistory([]);
    setInputVal('');
  };

  const handleApplyHint = (command) => {
    setInputVal(command);
    setMobileTab('terminal');
  };

  const handleRestartCurrentDistro = () => {
    if (currentUser) {
      authService.resetDistroProgress(currentUser.login, currentDistroId);
    }
    handleResetTerminal();
    setCurrentStageId(1);
    setCompletedStages([]);
    setShowCelebrationModal(false);
  };

  const handleLogout = () => {
    authService.logout();
    setCurrentUser(null);
  };

  const handleSwitchDistro = (distroId) => {
    const unlocked = currentUser?.unlockedDistros || ["ubuntu"];
    if (!unlocked.includes(distroId)) {
      alert(`🔒 Diqqat: Siz avval joriy (${currentDistro.name}) distroning 45 ta darsini to'liq tugatishingiz kerak!`);
      return;
    }
    setCurrentDistroId(distroId);
    if (currentUser) {
      authService.setActiveDistro(currentUser.login, distroId);
    }
    setShowDistroMenu(false);
  };

  const handleSwitchTheme = (themeId) => {
    setCurrentThemeId(themeId);
    if (currentUser) {
      authService.saveTheme(currentUser.login, themeId);
    }
    setShowThemeMenu(false);
  };

  const handleCompleteTutorial = () => {
    setShowTutorial(false);
    if (currentUser) {
      authService.markTutorialSeen(currentUser.login);
      setCurrentUser(prev => ({ ...prev, seenTutorial: true }));
    }
  };

  const isDistroFinished = completedStages.length >= 45;

  return (
    <div className={`flex flex-col h-screen w-screen ${theme.bg} ${theme.textMain} font-mono select-none overflow-hidden transition-colors duration-300`}>
      {showIceIntro && (
        <NeonIceIntro
          onShatterStart={() => setIsScreenFrozen(false)}
          onComplete={() => setShowIceIntro(false)}
        />
      )}
      <SnowEffect enabled={showSnow} themeId={currentThemeId} mukadePlowRef={mukadePlowRef} frozen={isScreenFrozen} />
      <ScorpionCursor
        enabled={showScorpionCursor}
        themeId={currentThemeId}
        completedCount={completedStages.length}
        bonusGrowth={mukadeBonusGrowth}
        pulseSignal={mukadePulse}
        plowRef={mukadePlowRef}
        followCursor={mukadeFollowCursor}
        frozen={isScreenFrozen}
      />
      {!currentUser && (
        <AuthModal onLoginSuccess={(user) => {
          setCurrentUser(user);
          setCurrentDistroId(user.activeDistro || "ubuntu");
          setCurrentThemeId(user.theme || "darkBlack");
          if (user.seenTutorial === false) {
            setShowTutorial(true);
          }
        }} />
      )}

      {showTutorial && (
        <OnboardingTutorial 
          theme={theme}
          onComplete={handleCompleteTutorial}
        />
      )}

      {/* Top Header */}
      <header className={`h-12 border-b ${theme.border} ${theme.bgHeader} px-3 sm:px-4 flex items-center justify-between z-20 flex-shrink-0`}>
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-lg ${theme.accentBg} flex items-center justify-center font-bold text-xs shadow-md`}>
              {currentDistro.icon}
            </div>
            <div className="hidden sm:block">
              <span className={`font-extrabold text-sm tracking-wide ${theme.textMain}`}>
                Bash<span className={theme.accent}>Learn</span>
              </span>
            </div>
          </div>

          {/* Distro Dropdown with Lock Status */}
          <div id="tour-distro" className="relative">
            <button
              onClick={() => {
                setShowDistroMenu(!showDistroMenu);
                setShowThemeMenu(false);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${theme.border} ${theme.bgCard} text-xs font-bold transition-all shadow-sm`}
            >
              <span>{currentDistro.icon}</span>
              <span className="max-w-[110px] truncate">{currentDistro.name}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>

            {showDistroMenu && (
              <div className={`absolute left-0 mt-2 w-64 rounded-xl border ${theme.border} ${theme.bgCard} shadow-2xl p-2 z-50`}>
                <div className={`text-[10px] font-bold uppercase tracking-wider ${theme.textDim} px-2 py-1`}>
                  Linux Distrolari (45 ta dars)
                </div>
                {distros.map(d => {
                  const unlocked = currentUser?.unlockedDistros?.includes(d.id);
                  const isCurrent = d.id === currentDistroId;

                  return (
                    <button
                      key={d.id}
                      onClick={() => handleSwitchDistro(d.id)}
                      className={`w-full text-left p-2 rounded-lg flex items-center justify-between text-xs transition-colors my-0.5 ${
                        isCurrent 
                          ? `${theme.accentBorder} border ${theme.accent} font-bold`
                          : unlocked 
                          ? `hover:${theme.bgSidebar} ${theme.textMain}`
                          : 'opacity-40 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-base">{d.icon}</span>
                        <div className="truncate">
                          <div>{d.name}</div>
                          <div className={`text-[9px] ${theme.textDim}`}>{d.pkgManager} paket boshqaruvi</div>
                        </div>
                      </div>
                      <div>
                        {unlocked ? (
                          <Unlock className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-rose-500" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Center: Mobile View Switcher */}
        <div className="flex md:hidden bg-black/10 p-0.5 rounded-lg border border-black/10 text-xs">
          <button
            onClick={() => setMobileTab('tasks')}
            className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition-all ${
              mobileTab === 'tasks' ? `${theme.accentBg} font-bold` : `${theme.textDim}`
            }`}
          >
            <BookOpen className="w-3 h-3" />
            <span>Vazifalar</span>
          </button>
          <button
            onClick={() => setMobileTab('terminal')}
            className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition-all ${
              mobileTab === 'terminal' ? `${theme.accentBg} font-bold` : `${theme.textDim}`
            }`}
          >
            <Terminal className="w-3 h-3" />
            <span>Terminal</span>
          </button>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2 text-xs">
          {/* Snow Toggle */}
          <button
            onClick={() => updateSnow(!showSnow)}
            title={showSnow ? "Qor yog'ishini o'chirish (yoki terminalda: qor off) — Yig'ilgan qorni kursor bilan supurib tashlang!" : "Qor yog'ishini yoqish (yoki terminalda: qor on)"}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-xs transition-all ${
              showSnow
                ? `${theme.accentBorder} ${theme.bgCard} ${theme.accent} font-bold shadow-sm`
                : `${theme.border} ${theme.bgCard} ${theme.textDim} opacity-75 hover:opacity-100`
            }`}
          >
            <Snowflake className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">Qor</span>
          </button>

          {/* Tokyo Ghoul Centipede (Mukade) Controls */}
          <div className="flex items-center rounded-lg border border-red-500/30 bg-black/20 p-0.5 shadow-sm">
            <button
              onClick={() => updateScorpionCursor(!showScorpionCursor)}
              title={showScorpionCursor ? "Mukade kursorini o'chirish (yoki terminalda: mukade off)" : "Mukade kursorini yoqish (yoki terminalda: mukade on)"}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs transition-all ${
                showScorpionCursor
                  ? `${theme.accentBorder} ${theme.bgCard} ${theme.accent} font-bold shadow-sm`
                  : `${theme.textDim} opacity-75 hover:opacity-100`
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-red-500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 4v16" />
                <path d="M9 4l-2-2M15 4l2-2" />
                <path d="M8 7H5l-1 2M16 7h3l1 2" />
                <path d="M8 11H5l-1 2M16 11h3l1 2" />
                <path d="M8 15H5l-1 2M16 15h3l1 2" />
                <path d="M10 19l-2 3M14 19l2 3" />
              </svg>
              <span className="hidden sm:inline">Mukade</span>
            </button>

            {/* Mode Toggle Button: Avto (o'zi yuradi) vs Kursor (kursor ortidan yuradi) */}
            {showScorpionCursor && (
              <button
                onClick={() => updateMukadeFollow(!mukadeFollowCursor)}
                title={
                  mukadeFollowCursor
                    ? "Hozir: Kursor ortidan yuradi. Mukade o'zi erkin kezishi uchun bosing! (terminal: mukade auto)"
                    : "Hozir: O'zi erkin kezmoqda. Kursor ortidan yurishi uchun bosing! (terminal: mukade follow)"
                }
                className={`flex items-center gap-1 px-2 py-1 ml-0.5 rounded-md text-xs transition-all font-semibold ${
                  mukadeFollowCursor
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30"
                    : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30"
                }`}
              >
                {mukadeFollowCursor ? (
                  <>
                    <MousePointer className="w-3 h-3 text-amber-400" />
                    <span>Kursor</span>
                  </>
                ) : (
                  <>
                    <Compass className="w-3 h-3 text-emerald-400 animate-pulse" />
                    <span>Avto</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Guide Tutorial */}
          <button
            onClick={() => setShowTutorial(true)}
            title="Qo'llanma va Tanishuv (Tutorial)"
            className={`flex items-center gap-1 px-2 py-1 rounded-lg border ${theme.border} ${theme.bgCard} text-xs ${theme.textDim} hover:${theme.textMain} transition-colors`}
          >
            <HelpCircle className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">Qo'llanma</span>
          </button>

          {/* Themes */}
          <div id="tour-themes" className="relative">
            <button
              onClick={() => {
                setShowThemeMenu(!showThemeMenu);
                setShowDistroMenu(false);
              }}
              title="Mavzular (Themes)"
              className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border ${theme.border} ${theme.bgCard} text-xs`}
            >
              <Palette className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden sm:inline">{theme.name}</span>
            </button>

            {showThemeMenu && (
              <div className={`absolute right-0 mt-2 w-48 rounded-xl border ${theme.border} ${theme.bgCard} shadow-2xl p-2 z-50`}>
                <div className={`text-[10px] font-bold uppercase tracking-wider ${theme.textDim} px-2 py-1`}>
                  Mavzular (4 xil)
                </div>
                {Object.values(themes).map(t => (
                  <button
                    key={t.id}
                    onClick={() => handleSwitchTheme(t.id)}
                    className={`w-full text-left p-2 rounded-lg text-xs flex items-center justify-between my-0.5 ${
                      t.id === currentThemeId ? 'font-bold bg-white/10' : `hover:${theme.bgSidebar}`
                    }`}
                  >
                    <span>{t.name}</span>
                    <span className="text-[10px] opacity-60">({t.type})</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={handleRestartCurrentDistro}
            title="Ushbu distroni qaytadan 1-bosqichdan boshlash"
            className={`flex items-center gap-1 px-2 py-1 text-xs rounded border ${theme.border} ${theme.bgCard} ${theme.textDim} hover:${theme.textMain} transition-colors`}
          >
            <RefreshCw className="w-3 h-3" />
            <span className="hidden lg:inline">Qayta boshlash</span>
          </button>

          {currentUser && (
            <button
              onClick={handleLogout}
              title="Kabinetdan chiqish"
              className="flex items-center gap-1 px-2 py-1 text-xs rounded bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 transition-colors"
            >
              <LogOut className="w-3 h-3" />
              <span className="hidden sm:inline">Chiqish</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
        <div id="tour-sidebar" className={`w-full md:w-[380px] lg:w-[420px] flex-shrink-0 h-full ${
          mobileTab === 'tasks' ? 'flex' : 'hidden md:flex'
        }`}>
          <SidebarTasks
            stages={stages}
            currentStageId={currentStageId}
            completedStages={completedStages}
            onSelectStage={(id) => {
              setCurrentStageId(id);
              setMobileTab('terminal');
            }}
            onApplyHint={handleApplyHint}
            theme={theme}
          />
        </div>

        <div className={`flex-1 flex-col h-full overflow-hidden ${theme.bgTerminal} ${
          mobileTab === 'terminal' ? 'flex' : 'hidden md:flex'
        }`}>
          <div id="tour-terminal" className="flex-1 min-h-0">
            <TerminalView
              history={history}
              onCommandSubmit={handleCommandSubmit}
              currentPathDisplay={fs.getDisplayPath()}
              onResetTerminal={handleResetTerminal}
              inputVal={inputVal}
              setInputVal={setInputVal}
              theme={theme}
              distro={currentDistro}
            />
          </div>

          <div id="tour-cheatsheet" className="flex-shrink-0">
            <CheatSheet
              cheatSheetData={cheatSheetData}
              onInsertCommand={(cmd) => setInputVal(cmd)}
              theme={theme}
            />
          </div>
        </div>
      </div>

      {/* Completion Modal */}
      {showCelebrationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className={`border-2 ${theme.accentBorder} ${theme.bgCard} rounded-2xl p-6 sm:p-7 max-w-md w-full text-center shadow-2xl animate-in fade-in zoom-in duration-300`}>
            <div className={`w-16 h-16 rounded-full ${theme.accentBg} mx-auto flex items-center justify-center text-3xl mb-4 animate-bounce shadow-lg`}>
              {currentDistro.icon}
            </div>

            <h3 className="text-xl font-bold mb-2">
              G'alaba! {currentDistro.name} Yakunlandi! 🎉
            </h3>
            
            <p className={`text-xs ${theme.textDim} leading-relaxed mb-6`}>
              Siz ushbu distributiv bo'yicha barcha 45 ta topshiriqni 100% muvaffaqiyatli yakunladingiz! Barcha keyingi Linux distrolari blokdan ochildi va rasmiy Sertifikatingiz tayyorlandi!
            </p>

            <div className="flex gap-2.5">
              <button
                onClick={() => setShowCelebrationModal(false)}
                className={`flex-1 py-2.5 px-4 rounded-xl ${theme.bgSidebar} text-xs font-semibold border ${theme.border}`}
              >
                Yopish
              </button>
              <button
                onClick={() => {
                  setShowCelebrationModal(false);
                  setShowDistroMenu(true);
                }}
                className={`flex-1 py-2.5 px-4 rounded-xl ${theme.accentBg} text-xs font-bold transition-all shadow-md`}
              >
                Keyingi Distroni Tanlash 🚀
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
