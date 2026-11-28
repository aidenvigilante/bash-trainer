import React, { useState, useRef, useEffect } from 'react';
import { Terminal as TerminalIcon, ShieldCheck, RefreshCw, Volume2, VolumeX, Maximize2, Minimize2, Trash2 } from 'lucide-react';
import { sound } from '../utils/soundEffects';

export default function TerminalView({
  history,
  onCommandSubmit,
  currentPathDisplay,
  onResetTerminal,
  inputVal,
  setInputVal,
  theme,
  distro
}) {
  const [cmdHistory, setCmdHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isSoundMuted, setIsSoundMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const terminalEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  const handleContainerClick = () => {
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    const isModifierRepeat = e.repeat && ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key);
    if (!isModifierRepeat) {
      sound.playKeypress(e.key);
    }
    
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = inputVal.trim();
      if (trimmed) {
        setCmdHistory(prev => [...prev, trimmed]);
        setHistoryIndex(-1);
      }
      onCommandSubmit(inputVal);
      setInputVal('');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const nextIdx = historyIndex === -1 ? cmdHistory.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setInputVal(cmdHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex === -1) return;
      const nextIdx = historyIndex + 1;
      if (nextIdx >= cmdHistory.length) {
        setHistoryIndex(-1);
        setInputVal('');
      } else {
        setHistoryIndex(nextIdx);
        setInputVal(cmdHistory[nextIdx]);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const val = inputVal.trim();
      const common = [
        "ls", "pwd", "cd", "mkdir", "touch", "cat", "cp", "mv", "rm", "clear", "echo", 
        "whoami", "date", "index.html", "backup.html", "arxiv.html", "loyihalar", 
        "grep", "head", "tail", "wc", "sort", "ps", "kill", "free", "df", "uptime", 
        "curl", "ping", "fastfetch", "neofetch", "htop", "mukade", "centipede", "scorpion", "qor", "snow", "sudo", "apt", "dnf", "pacman"
      ];
      const match = common.find(c => c.startsWith(val) && c !== val);
      if (match) {
        setInputVal(match);
      }
    }
  };

  const toggleSound = (e) => {
    e.stopPropagation();
    sound.muted = !isSoundMuted;
    setIsSoundMuted(!isSoundMuted);
  };

  const promptUser = `${distro.promptUser}@${distro.promptHost}`;
  const isLight = theme.type === "light";

  return (
    <div 
      onClick={handleContainerClick}
      className={`flex flex-col h-full ${theme.bgTerminal} font-mono text-xs sm:text-sm overflow-hidden select-text cursor-text relative ${
        isFullscreen ? 'fixed inset-0 z-40' : ''
      }`}
    >
      {/* Top bar of terminal window */}
      <div data-snow-ledge="bottom" className={`${isLight ? 'bg-slate-200/80 border-slate-300' : 'bg-black/50 border-white/10'} px-3 sm:px-4 py-2 border-b flex items-center justify-between select-none`}>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 mr-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56] inline-block shadow-[0_0_6px_rgba(255,95,86,0.6)]"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e] inline-block shadow-[0_0_6px_rgba(255,189,46,0.6)]"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f] inline-block shadow-[0_0_6px_rgba(39,201,63,0.6)]"></span>
          </div>
          <div className={`flex items-center gap-1.5 text-xs ${theme.textDim}`}>
            <TerminalIcon className={`w-3.5 h-3.5 ${theme.accent}`} />
            <span className="font-bold tracking-tight">{distro.name} Terminal (bash)</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Sound Toggle */}
          <button
            onClick={toggleSound}
            title={isSoundMuted ? "Ovozni yoqish" : "Ovozni o'chirish (Klaviatura & Yutuq tovushlari)"}
            className={`p-1 rounded border ${theme.border} ${theme.textDim} hover:${theme.textMain} transition-colors`}
          >
            {isSoundMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
          </button>

          {/* Fullscreen Toggle */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsFullscreen(!isFullscreen);
            }}
            title={isFullscreen ? "Kichraytirish" : "To'liq ekran"}
            className={`p-1 rounded border ${theme.border} ${theme.textDim} hover:${theme.textMain} transition-colors hidden sm:block`}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <span className={`text-[10px] px-2 py-0.5 rounded border ${theme.accentBorder} ${theme.accent} hidden md:flex items-center gap-1`}>
            <ShieldCheck className="w-3 h-3" /> {distro.osReleaseName}
          </span>

          <button 
            onClick={(e) => {
              e.stopPropagation();
              onResetTerminal();
            }}
            title="Terminalni tozalash va qayta ishga tushirish"
            className={`text-xs ${theme.textDim} hover:${theme.textMain} p-1 rounded hover:${theme.bgCard} transition-colors`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Terminal log output */}
      <div className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-2 select-text">
        {/* Welcome Banner */}
        <div data-snow-ledge="bottom" className={`text-xs pb-3 border-b ${theme.border} ${theme.textDim}`}>
          <div className={`font-bold mb-1 ${theme.accent} flex items-center gap-2`}>
            <span>{distro.icon}</span>
            <span>{distro.name} Terminal Simulator [Kernel {distro.kernel.split(' ')[2]}]</span>
          </div>
          <div>Yordam uchun <code className={theme.accent}>help</code> yoki <code className={theme.accent}>fastfetch</code> deb yozing.</div>
        </div>

        {/* Command history list */}
        {history.map((item, idx) => (
          <div key={idx} className="space-y-1">
            {/* Input line */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`font-bold ${theme.terminalPromptUser}`}>{promptUser}</span>
              <span className={theme.textDim}>:</span>
              <span className={`font-bold ${theme.terminalPromptPath}`}>{item.path}</span>
              <span className={`font-bold ${theme.terminalPromptUser}`}>$</span>
              <span className={`font-semibold ${theme.textMain}`}>{item.command}</span>
            </div>

            {/* Output line */}
            {item.output && (
              <pre className={`text-xs whitespace-pre-wrap pl-2 leading-relaxed ${
                item.isSuccess ? theme.textDim : 'text-rose-500 font-semibold'
              }`}>
                {item.output}
              </pre>
            )}

            {/* Task notification if any */}
            {item.notification && (
              <div className={`my-2 p-2.5 rounded-xl ${theme.accentBorder} border ${isLight ? 'bg-emerald-50 text-emerald-900' : 'bg-emerald-950/50 text-emerald-300'} text-xs flex items-center gap-2 shadow-sm animate-pulse`}>
                <span className="text-base">✨</span>
                <span className="font-bold">{item.notification}</span>
              </div>
            )}
          </div>
        ))}

        {/* Current Active Input Prompt */}
        <div className="flex items-center gap-1.5 pt-1">
          <span className={`font-bold ${theme.terminalPromptUser}`}>{promptUser}</span>
          <span className={theme.textDim}>:</span>
          <span className={`font-bold ${theme.terminalPromptPath}`}>{currentPathDisplay}</span>
          <span className={`font-bold ${theme.terminalPromptUser}`}>$</span>
          
          <div className="flex-1 flex items-center relative">
            <input
              ref={inputRef}
              type="text"
              autoFocus
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={handleKeyDown}
              className={`w-full bg-transparent outline-none border-none ${theme.terminalText} font-mono text-xs sm:text-sm p-0 m-0`}
              spellCheck="false"
              autoComplete="off"
            />
          </div>
        </div>

        <div ref={terminalEndRef} />
      </div>
    </div>
  );
}
