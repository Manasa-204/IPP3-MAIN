/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, 
  Grid,
  Grid2X2, 
  Layout, 
  Play, 
  Settings2, 
  Info, 
  Code2, 
  Trash2, 
  RefreshCw,
  FastForward,
  ChevronRight,
  Maximize2
} from 'lucide-react';
import { VisionOperation, PanelState } from './types';
import { OPERATION_DESCRIPTIONS, CODE_SNIPPETS } from './constants';
import { 
  getBinaryData, 
  applyMorphology, 
  skeletonize, 
  skeletonizeStep,
  getConvexHull, 
  getPointsFromBinary, 
  drawHullOnGrid,
  detectCorners
} from './lib/vision-algorithms';

// --- Components ---

const Header = () => (
  <header className="relative z-10 border-b border-white/20 bg-white/15 backdrop-blur-xl p-4 flex justify-between items-center shrink-0">
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg"
           style={{ background: 'linear-gradient(135deg,#7c6fcd,#93c5fd)' }}>
        <Grid size={18} className="text-white" />
      </div>
      <div>
        <h1 className="text-lg font-black tracking-tighter uppercase italic text-[#2d2a3e]">MorphoVision Lab</h1>
        <p className="text-[9px] font-bold text-[#7a748f] uppercase tracking-[0.2em]">Interactive Vision Lab Console</p>
      </div>
    </div>
    <div className="flex gap-4">
      <div className="px-3 py-1 font-mono text-[9px] rounded-full text-[#7a748f]"
           style={{ background:'rgba(255,255,255,0.3)', border:'1px solid rgba(255,255,255,0.4)' }}>
        BUILD v1.0.5 — OPS_READY
      </div>
    </div>
  </header>
);

// Speed preset → numeric value mapping
const SPEED_PRESETS = [
  { label: 'Slow',   value: 20  },
  { label: 'Medium', value: 50  },
  { label: 'Fast',   value: 100 },
] as const;

function speedLabel(speed: number): 'Slow' | 'Medium' | 'Fast' {
  let closest = SPEED_PRESETS[0] as typeof SPEED_PRESETS[number];
  for (const p of SPEED_PRESETS) {
    if (Math.abs(p.value - speed) < Math.abs(closest.value - speed)) closest = p;
  }
  return closest.label;
}

// Short label per operation for the dropdown
const OPERATION_SHORT: Record<VisionOperation, string> = {
  [VisionOperation.EROSION]:          'Shrinks foreground',
  [VisionOperation.DILATION]:         'Grows foreground',
  [VisionOperation.OPENING]:          'Removes noise',
  [VisionOperation.CLOSING]:          'Fills holes',
  [VisionOperation.SKELETONIZATION]:  'Extracts skeleton',
  [VisionOperation.CONVEX_HULL]:      'Wraps boundary',
  [VisionOperation.CORNER_DETECTION]: 'Finds corners',
};

function OperationDropdown({ value, onChange }: { value: VisionOperation; onChange: (op: VisionOperation) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full font-black text-[10px] uppercase tracking-widest transition-all"
        style={{ background:'rgba(255,255,255,0.35)', border:'1px solid rgba(255,255,255,0.4)', color:'#2d2a3e', minWidth:'9rem' }}
      >
        <span className="flex-1 text-left">{value}</span>
        <ChevronRight size={9} className={`transition-transform text-[#7a748f] shrink-0 ${open ? 'rotate-90' : ''}`} />
      </button>

      {open && (
        <motion.div
          initial={{ opacity: 0, y: -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.97 }}
          transition={{ duration: 0.15 }}
          className="absolute bottom-full left-0 mb-1.5 z-50 w-52 overflow-hidden rounded-2xl"
          style={{ background:'rgba(240,238,248,0.95)', border:'1px solid rgba(255,255,255,0.4)', backdropFilter:'blur(16px)', boxShadow:'0 8px 32px rgba(124,111,205,0.18)' }}
        >
          {Object.values(VisionOperation).map(op => (
            <button
              key={op}
              onClick={() => { onChange(op); setOpen(false); }}
              className="w-full text-left px-3 py-2.5 transition-colors flex items-center justify-between gap-2 group"
              style={op === value ? { background:'linear-gradient(135deg,rgba(124,111,205,0.15),rgba(147,197,253,0.15))' } : {}}
            >
              <div>
                <div className={`text-[10px] font-black uppercase tracking-widest ${op === value ? 'text-[#7c6fcd]' : 'text-[#2d2a3e]'}`}>{op}</div>
                <div className="text-[8px] text-[#7a748f] mt-0.5">{OPERATION_SHORT[op]}</div>
              </div>
              {op === value && (
                <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background:'linear-gradient(135deg,#7c6fcd,#93c5fd)' }} />
              )}
            </button>
          ))}
        </motion.div>
      )}
    </div>
  );
}

function SpeedDropdown({ speed, onChange }: { speed: number; onChange: (v: number) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest transition-all backdrop-blur-sm"
        style={{ background:'rgba(255,255,255,0.3)', border:'1px solid rgba(255,255,255,0.4)', color:'#2d2a3e' }}
      >
        <FastForward size={10} className="text-[#7c6fcd]" />
        Speed
        <span className="text-[#7c6fcd] ml-0.5">{speedLabel(speed)}</span>
        <ChevronRight size={9} className={`transition-transform text-[#7a748f] ${open ? 'rotate-90' : ''}`} />
      </button>

      {open && (
        <motion.div
          initial={{ opacity: 0, y: -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.97 }}
          transition={{ duration: 0.15 }}
          className="absolute top-full left-0 mt-1.5 z-50 min-w-[120px] overflow-hidden rounded-2xl"
          style={{ background:'rgba(240,238,248,0.92)', border:'1px solid rgba(255,255,255,0.4)', backdropFilter:'blur(16px)', boxShadow:'0 8px 32px rgba(124,111,205,0.18)' }}
        >
          {SPEED_PRESETS.map(preset => (
            <button
              key={preset.label}
              onClick={() => { onChange(preset.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-[9px] font-black uppercase tracking-widest transition-colors flex items-center justify-between
                ${speedLabel(speed) === preset.label
                  ? 'text-white'
                  : 'text-[#7a748f] hover:text-[#2d2a3e]'
                }`}
              style={speedLabel(speed) === preset.label
                ? { background:'linear-gradient(135deg,#7c6fcd,#93c5fd)' }
                : { background:'transparent' }}
            >
              {preset.label}
              <span className="font-mono opacity-50">{preset.value}</span>
            </button>
          ))}
        </motion.div>
      )}
    </div>
  );
}

function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
    >
      {children}
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-52 pointer-events-none"
        >
          <div className="text-white text-[10px] leading-relaxed rounded-xl px-3 py-2 shadow-xl"
               style={{ background:'rgba(45,42,62,0.92)', border:'1px solid rgba(255,255,255,0.15)', backdropFilter:'blur(12px)' }}>
            {text}
          </div>
          <div className="w-2 h-2 rotate-45 mx-auto -mt-1" style={{ background:'rgba(45,42,62,0.92)' }} />
        </motion.div>
      )}
    </div>
  );
}

const IconButton = ({ icon: Icon, onClick, active = false, label = "", primary = false }: { icon: any, onClick: () => void, active?: boolean, label?: string, primary?: boolean }) => (
  <button
    onClick={onClick}
    title={label}
    className={`pill-btn disabled:opacity-30 ${
      primary ? 'pill-btn-primary' :
      active   ? 'pill-btn-active'  : 'pill-btn-default'
    }`}
  >
    <Icon size={13} />
    {label && <span className="hidden sm:inline">{label}</span>}
  </button>
);

export default function App() {
  const [panels, setPanels] = useState<PanelState[]>([
    { 
      id: '1', 
      image: null, 
      operation: VisionOperation.EROSION, 
      params: { kernelSize: 3, threshold: 128, scales: 3, speed: 50 },
      isPlaying: false,
      isComplete: false
    }
  ]);
  const [layoutMode, setLayoutMode] = useState<1 | 2>(1);
  const [isSyncMode, setIsSyncMode] = useState(false);

  const addPanel = () => {
    if (panels.length < 4) {
      setPanels([...panels, { 
        id: Math.random().toString(36).substr(2, 9), 
        image: null, 
        operation: VisionOperation.EROSION, 
        params: { ...panels[0].params },
        isPlaying: false,
        isComplete: false
      }]);
    }
  };

  const removePanel = (id: string) => {
    if (panels.length > 1) {
      setPanels(panels.filter(p => p.id !== id));
    }
  };

  const updatePanel = (id: string, updates: { 
    image?: string | null, 
    operation?: VisionOperation, 
    params?: Partial<import('./types').PanelParams>,
    isPlaying?: boolean,
    isComplete?: boolean,
    lastResult?: number[][] | null
  }) => {
    setPanels(current => current.map(p => {
      if (p.id === id) {
        let newPanel = { ...p, ...updates };
        if (updates.params) {
          newPanel.params = { ...p.params, ...updates.params };
        }
        return newPanel as any;
      }
      
      if (isSyncMode) {
        let syncedPanel = { ...p, ...updates };
        if (updates.params) {
          syncedPanel.params = { ...p.params, ...updates.params };
        }
        return { ...syncedPanel, id: p.id, image: p.image } as any;
      }
      
      return p;
    }));
  };

  const syncAllImages = (image: string | null) => {
    if (isSyncMode) {
      setPanels(current => current.map(p => ({ ...p, image, isComplete: false, isPlaying: false })));
    }
  };

  return (
    <div className="min-h-screen font-sans text-[#2d2a3e] flex flex-col relative">
      {/* Ambient background blobs */}
      <div className="bg-blobs">
        <div className="bg-blob bg-blob-1" />
        <div className="bg-blob bg-blob-2" />
        <div className="bg-blob bg-blob-3" />
      </div>

      <Header />
      
      <main className="flex-1 p-6 flex flex-col gap-6 relative z-10">
        {/* Global Toolbar */}
        <div className="glass-panel flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="flex gap-3 items-center">
            <span className="font-bold text-xs uppercase tracking-widest text-[#7a748f]">Layout</span>
            <IconButton icon={Maximize2} onClick={() => setLayoutMode(1)} active={layoutMode === 1} label="Single" />
            <IconButton icon={Grid2X2} onClick={() => setLayoutMode(2)} active={layoutMode === 2} label="Split" />
          </div>

          <div className="flex gap-3 items-center">
            <div className="h-6 w-px mx-1" style={{ background:'rgba(200,194,224,0.4)' }} />
            <Tooltip text="Mirrors image uploads and parameter changes across all panels simultaneously. Useful for comparing algorithms on the same input.">
              <IconButton icon={RefreshCw} onClick={() => setIsSyncMode(!isSyncMode)} active={isSyncMode} label="Toggle Sync Mode" />
            </Tooltip>
            <Tooltip text="Adds a new independent analysis panel. Run different algorithms side by side on the same or different images. Max 4 panels.">
              <IconButton icon={Upload} onClick={addPanel} label="Add Analysis Panel" />
            </Tooltip>
          </div>
        </div>

        {/* Panel Grid */}
        <div className={`grid gap-6 flex-1 items-start relative z-10 ${
          layoutMode === 1 ? 'grid-cols-1 max-w-7xl mx-auto w-full' : 
          'grid-cols-1 lg:grid-cols-2'
        }`}>
          <AnimatePresence mode="popLayout">
            {panels.map((panel) => (
              <motion.div
                key={panel.id}
                layout
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                transition={{ type: 'spring', damping: 20, stiffness: 300 }}
              >
                <VisionPanel 
                  panel={panel} 
                  onUpdate={(updates) => {
                    updatePanel(panel.id, updates);
                    if (updates.image !== undefined) syncAllImages(updates.image);
                  }}
                  onRemove={() => removePanel(panel.id)}
                  canRemove={panels.length > 1}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </main>

      <footer className="relative z-10 p-4 text-center text-xs font-mono uppercase tracking-[0.2em] text-[#7a748f]"
               style={{ background:'rgba(255,255,255,0.12)', borderTop:'1px solid rgba(255,255,255,0.2)' }}>
        <div className="flex flex-wrap items-center justify-center gap-6 mb-2">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-sm bg-white" />
            <span className="text-[9px]">Foreground pixel (active)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-sm bg-white/20 border border-white/20" />
            <span className="text-[9px]">Ghost frame (original)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-sm" style={{ background:'linear-gradient(135deg,#7c6fcd,#a78bfa)' }} />
            <span className="text-[9px]">Morphology op</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-sm" style={{ background:'linear-gradient(135deg,#93c5fd,#67e8f9)' }} />
            <span className="text-[9px]">Feature analysis op</span>
          </div>
          <div className="flex items-center gap-2 opacity-60">
            <kbd className="px-1.5 py-0.5 rounded text-[8px] font-mono" style={{ background:'rgba(255,255,255,0.2)', border:'1px solid rgba(255,255,255,0.3)' }}>Space</kbd>
            <kbd className="px-1.5 py-0.5 rounded text-[8px] font-mono" style={{ background:'rgba(255,255,255,0.2)', border:'1px solid rgba(255,255,255,0.3)' }}>R</kbd>
            <kbd className="px-1.5 py-0.5 rounded text-[8px] font-mono" style={{ background:'rgba(255,255,255,0.2)', border:'1px solid rgba(255,255,255,0.3)' }}>C</kbd>
            <kbd className="px-1.5 py-0.5 rounded text-[8px] font-mono" style={{ background:'rgba(255,255,255,0.2)', border:'1px solid rgba(255,255,255,0.3)' }}>S</kbd>
            <span className="text-[9px]">Play · Stop · Clear · Source</span>
          </div>
        </div>
        <div className="text-[8px] opacity-40">Experimental Visualization &copy; 2024 — MorphoVision Structural Lab</div>
      </footer>
    </div>
  );
}

function VisionPanel({ panel, onUpdate, onRemove, canRemove }: { 
  panel: PanelState & { lastResult?: number[][] | null }, 
  onUpdate: (u: { 
    image?: string | null, 
    operation?: VisionOperation, 
    params?: Partial<import('./types').PanelParams>,
    isPlaying?: boolean,
    isComplete?: boolean,
    lastResult?: number[][] | null
  }) => void,
  onRemove: () => void,
  canRemove: boolean
}) {
  const [activeTab, setActiveTab] = useState<'visual' | 'info'>('visual');
  const [showDetails, setShowDetails] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showCommitToast, setShowCommitToast] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [originalSource, setOriginalSource] = useState<string | null>(panel.image);

  useEffect(() => {
    if (panel.image && !originalSource) {
      setOriginalSource(panel.image);
    }
  }, [panel.image]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const data = ev.target?.result as string;
        setOriginalSource(data);
        onUpdate({ image: data, isComplete: false, isPlaying: false, lastResult: null });
      };
      reader.readAsDataURL(file);
    }
  };

  const loadImageData = (data: string) => {
    setOriginalSource(data);
    setProgress(0);
    onUpdate({ image: data, isComplete: false, isPlaying: false, lastResult: null });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => loadImageData(ev.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const loadSampleImage = () => {
    // Draw a programmatic sample: bold letter "A" on black background
    const size = 200;
    const cvs = document.createElement('canvas');
    cvs.width = size; cvs.height = size;
    const ctx = cvs.getContext('2d')!;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 160px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', size / 2, size / 2 + 8);
    loadImageData(cvs.toDataURL());
  };

  const togglePlayback = () => {
    if (panel.isComplete) {
      onUpdate({ isPlaying: true, isComplete: false });
    } else {
      onUpdate({ isPlaying: !panel.isPlaying });
    }
  };

  const resetPanel = () => {
    setProgress(0);
    onUpdate({ isPlaying: false, isComplete: false, lastResult: null });
  };

  const resetToOriginal = () => {
    if (originalSource) {
      onUpdate({ image: originalSource, isComplete: false, isPlaying: false, lastResult: null });
    }
  };

  const handleCommit = (result: number[][]) => {
    const canvas = document.createElement('canvas');
    canvas.width = result[0].length;
    canvas.height = result.length;
    const ctx = canvas.getContext('2d')!;
    const imageData = ctx.createImageData(canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const val = result[y][x] === 1 ? 255 : 0;
        const idx = (y * canvas.width + x) * 4;
        imageData.data[idx] = val;
        imageData.data[idx+1] = val;
        imageData.data[idx+2] = val;
        imageData.data[idx+3] = 255;
      }
    }
    ctx.putImageData(imageData, 0, 0);
    onUpdate({ image: canvas.toDataURL(), isComplete: false, isPlaying: false, lastResult: null });
    setProgress(0);
    setShowCommitToast(true);
    setTimeout(() => setShowCommitToast(false), 2000);
  };

  // Keyboard shortcuts: Space = play/pause, R = stop, C = clear, S = source
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'Space') { e.preventDefault(); togglePlayback(); }
      if (e.key === 'r' || e.key === 'R') resetPanel();
      if (e.key === 'c' || e.key === 'C') onUpdate({ image: null, lastResult: null, isPlaying: false, isComplete: false });
      if (e.key === 's' || e.key === 'S') resetToOriginal();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [panel.isPlaying, panel.isComplete, originalSource]);

  return (
    <motion.div
      className="glass-panel flex flex-col overflow-hidden"
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
    >
      {/* Top Bar */}
      <div className="p-3 flex justify-between items-center shrink-0"
           style={{ background:'rgba(255,255,255,0.18)', borderBottom:'1px solid rgba(255,255,255,0.22)' }}>
        <div className="flex gap-4 items-center">
          <div className="flex gap-1.5">
            <div className={`w-1.5 h-1.5 rounded-full transition-colors ${panel.isPlaying ? 'bg-[#7c6fcd] animate-pulse' : 'bg-white/30'}`} />
            <div className="w-1.5 h-1.5 rounded-full bg-white/20" />
            <div className="w-1.5 h-1.5 rounded-full bg-white/20" />
          </div>
          <span className="text-[10px] font-black uppercase text-[#2d2a3e] tracking-widest flex items-center gap-2">
            Signal Processor
            <span className="opacity-30">|</span>
            {/* Category dot: purple = morphology, blue = feature analysis */}
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                background: [VisionOperation.CORNER_DETECTION, VisionOperation.CONVEX_HULL].includes(panel.operation)
                  ? 'linear-gradient(135deg,#93c5fd,#67e8f9)'
                  : 'linear-gradient(135deg,#7c6fcd,#a78bfa)'
              }}
            />
            <span style={{ background:'linear-gradient(90deg,#7c6fcd,#93c5fd)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', backgroundClip:'text' }}>
              {panel.operation}
            </span>
          </span>
        </div>
        <div className="flex gap-4 items-center">
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="text-[9px] font-black uppercase text-[#7a748f] hover:text-[#2d2a3e] transition-all tracking-widest"
          >
            {showDetails ? 'Minimize HUD' : 'Telemetry'}
          </button>
          {canRemove && (
            <button onClick={onRemove} className="text-white/30 hover:text-rose-400 transition-colors">
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Body: canvas column + sidebar side by side */}
      <div className="flex flex-row min-h-0">

        {/* Left column: canvas (fixed height) + comparison + controls, scrollable */}
        <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">

          {/* Progress bar — visible only while processing */}
          {panel.isPlaying && !panel.isComplete && (
            <div className="shrink-0 h-0.5 mx-3 mt-3 rounded-full overflow-hidden" style={{ background:'rgba(255,255,255,0.1)' }}>
              <motion.div
                className="h-full rounded-full"
                style={{ background:'linear-gradient(90deg,#7c6fcd,#93c5fd,#f0abfc)' }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.15, ease: 'linear' }}
              />
            </div>
          )}
          {panel.isComplete && (
            <div className="shrink-0 h-0.5 mx-3 mt-3 rounded-full" style={{ background:'linear-gradient(90deg,#7c6fcd,#93c5fd,#f0abfc)' }} />
          )}

          {/* Canvas — glowing frame + vignette */}
          <div className="canvas-glow-frame shrink-0 mx-3 mt-3 mb-0 relative">
            {/* Commit toast */}
            <AnimatePresence>
              {showCommitToast && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest text-white pointer-events-none"
                  style={{ background:'linear-gradient(135deg,#7c6fcd,#93c5fd)', boxShadow:'0 4px 20px rgba(124,111,205,0.4)' }}
                >
                  ✓ Result committed to buffer
                </motion.div>
              )}
            </AnimatePresence>
            <div
              className={`canvas-vignette workspace group relative h-[420px] transition-all duration-200 ${isDragging ? 'brightness-125' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              {/* Speed dropdown */}
              <div className="absolute top-2 left-2 z-20">
                <SpeedDropdown
                  speed={panel.params.speed}
                  onChange={(v) => onUpdate({ params: { speed: v } })}
                />
              </div>

              {panel.image ? (
                <VisualizerEngine
                  panel={panel}
                  onComplete={(result) => { setProgress(100); onUpdate({ isComplete: true, isPlaying: false, lastResult: result }); }}
                  onProgress={setProgress}
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-8">
                  {/* Drop zone ring */}
                  <motion.div
                    animate={isDragging ? { scale: 1.08, borderColor: 'rgba(147,197,253,0.8)' } : { scale: 1, borderColor: 'rgba(255,255,255,0.15)' }}
                    transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                    className="w-24 h-24 rounded-3xl border-2 border-dashed flex flex-col items-center justify-center gap-2 cursor-pointer"
                    style={{ background: isDragging ? 'rgba(147,197,253,0.08)' : 'rgba(255,255,255,0.04)' }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={28} className="text-white/40" />
                    <span className="text-[8px] font-black uppercase tracking-widest text-white/30">Drop or Click</span>
                  </motion.div>

                  {/* Labels */}
                  <div className="text-center space-y-1">
                    <p className="text-xs font-black uppercase tracking-widest text-white/40">
                      {isDragging ? 'Release to load image' : 'Import any image to begin'}
                    </p>
                    <p className="text-[9px] text-white/20">PNG, JPG, SVG — any format works</p>
                  </div>

                  {/* Divider */}
                  <div className="flex items-center gap-3 w-48">
                    <div className="flex-1 h-px bg-white/10" />
                    <span className="text-[8px] text-white/20 uppercase tracking-widest">or</span>
                    <div className="flex-1 h-px bg-white/10" />
                  </div>

                  {/* Sample button */}
                  <button
                    onClick={loadSampleImage}
                    className="pill-btn pill-btn-active text-[9px] px-5 py-2"
                  >
                    Try Sample Image
                  </button>
                </div>
              )}
              <input type="file" ref={fileInputRef} hidden onChange={handleImageUpload} accept="image/*" />
            </div>
          </div>

          {/* Comparison thumbnails — hidden when no image */}
          {panel.image && (
            <div className="comparison-area shrink-0">
              <div className="flex flex-col items-center gap-1">
                <span className="text-[8px] font-black text-white/40 uppercase tracking-wider">Input Buffer</span>
                <div className="w-40 h-20 rounded-xl border border-white/10 flex items-center justify-center overflow-hidden"
                     style={{ background:'rgba(30,27,48,0.8)' }}>
                  <img src={originalSource || ''} className="max-w-full max-h-full image-render-pixel opacity-70 contrast-125" />
                </div>
              </div>
              <div className="flex flex-col items-center gap-1">
                <span className="text-[8px] font-black text-white/40 uppercase tracking-wider">Processing State</span>
                <div className="w-40 h-20 rounded-xl border border-white/10 flex items-center justify-center overflow-hidden relative"
                     style={{ background:'rgba(30,27,48,0.8)' }}>
                  {panel.isComplete ? (
                    <motion.img
                      key={panel.image}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3 }}
                      src={panel.image}
                      className="max-w-full max-h-full image-render-pixel"
                    />
                  ) : (
                    <div className="text-white/20 animate-pulse"><Info size={16} /></div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Controls Bar */}
          <div className="controls-bar shrink-0">
            <OperationDropdown
              value={panel.operation}
              onChange={(op) => onUpdate({ operation: op, isComplete: false, isPlaying: false })}
            />

            <div className="flex gap-2">
              <IconButton
                icon={panel.isPlaying ? (p: any) => <div className="flex gap-0.5"><div className="w-1 h-3 bg-current rounded-sm" /><div className="w-1 h-3 bg-current rounded-sm" /></div> : Play}
                onClick={togglePlayback}
                active={panel.isPlaying}
                label={panel.isPlaying ? "Pause" : "Play"}
              />
              <IconButton icon={RefreshCw} onClick={resetPanel} label="Stop" />
              <IconButton
                icon={Trash2}
                onClick={() => onUpdate({ image: null, lastResult: null, isPlaying: false, isComplete: false })}
                label="Clear"
              />
            </div>

            <div className="flex-1 flex flex-col gap-1 max-w-xs px-2">
              <div className="flex items-center gap-3">
                <span className="text-[8px] font-black text-[#7a748f] uppercase whitespace-nowrap">Kernel</span>
                <input
                  type="range" min="3" max="21" step="2"
                  value={panel.params.kernelSize}
                  onChange={(e) => onUpdate({ params: { kernelSize: parseFloat(e.target.value) }, isComplete: false, isPlaying: false })}
                  className="flex-1 accent-[#7c6fcd]"
                  list="kernel-ticks"
                />
                <span className="text-[10px] font-mono text-[#7a748f] w-8 text-right">{panel.params.kernelSize}px</span>
              </div>
              {/* Tick labels */}
              <div className="flex justify-between px-[calc(0.5rem+2px)] pointer-events-none">
                {[3, 7, 11, 15, 21].map(v => (
                  <span key={v} className={`text-[7px] font-mono transition-colors ${panel.params.kernelSize === v ? 'text-[#7c6fcd] font-black' : 'text-[#7a748f]/50'}`}>{v}</span>
                ))}
              </div>
            </div>

            {panel.isComplete && panel.lastResult && (
              <IconButton
                icon={ChevronRight}
                onClick={() => handleCommit(panel.lastResult!)}
                primary
                label="Commit → Buffer"
              />
            )}

            <IconButton icon={Layout} onClick={resetToOriginal} label="Source" />
          </div>
        </div>

        {/* Right column: sidebar */}
        {showDetails && (
          <div className="side-panel flex flex-col overflow-hidden">
            <div className="relative flex-1 overflow-hidden">
              {/* Scroll fade hint at top */}
              <div className="absolute top-0 left-0 right-0 h-6 z-10 pointer-events-none"
                   style={{ background:'linear-gradient(to bottom, rgba(255,255,255,0.18), transparent)' }} />
              <div className="flex-1 overflow-y-auto h-full p-4 space-y-5 scroll-hide">
                {/* Tab bar */}
                <div className="flex gap-1 pb-3" style={{ borderBottom:'1px solid rgba(200,194,224,0.3)' }}>
                  <button
                    onClick={() => setActiveTab('visual')}
                    className={`flex-1 text-[9px] font-black uppercase py-2 rounded-full transition-all ${activeTab === 'visual' ? 'text-white' : 'text-[#7a748f] hover:text-[#2d2a3e]'}`}
                    style={activeTab === 'visual' ? { background:'linear-gradient(135deg,#7c6fcd,#93c5fd)' } : {}}
                  >Stats</button>
                  <button
                    onClick={() => setActiveTab('info')}
                    className={`flex-1 text-[9px] font-black uppercase py-2 rounded-full transition-all ${activeTab === 'info' ? 'text-white' : 'text-[#7a748f] hover:text-[#2d2a3e]'}`}
                    style={activeTab === 'info' ? { background:'linear-gradient(135deg,#7c6fcd,#93c5fd)' } : {}}
                  >More Info</button>
                </div>

              {activeTab === 'visual' && (
                <div className="space-y-3">
                  <StatCard label="Pipeline State" value={panel.isPlaying ? "Processing..." : panel.isComplete ? "Sync Complete" : "Idle"} />
                  <StatCard label="Spatial Neighborhood" value={`${panel.params.kernelSize}px Window`} />
                  <StatCard
                    label="Compute Mode"
                    value={[VisionOperation.CORNER_DETECTION, VisionOperation.CONVEX_HULL].includes(panel.operation) ? "Feature Analysis" : "Pixel Mutation"}
                  />
                  <div className="p-3 rounded-2xl space-y-3" style={{ background:'rgba(255,255,255,0.2)', border:'1px solid rgba(255,255,255,0.3)' }}>
                    <h4 className="hud-label tracking-tighter">Bitmask Preview</h4>
                    <BitmaskPreview image={panel.image} threshold={panel.params.threshold} lastResult={panel.lastResult ?? null} />
                  </div>
                </div>
              )}

              {activeTab === 'info' && (
                <AlgorithmInfoPanel operation={panel.operation} />
              )}
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// Downsample a binary grid to N×N by majority vote within each block
function downsample(grid: number[][], n: number): number[][] {
  const srcH = grid.length;
  const srcW = grid[0]?.length ?? 0;
  if (srcH === 0 || srcW === 0) return Array.from({ length: n }, () => Array(n).fill(0));
  const result: number[][] = [];
  for (let row = 0; row < n; row++) {
    const r: number[] = [];
    for (let col = 0; col < n; col++) {
      const y0 = Math.floor((row / n) * srcH);
      const y1 = Math.floor(((row + 1) / n) * srcH);
      const x0 = Math.floor((col / n) * srcW);
      const x1 = Math.floor(((col + 1) / n) * srcW);
      let sum = 0, count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          sum += grid[y]?.[x] ?? 0;
          count++;
        }
      }
      r.push(count > 0 && sum / count >= 0.5 ? 1 : 0);
    }
    result.push(r);
  }
  return result;
}

function BitmaskPreview({ image, threshold, lastResult }: {
  image: string | null;
  threshold: number;
  lastResult: number[][] | null;
}) {
  const [grid, setGrid] = useState<number[][]>(() => Array.from({ length: 5 }, () => Array(5).fill(0)));
  const [density, setDensity] = useState(0);

  useEffect(() => {
    // Prefer lastResult (post-processing) if available
    if (lastResult && lastResult.length > 0) {
      const small = downsample(lastResult, 5);
      setGrid(small);
      const total = lastResult.flat().length;
      const fg = lastResult.flat().reduce((a, v) => a + v, 0);
      setDensity(total > 0 ? Math.round((fg / total) * 100) : 0);
      return;
    }

    if (!image) {
      setGrid(Array.from({ length: 5 }, () => Array(5).fill(0)));
      setDensity(0);
      return;
    }

    // Decode the current image into a binary grid
    const img = new Image();
    img.src = image;
    img.onload = () => {
      const res = 100;
      const cvs = document.createElement('canvas');
      cvs.width = res; cvs.height = res;
      const ctx = cvs.getContext('2d')!;
      ctx.fillStyle = 'black';
      ctx.fillRect(0, 0, res, res);
      const scale = Math.min(res / img.width, res / img.height);
      ctx.drawImage(img, (res - img.width * scale) / 2, (res - img.height * scale) / 2, img.width * scale, img.height * scale);
      const data = ctx.getImageData(0, 0, res, res).data;
      const binary: number[][] = [];
      for (let y = 0; y < res; y++) {
        const row: number[] = [];
        for (let x = 0; x < res; x++) {
          const i = (y * res + x) * 4;
          row.push(((data[i] + data[i+1] + data[i+2]) / 3) > threshold ? 1 : 0);
        }
        binary.push(row);
      }
      setGrid(downsample(binary, 5));
      const fg = binary.flat().reduce((a, v) => a + v, 0);
      setDensity(Math.round((fg / (res * res)) * 100));
    };
  }, [image, threshold, lastResult]);

  const filledCells = grid.flat().filter(v => v === 1).length;

  return (
    <div className="space-y-2">
      {/* 5×5 grid */}
      <div className="grid grid-cols-5 gap-1">
        {grid.flat().map((v, i) => (
          <div
            key={i}
            className="aspect-square rounded-md transition-all duration-300"
            style={v === 1
              ? { background:'linear-gradient(135deg,#7c6fcd,#93c5fd)', boxShadow:'0 0 6px rgba(124,111,205,0.4)' }
              : { background:'rgba(200,194,224,0.2)' }
            }
          />
        ))}
      </div>
      {/* Stats row */}
      <div className="flex justify-between items-center pt-1">
        <span className="text-[8px] font-black uppercase text-[#7a748f] tracking-wider">Foreground density</span>
        <span className="text-[9px] font-mono font-bold text-[#7c6fcd]">{density}%</span>
      </div>
      <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background:'rgba(200,194,224,0.25)' }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width:`${density}%`, background:'linear-gradient(90deg,#7c6fcd,#93c5fd)' }}
        />
      </div>
      <div className="flex justify-between text-[8px] font-mono text-[#7a748f]">
        <span>{filledCells}/25 cells active</span>
        <span>{image ? (lastResult ? 'post-op' : 'source') : 'no image'}</span>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string, value: string }) {
  return (
    <div className="stat-card">
      <span className="text-[9px] font-black text-[#7a748f] uppercase block tracking-[0.1em]">{label}</span>
      <span className="text-xs font-bold truncate block text-[#2d2a3e] mt-1">{value}</span>
    </div>
  );
}

// --- Shared sub-components for AlgorithmInfoPanel ---

function InfoSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <h4 className="info-heading">{title}</h4>
      <div className="text-[10px] leading-relaxed text-[#4a4560]">{children}</div>
    </div>
  );
}

function InfoBullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2 text-[10px] text-[#4a4560]">
          <span className="shrink-0 mt-0.5" style={{ background:'linear-gradient(135deg,#7c6fcd,#93c5fd)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', backgroundClip:'text' }}>▸</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function InfoDivider() {
  return <hr className="info-divider" />;
}

// Mini grid illustration — renders a small pixel grid from a 2D array
function MiniGrid({ label, grid, accent = false }: { label: string; grid: number[][]; accent?: boolean; key?: React.Key }): React.ReactElement {
  const cols = grid[0]?.length ?? 0;
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[7px] font-black uppercase text-[#7a748f] tracking-wider">{label}</span>
      <div
        className="inline-grid gap-px p-1 rounded-xl"
        style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, background:'rgba(255,255,255,0.25)', border:'1px solid rgba(255,255,255,0.35)' }}
      >
        {grid.flat().map((v, i) => (
          <div
            key={i}
            className="w-3.5 h-3.5 rounded-sm transition-colors duration-300"
            style={
              v === 2 ? { background:'linear-gradient(135deg,#7c6fcd,#93c5fd)' }
              : v === 1 ? (accent ? { background:'linear-gradient(135deg,#7c6fcd,#93c5fd)' } : { background:'rgba(124,111,205,0.6)' })
              : { background:'rgba(200,194,224,0.2)' }
            }
          />
        ))}
      </div>
    </div>
  );
}

// Per-operation structured content
const ALGO_INFO: Record<VisionOperation, {
  intuition: string;
  math: string;
  steps: string[];
  example: string;
  illustration: { label: string; grid: number[][] }[];
  useCase: string;
  limitation: string;
}> = {
  [VisionOperation.EROSION]: {
    intuition: "Erosion shrinks foreground regions by probing each pixel with a structuring element. A pixel survives only if the entire kernel fits inside the foreground — everything else is erased.",
    math: "A ⊖ B = { z | B_z ⊆ A }  — the set of positions where kernel B fits entirely within image A.",
    steps: [
      "Place the kernel center over each foreground pixel.",
      "Check if all kernel positions overlap with foreground.",
      "If yes → keep pixel. If any miss → set to background.",
    ],
    example: "A binary image of a thick letter 'O'. After erosion with a 3×3 kernel, the letter becomes thinner and small noise dots disappear entirely.",
    illustration: [
      { label: "Input", grid: [[0,1,1,1,0],[1,1,1,1,1],[1,1,1,1,1],[1,1,1,1,1],[0,1,1,1,0]] },
      { label: "Eroded", grid: [[0,0,0,0,0],[0,1,1,1,0],[0,1,1,1,0],[0,1,1,1,0],[0,0,0,0,0]] },
    ],
    useCase: "Removing thin noise or separating touching objects before counting them.",
    limitation: "Shrinks all objects uniformly — small features may vanish completely.",
  },
  [VisionOperation.DILATION]: {
    intuition: "Dilation expands foreground regions. A pixel is set to foreground if any part of the kernel overlaps with the foreground — it grows the shape outward.",
    math: "A ⊕ B = { z | B_z ∩ A ≠ ∅ }  — positions where kernel B has at least one overlap with A.",
    steps: [
      "Place the kernel center over each pixel (foreground or background).",
      "Check if any kernel position overlaps with foreground.",
      "If yes → set pixel to foreground.",
    ],
    example: "A binary image with a broken line. Dilation bridges the small gaps, reconnecting the line into a continuous stroke.",
    illustration: [
      { label: "Input", grid: [[0,0,0,0,0],[0,1,0,0,0],[0,0,0,0,0],[0,0,0,1,0],[0,0,0,0,0]] },
      { label: "Dilated", grid: [[1,1,1,0,0],[1,1,1,0,0],[1,1,1,1,1],[0,0,1,1,1],[0,0,1,1,1]] },
    ],
    useCase: "Filling small holes in segmented regions or connecting broken contours.",
    limitation: "Merges nearby objects that should remain separate.",
  },
  [VisionOperation.OPENING]: {
    intuition: "Opening is erosion followed by dilation. It removes small bright spots (noise) while preserving the overall shape and size of larger objects.",
    math: "A ∘ B = (A ⊖ B) ⊕ B  — erode first, then dilate with the same kernel.",
    steps: [
      "Apply erosion to remove thin protrusions and noise.",
      "Apply dilation to restore the main object to its original size.",
      "Objects smaller than the kernel are permanently removed.",
    ],
    example: "A binary image of a circle with several small noise dots scattered around it. Opening removes the dots while the circle remains intact.",
    illustration: [
      { label: "Input", grid: [[1,0,0,1,0],[0,0,1,1,1],[0,1,1,1,0],[1,1,1,0,0],[0,0,1,0,1]] },
      { label: "Opened", grid: [[0,0,0,0,0],[0,0,1,1,0],[0,1,1,1,0],[0,1,1,0,0],[0,0,0,0,0]] },
    ],
    useCase: "Pre-processing binary images to remove salt noise before shape analysis.",
    limitation: "Removes features smaller than the kernel — fine detail is lost.",
  },
  [VisionOperation.CLOSING]: {
    intuition: "Closing is dilation followed by erosion. It fills small holes and gaps inside foreground objects while keeping the outer boundary roughly the same.",
    math: "A • B = (A ⊕ B) ⊖ B  — dilate first, then erode with the same kernel.",
    steps: [
      "Apply dilation to bridge small gaps and fill holes.",
      "Apply erosion to shrink the expanded boundary back.",
      "Holes smaller than the kernel are permanently filled.",
    ],
    example: "A binary image of a filled rectangle with a few small black holes punched through it. Closing fills the holes while the rectangle outline stays the same.",
    illustration: [
      { label: "Input", grid: [[1,1,1,1,1],[1,0,1,1,1],[1,1,1,0,1],[1,1,1,1,1],[1,1,0,1,1]] },
      { label: "Closed", grid: [[1,1,1,1,1],[1,1,1,1,1],[1,1,1,1,1],[1,1,1,1,1],[1,1,1,1,1]] },
    ],
    useCase: "Filling gaps in segmented cell boundaries in medical imaging.",
    limitation: "Can merge nearby objects if the kernel is too large.",
  },
  [VisionOperation.SKELETONIZATION]: {
    intuition: "Skeletonization reduces a shape to its topological skeleton — a one-pixel-wide medial axis that preserves connectivity and overall structure.",
    math: "Iterative application of Zhang-Suen thinning: remove boundary pixels that satisfy connectivity and neighbor-count conditions until no more can be removed.",
    steps: [
      "Identify boundary pixels (foreground pixels with at least one background neighbor).",
      "In two sub-iterations, mark pixels for removal if they pass connectivity tests.",
      "Remove marked pixels simultaneously.",
      "Repeat until no pixels change.",
    ],
    example: "A binary image of a filled rectangle. After skeletonization, only a cross-shaped one-pixel-wide line remains at the center.",
    illustration: [
      { label: "Input", grid: [[1,1,1,1,1],[1,1,1,1,1],[1,1,1,1,1],[1,1,1,1,1],[1,1,1,1,1]] },
      { label: "Skeleton", grid: [[0,0,0,0,0],[0,0,0,0,0],[1,1,1,1,1],[0,0,0,0,0],[0,0,0,0,0]] },
    ],
    useCase: "Fingerprint ridge analysis, character recognition, and vessel centerline extraction.",
    limitation: "Sensitive to noise — small bumps on the boundary create spurious branches.",
  },
  [VisionOperation.CONVEX_HULL]: {
    intuition: "The convex hull is the smallest convex polygon that encloses all foreground points — like stretching a rubber band around the shape.",
    math: "CH(S) = smallest convex set containing S. Computed via monotone chain: sort points by x, build upper and lower hulls using cross-product orientation tests.",
    steps: [
      "Collect all foreground pixel coordinates.",
      "Sort points lexicographically (by x, then y).",
      "Build upper hull: add points, remove any that create a clockwise turn.",
      "Build lower hull the same way in reverse.",
      "Concatenate to form the closed hull polygon.",
    ],
    example: "A binary image of a star shape. The convex hull draws a tight convex polygon around the star's outermost tips, ignoring the concave indentations.",
    illustration: [
      { label: "Points", grid: [[0,0,1,0,0],[0,1,0,1,0],[1,0,0,0,1],[0,1,0,1,0],[0,0,1,0,0]] },
      { label: "Hull", grid: [[0,0,1,0,0],[0,1,1,1,0],[1,1,0,1,1],[0,1,1,1,0],[0,0,1,0,0]] },
    ],
    useCase: "Object bounding in robotics grasping, collision detection, and shape defect analysis.",
    limitation: "Ignores all concavities — cannot represent non-convex shapes accurately.",
  },
  [VisionOperation.CORNER_DETECTION]: {
    intuition: "Corners are points where intensity changes significantly in multiple directions. They are stable, distinctive landmarks useful for matching and tracking.",
    math: "Harris response: R = det(M) − k·trace(M)², where M is the structure tensor of local gradients. Large R in both eigenvalue directions → corner.",
    steps: [
      "Compute image gradients (Ix, Iy) at each pixel.",
      "Build the structure tensor M from products of gradients.",
      "Compute the Harris response R for each pixel.",
      "Apply non-maximum suppression to keep only local peaks.",
      "Threshold R to select strong corners.",
    ],
    example: "A binary image of a square. The four inner corners each show high gradient change in both x and y directions, making them strong corner responses.",
    illustration: [
      { label: "Shape", grid: [[0,0,0,0,0],[0,1,1,1,0],[0,1,0,1,0],[0,1,1,1,0],[0,0,0,0,0]] },
      { label: "Corners", grid: [[0,0,0,0,0],[0,2,0,2,0],[0,0,0,0,0],[0,2,0,2,0],[0,0,0,0,0]] },
    ],
    useCase: "Feature matching in SLAM, panorama stitching, and object tracking.",
    limitation: "Sensitive to scale — corners at one resolution may not appear at another.",
  },
};

function AlgorithmInfoPanel({ operation }: { operation: VisionOperation }) {
  const info = ALGO_INFO[operation];
  return (
    <div className="space-y-4">
      <InfoSection title="Intuition">
        <p>{info.intuition}</p>
      </InfoSection>

      <InfoDivider />

      <InfoSection title="Mathematical Definition">
        <code className="code-block">
          {info.math}
        </code>
      </InfoSection>

      <InfoDivider />

      <InfoSection title="How It Works">
        <InfoBullets items={info.steps} />
      </InfoSection>

      <InfoDivider />

      <InfoSection title="Classical Example">
        <p>{info.example}</p>
      </InfoSection>

      {/* Grid illustration */}
      <div className="flex justify-around items-end gap-3 py-2">
        {info.illustration.map((ill, i) => (
          <MiniGrid key={i} label={ill.label} grid={ill.grid} accent={operation === VisionOperation.CORNER_DETECTION} />
        ))}
      </div>

      <InfoDivider />

      <InfoSection title="Use Case">
        <p>{info.useCase}</p>
      </InfoSection>

      <InfoDivider />

      <InfoSection title="Limitation">
        <p className="text-[#9a7a7a]">{info.limitation}</p>
      </InfoSection>
    </div>
  );
}

// --- Animation Engine
function VisualizerEngine({ panel, onComplete, onProgress }: { panel: PanelState, onComplete: (result: number[][]) => void, onProgress?: (pct: number) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const inputDataRef = useRef<number[][] | null>(null);
  const workingRef = useRef<number[][] | null>(null);
  const featuresRef = useRef<{
    hull?: any[];
    corners?: any[];
  }>({});
  const [zoom, setZoom] = useState(12); 
  const [kernelPos, setKernelPos] = useState({ x: 0, y: 0 });
  const [isFollowMode, setIsFollowMode] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [frameId, setFrameId] = useState(0); // For forcing re-renders if needed
  const [gridSize, setGridSize] = useState({ w: 100, h: 100 }); // canvas content dimensions

  const getSimParams = () => {
    const stepSize = Math.max(1, Math.floor(1 + (panel.params.speed / 100) * 80));
    const delay = Math.max(0, 100 - (panel.params.speed / 100) * 100);
    return { stepSize, delay };
  };

  // Initialize Data
  useEffect(() => {
    if (!panel.image) {
      setIsReady(false);
      return;
    }
    
    // Explicitly set not ready while loading new image
    setIsReady(false);
    
    const img = new Image();
    img.src = panel.image;
    img.onload = () => {
      const res = 100; 
      const cvs = document.createElement('canvas');
      const ctx = cvs.getContext('2d')!;
      cvs.width = res;
      cvs.height = res;

      // Draw image centered in the pixel grid
      const scale = Math.min(res / img.width, res / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.fillStyle = 'black'; // background
      ctx.fillRect(0, 0, res, res);
      ctx.drawImage(img, (res - w) / 2, (res - h) / 2, w, h);

      const imageData = ctx.getImageData(0, 0, res, res);
      const bin = getBinaryData(imageData.data, res, res, 128);
      
      inputDataRef.current = bin;
      workingRef.current = bin.map(row => [...row]);
      
      // Pre-calculate stable features
      featuresRef.current = {
        hull: getConvexHull(getPointsFromBinary(bin)),
        corners: detectCorners(bin)
      };

      setKernelPos({ x: 0, y: 0 });
      setGridSize({ w: res, h: res });
      setIsReady(true);
    };
  }, [panel.image]);

  // Simulation Loop
  useEffect(() => {
    if (!panel.isPlaying || !inputDataRef.current || !workingRef.current || panel.isComplete) return;

    let timeoutId: any;
    const { stepSize, delay } = getSimParams();

    const isKernelOp = [
      VisionOperation.EROSION, 
      VisionOperation.DILATION, 
      VisionOperation.OPENING, 
      VisionOperation.CLOSING
    ].includes(panel.operation);

    if (isKernelOp) {
      const applyOp = (x: number, y: number) => {
        const kSize = panel.params.kernelSize;
        const offset = Math.floor(kSize / 2);
        const img = inputDataRef.current!;
        const h = img.length;
        const w = img[0].length;
        
        // Handle Opening/Closing as two-pass but for visualization we do one pass
        let isErosion = (panel.operation === VisionOperation.EROSION || panel.operation === VisionOperation.OPENING);
        let match = isErosion;
        
        for (let ky = -offset; ky <= offset; ky++) {
          for (let kx = -offset; kx <= offset; kx++) {
            const ny = y + ky;
            const nx = x + kx;
            if (ny >= 0 && ny < h && nx >= 0 && nx < w) {
              const val = img[ny][nx];
              if (isErosion) { if (val === 0) match = false; }
              else { if (val === 1) match = true; }
            } else if (isErosion) { match = false; }
          }
        }
        return match ? 1 : 0;
      };

      const step = () => {
        let currentX = kernelPos.x;
        let currentY = kernelPos.y;
        for (let k = 0; k < stepSize; k++) {
          workingRef.current![currentY][currentX] = applyOp(currentX, currentY);
          currentX++;
          if (currentX >= inputDataRef.current![0].length) {
            currentX = 0;
            currentY++;
          }
          if (currentY >= inputDataRef.current!.length) {
            if (panel.operation === VisionOperation.OPENING || panel.operation === VisionOperation.CLOSING) {
              const final = applyMorphology(inputDataRef.current!, panel.operation, panel.params.kernelSize);
              workingRef.current = final;
            }
            onComplete(workingRef.current!);
            return;
          }
        }
        setKernelPos({ x: currentX, y: currentY });
        const total = inputDataRef.current!.length * inputDataRef.current![0].length;
        onProgress?.(((currentY * inputDataRef.current![0].length + currentX) / total) * 100);
        timeoutId = setTimeout(step, delay);
      };
      timeoutId = setTimeout(step, delay);
    } 
    else if (panel.operation === VisionOperation.SKELETONIZATION) {
      // Iterative thinning simulation
      const step = () => {
        const { grid, changed } = skeletonizeStep(workingRef.current!);
        workingRef.current = grid;
        setFrameId(f => f + 1);
        if (!changed) {
          onComplete(workingRef.current!);
          return;
        }
        timeoutId = setTimeout(step, Math.max(50, 400 - panel.params.speed * 4));
      };
      timeoutId = setTimeout(step, 50);
    }
    else {
      // Feature algorithms (SIFT, Hull, etc)
      const step = () => {
        let currentX = kernelPos.x;
        let currentY = kernelPos.y;
        
        const multiplier = 12; 
        for (let k = 0; k < stepSize * multiplier; k++) {
          currentX++;
          if (currentX >= inputDataRef.current![0].length) {
            currentX = 0;
            currentY++;
          }
          if (currentY >= inputDataRef.current!.length) {
            onComplete(workingRef.current!);
            return;
          }
        }
        setKernelPos({ x: currentX, y: currentY });
        const total = inputDataRef.current!.length * inputDataRef.current![0].length;
        onProgress?.(((currentY * inputDataRef.current![0].length + currentX) / total) * 100);
        timeoutId = setTimeout(step, delay);
      };
      timeoutId = setTimeout(step, delay);
    }

    return () => clearTimeout(timeoutId);
  }, [panel.isPlaying, panel.isComplete, panel.params.speed, kernelPos, panel.operation, panel.params.kernelSize]);

  // Master Render Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !inputDataRef.current || !workingRef.current || !isReady) return;
    const ctx = canvas.getContext('2d')!;

    const gridW = inputDataRef.current[0].length;
    const gridH = inputDataRef.current.length;

    // Canvas is exactly the size of the zoomed content
    const w = gridW * zoom;
    const h = gridH * zoom;
    canvas.width = w;
    canvas.height = h;
    if (w === 0 || h === 0) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, w, h);

    if (!panel.image) return;

    // Content always starts at (0,0) — scroll container handles centering/panning
    const scaledWidth = gridW * zoom;
    const scaledHeight = gridH * zoom;
    const offsetX = 0;
    const offsetY = 0;

    // Render to Offscreen Buffer for Clean Scaling
    const tempBuffer = document.createElement('canvas');
    tempBuffer.width = gridW;
    tempBuffer.height = gridH;
    const tCtx = tempBuffer.getContext('2d')!;
    const tData = tCtx.createImageData(gridW, gridH);

    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const idx = (y * gridW + x) * 4;
        const outVal = workingRef.current[y][x];
        const inVal = inputDataRef.current[y][x];

        if (outVal === 1) {
          tData.data[idx] = 255;     // White
          tData.data[idx+1] = 255;
          tData.data[idx+2] = 255;
          tData.data[idx+3] = 255;
        } else if (inVal === 1) {
          tData.data[idx] = 100;     // Dark Ghost Frame
          tData.data[idx+1] = 100;
          tData.data[idx+2] = 100;
          tData.data[idx+3] = panel.isComplete ? 30 : 60; 
        } else {
          tData.data[idx+3] = 0;
        }
      }
    }
    tCtx.putImageData(tData, 0, 0);

    // Draw Scanned Image
    ctx.drawImage(tempBuffer, offsetX, offsetY, scaledWidth, scaledHeight);

    // Overlay Grid lines
    if (zoom > 12) {
      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= gridW; x++) {
        ctx.moveTo(offsetX + x * zoom, offsetY);
        ctx.lineTo(offsetX + x * zoom, offsetY + gridH * zoom);
      }
      for (let y = 0; y <= gridH; y++) {
        ctx.moveTo(offsetX, offsetY + y * zoom);
        ctx.lineTo(offsetX + gridW * zoom, offsetY + y * zoom);
      }
      ctx.stroke();
    }

    // Highlight Scanning Kernel
    const isKernelOp = [
      VisionOperation.EROSION, 
      VisionOperation.DILATION, 
      VisionOperation.OPENING, 
      VisionOperation.CLOSING
    ].includes(panel.operation);

    if (isKernelOp && !panel.isComplete) {
      const kSize = panel.params.kernelSize;
      const kOffset = Math.floor(kSize / 2);
      
      // Scanner Fill
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(
        offsetX + (kernelPos.x - kOffset) * zoom, 
        offsetY + (kernelPos.y - kOffset) * zoom, 
        kSize * zoom, 
        kSize * zoom
      );
      
      // Scanner Border
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(
        offsetX + (kernelPos.x - kOffset) * zoom, 
        offsetY + (kernelPos.y - kOffset) * zoom, 
        kSize * zoom, 
        kSize * zoom
      );
      
      // Precision Crosshair
      ctx.strokeStyle = 'white';
      ctx.beginPath();
      ctx.moveTo(offsetX + kernelPos.x * zoom, offsetY + kernelPos.y * zoom - 10);
      ctx.lineTo(offsetX + kernelPos.x * zoom, offsetY + kernelPos.y * zoom + zoom + 10);
      ctx.moveTo(offsetX + kernelPos.x * zoom - 10, offsetY + kernelPos.y * zoom);
      ctx.lineTo(offsetX + kernelPos.x * zoom + zoom + 10, offsetY + kernelPos.y * zoom);
      ctx.stroke();
    }

    // Global Operation Visualizations
    if (panel.isComplete || !isKernelOp) {
      // Ensure we draw the detected features even during simulation for feature algorithms
      if (panel.operation === VisionOperation.CONVEX_HULL) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        const hull = featuresRef.current.hull || [];
        if (hull.length > 2) {
          ctx.beginPath();
          ctx.moveTo(offsetX + hull[0].x * zoom + zoom/2, offsetY + hull[0].y * zoom + zoom/2);
          for(let i=1; i<hull.length; i++) {
            ctx.lineTo(offsetX + hull[i].x * zoom + zoom/2, offsetY + hull[i].y * zoom + zoom/2);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
          ctx.fill();
        }
      } else if (panel.operation === VisionOperation.CORNER_DETECTION) {
        const corners = featuresRef.current.corners || [];
        ctx.fillStyle = '#ef4444';
        for (const c of corners) {
          ctx.beginPath();
          ctx.arc(offsetX + c.x * zoom + zoom/2, offsetY + c.y * zoom + zoom/2, zoom/2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

  }, [kernelPos, zoom, panel.isComplete, panel.params.kernelSize, isFollowMode, isReady, panel.isPlaying, panel.image, panel.operation]);

  // Follow mode — scroll the container to keep the kernel centered in the viewport
  useEffect(() => {
    if (!isFollowMode || !scrollContainerRef.current) return;
    const container = scrollContainerRef.current;
    const targetScrollLeft = kernelPos.x * zoom - container.clientWidth / 2;
    const targetScrollTop  = kernelPos.y * zoom - container.clientHeight / 2;
    container.scrollLeft = Math.max(0, targetScrollLeft);
    container.scrollTop  = Math.max(0, targetScrollTop);
  }, [kernelPos, zoom, isFollowMode]);

  return (
    <div ref={scrollContainerRef} className="absolute inset-0 overflow-auto">
      {/* Centering wrapper — centers canvas when smaller than viewport, allows scroll when larger */}
      <div className="flex items-center justify-center min-w-full min-h-full">
        <canvas
          ref={canvasRef}
          className="image-render-pixel shrink-0"
          style={{ width: `${gridSize.w * zoom}px`, height: `${gridSize.h * zoom}px` }}
        />
      </div>

      {/* HUD overlays — fixed over the viewport, not scrolling with canvas */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Address HUD — only shown while processing */}
        <AnimatePresence>
          {panel.isPlaying && !panel.isComplete && (
            <motion.div
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.2 }}
              className="absolute top-4 left-4 flex flex-col gap-2"
            >
              <div className="hud-panel">
                <div className="flex gap-4">
                  <div>
                    <span className="hud-label">Address</span>
                    <span className="hud-value italic">0x{((kernelPos.y * 100) + kernelPos.x).toString(16).toUpperCase()}</span>
                  </div>
                  <div>
                    <span className="hud-label">S-Vector</span>
                    <span className="hud-value italic">[{kernelPos.x}, {kernelPos.y}]</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Follow + Zoom controls — top-right and bottom-right, need pointer events */}
        <div className="absolute top-4 right-4 pointer-events-auto">
          <button
            onClick={() => setIsFollowMode(!isFollowMode)}
            className={`hud-panel py-2 px-3 text-[9px] font-black uppercase tracking-widest flex items-center gap-2 transition-all 
              ${isFollowMode ? 'bg-[#7c6fcd] !text-white border-[#7c6fcd]' : 'hover:bg-[#e8e4f4]'}
            `}
          >
            <RefreshCw size={10} className={isFollowMode ? 'animate-spin' : ''} />
            {isFollowMode ? 'Follow Locked' : 'Follow Signal'}
          </button>
        </div>

        <div className="absolute bottom-4 right-4 pointer-events-auto w-48">
          <div className="hud-panel w-full bg-[#f0eef8]/95 p-3">
            <div className="flex justify-between items-center mb-2">
              <span className="hud-label mb-0">Engine Mag</span>
              <span className="hud-value tracking-tighter">{zoom.toFixed(1)}x</span>
            </div>
            <input
              type="range" min="1" max="48" step="0.5"
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="w-full h-1 bg-[#c8c2e0] rounded-full accent-[#7c6fcd] cursor-pointer mb-2"
            />
            <div className="flex gap-1">
              <button onClick={() => setZoom(Math.max(1, zoom - 2))} className="flex-1 bg-[#e8e4f4] hover:bg-[#ddd8f0] text-[#2d2a3e] text-[9px] py-1 font-bold rounded">OUT</button>
              <button onClick={() => setZoom(Math.min(48, zoom + 2))} className="flex-1 bg-[#e8e4f4] hover:bg-[#ddd8f0] text-[#2d2a3e] text-[9px] py-1 font-bold rounded">IN</button>
              <button onClick={() => setZoom(12)} className="bg-[#e8e4f4] hover:bg-[#ddd8f0] text-[#2d2a3e] px-2 text-[9px] font-bold rounded">1:1</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

