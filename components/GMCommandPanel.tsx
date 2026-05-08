
import React, { useState, useEffect, useRef } from 'react';
import { X, Terminal, ChevronRight, Zap } from 'lucide-react';

interface Props {
  onClose: () => void;
  onExecute: (command: string, args: string[]) => void;
}

const GMCommandPanel: React.FC<Props> = ({ onClose, onExecute }) => {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([
    'GM 系统已就绪...',
    '输入 "add coins [数量]" 来增加金币',
    '输入 "show vip" 锁定展示 VIP 降临弹窗，"hide vip" 关闭',
  ]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimInput = input.trim().toLowerCase();
    if (!trimInput) return;

    setHistory(prev => [...prev, `> ${input}`]);
    
    const parts = trimInput.split(/\s+/);
    const command = parts[0];
    const args = parts.slice(1);

    onExecute(command, args);
    
    // Add feedback to history
    if (command === 'add' && args[0] === 'coins') {
      const amount = parseInt(args[1], 10);
      setHistory(prev => [...prev, isNaN(amount) ? '错误: 数量无效' : `成功: 已添加 ${amount} 金币`]);
    } else if (command === 'show' && args[0] === 'vip') {
      const idx = args[1] ? parseInt(args[1], 10) : 0;
      setHistory(prev => [...prev, `成功: 已锁定展示 VIP 弹窗 (index=${isNaN(idx) ? 0 : idx})`]);
    } else if (command === 'hide' && args[0] === 'vip') {
      setHistory(prev => [...prev, '成功: 已关闭 VIP 弹窗']);
    } else {
      setHistory(prev => [...prev, '未知指令. 尝试 "add coins 1000" / "show vip" / "hide vip"']);
    }

    setInput('');
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[200] flex items-center justify-center p-4" onClick={onClose}>
      <div 
        className="w-full max-w-lg bg-splat-ink border-2 border-splat-purple rounded-2xl shadow-[0_0_30px_rgba(145,0,255,0.3)] overflow-hidden flex flex-col animate-in zoom-in duration-200"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-splat-dark px-4 py-3 flex justify-between items-center border-b border-splat-purple/30">
          <div className="flex items-center gap-2 text-splat-purple font-street">
            <Terminal size={18} />
            <span>管理员控制台 v1.0 (极速模式)</span>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Console Body */}
        <div className="flex-1 p-4 font-mono text-sm h-64 overflow-y-auto bg-black/40 flex flex-col gap-1">
          {history.map((line, i) => (
            <div key={i} className={line.startsWith('>') ? 'text-zinc-400' : line.startsWith('成功') ? 'text-splat-cyan' : line.startsWith('错误') ? 'text-splat-orange' : 'text-splat-purple'}>
              {line}
            </div>
          ))}
          <div ref={el => el?.scrollIntoView({ behavior: 'smooth' })} />
        </div>

        {/* Quick Actions */}
        <div className="px-4 py-2 bg-splat-dark flex gap-2 border-t border-white/5 overflow-x-auto no-scrollbar">
          <button 
            onClick={() => { setInput('add coins 1000'); inputRef.current?.focus(); }}
            className="whitespace-nowrap flex items-center gap-1 px-3 py-1 bg-splat-purple/10 text-splat-purple rounded-lg text-xs border border-splat-purple/20 transition-all hover:scale-105 active:scale-95"
          >
            <Zap size={12} /> +1000 金币
          </button>
          <button 
            onClick={() => { setInput('add coins 10000'); inputRef.current?.focus(); }}
            className="whitespace-nowrap flex items-center gap-1 px-3 py-1 bg-splat-purple/10 text-splat-purple rounded-lg text-xs border border-splat-purple/20 transition-all hover:scale-105 active:scale-95"
          >
            <Zap size={12} /> +10000 金币
          </button>
          <button
            onClick={() => { setInput('show vip'); inputRef.current?.focus(); }}
            className="whitespace-nowrap flex items-center gap-1 px-3 py-1 bg-splat-yellow/10 text-splat-yellow rounded-lg text-xs border border-splat-yellow/30 transition-all hover:scale-105 active:scale-95"
          >
            <Zap size={12} /> 锁定 VIP 弹窗
          </button>
          <button
            onClick={() => { setInput('hide vip'); inputRef.current?.focus(); }}
            className="whitespace-nowrap flex items-center gap-1 px-3 py-1 bg-splat-cyan/10 text-splat-cyan rounded-lg text-xs border border-splat-cyan/30 transition-all hover:scale-105 active:scale-95"
          >
            <Zap size={12} /> 关闭 VIP 弹窗
          </button>
        </div>

        {/* Input */}
        <form onSubmit={handleSubmit} className="p-4 bg-splat-ink flex items-center gap-2">
          <ChevronRight size={18} className="text-splat-purple" />
          <input 
            ref={inputRef}
            type="text" 
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="输入指令..."
            className="flex-1 bg-transparent border-none outline-none text-white font-mono placeholder:text-zinc-700"
          />
        </form>
      </div>
    </div>
  );
};

export default GMCommandPanel;
