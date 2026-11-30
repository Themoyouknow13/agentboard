import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileUp, Image as ImageIcon, X } from 'lucide-react';
import {
  exportBoardToJson,
  exportBoardToMermaid,
  exportBoardToSvg,
  parseBoardFromJson,
} from '../../engine/serializers';
import { useBoardStore } from '../../store/useBoardStore';

type ExportTab = 'mermaid' | 'json' | 'image';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportModal({ open, onClose }: ExportModalProps) {
  const [tab, setTab] = useState<ExportTab>('mermaid');
  const [mermaidDir, setMermaidDir] = useState<'TD' | 'LR'>('TD');
  const [includeGrid, setIncludeGrid] = useState(true);
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState(false);

  const shapes = useBoardStore((s) => s.shapes);
  const textNodes = useBoardStore((s) => s.textNodes);
  const edges = useBoardStore((s) => s.edges);
  const viewport = useBoardStore((s) => s.viewport);
  const loadBoard = useBoardStore((s) => s.loadBoard);
  const zoomToFit = useBoardStore((s) => s.zoomToFit);

  const mermaidCode = useMemo(
    () => (open ? exportBoardToMermaid({ shapes, textNodes, edges }, mermaidDir) : ''),
    [open, shapes, textNodes, edges, mermaidDir]
  );

  const jsonCode = useMemo(
    () => (open ? exportBoardToJson({ shapes, textNodes, edges, viewport }) : ''),
    [open, shapes, textNodes, edges, viewport]
  );

  const svgCode = useMemo(
    () => (open ? exportBoardToSvg({ shapes, textNodes, edges }, { includeGrid }) : ''),
    [open, shapes, textNodes, edges, includeGrid]
  );

  if (!open) return null;

  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgCode)}`;

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownloadPng = () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgCode, 'image/svg+xml');
    const svgEl = doc.documentElement;
    const width = Number(svgEl.getAttribute('width')) || 800;
    const height = Number(svgEl.getAttribute('height')) || 600;

    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (blob) downloadBlob(blob, 'agentboard-flow.png');
      }, 'image/png');
    };
    img.src = svgDataUrl;
  };

  const handleImportJson = (raw: string) => {
    try {
      const parsed = parseBoardFromJson(raw);
      loadBoard(
        { shapes: parsed.shapes, textNodes: parsed.textNodes, edges: parsed.edges },
        parsed.viewport
      );
      if (!parsed.viewport) {
        zoomToFit(window.innerWidth, window.innerHeight);
      }
      setImportError(null);
      setImportMode(false);
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to parse JSON.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="export-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
      }}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#141720] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-zinc-100">
              Export &amp; Import Board
            </h2>
            <div className="ml-3 flex rounded-lg border border-white/10 bg-[#0d0f14] p-0.5 text-xs">
              {(
                [
                  ['mermaid', 'Mermaid.js'],
                  ['json', 'JSON'],
                  ['image', 'SVG / PNG'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  data-export-tab={id}
                  onClick={() => {
                    setTab(id);
                    setCopied(false);
                    setImportError(null);
                  }}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    tab === id
                      ? 'bg-indigo-500/25 text-indigo-200'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'mermaid' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <span>Direction:</span>
                  {(['TD', 'LR'] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setMermaidDir(dir)}
                      className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                        mermaidDir === dir
                          ? 'border-indigo-400/60 bg-indigo-500/20 text-indigo-200'
                          : 'border-white/10 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {dir}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(mermaidCode)}
                    className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10"
                  >
                    {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        new Blob([mermaidCode], { type: 'text/plain;charset=utf-8' }),
                        'agentboard-flow.mmd'
                      )
                    }
                    className="flex items-center gap-1.5 rounded-lg bg-indigo-500/25 px-2.5 py-1 text-xs font-medium text-indigo-200 hover:bg-indigo-500/35"
                  >
                    <Download size={13} />
                    <span>Download .mmd</span>
                  </button>
                </div>
              </div>

              <pre
                data-testid="mermaid-preview"
                className="max-h-80 overflow-auto rounded-xl border border-white/10 bg-[#0d0f14] p-4 font-mono text-xs leading-relaxed text-zinc-200 select-text"
              >
                {mermaidCode}
              </pre>
            </div>
          )}

          {tab === 'json' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setImportMode(false)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      !importMode
                        ? 'bg-white/10 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode(true)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      importMode
                        ? 'bg-white/10 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Import JSON
                  </button>
                </div>

                {!importMode && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(jsonCode)}
                      className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10"
                    >
                      {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadBlob(
                          new Blob([jsonCode], { type: 'application/json;charset=utf-8' }),
                          'agentboard-flow.json'
                        )
                      }
                      className="flex items-center gap-1.5 rounded-lg bg-indigo-500/25 px-2.5 py-1 text-xs font-medium text-indigo-200 hover:bg-indigo-500/35"
                    >
                      <Download size={13} />
                      <span>Download .json</span>
                    </button>
                  </div>
                )}
              </div>

              {!importMode ? (
                <pre
                  data-testid="json-preview"
                  className="max-h-80 overflow-auto rounded-xl border border-white/10 bg-[#0d0f14] p-4 font-mono text-xs leading-relaxed text-zinc-300 select-text"
                >
                  {jsonCode}
                </pre>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-zinc-400">
                      Paste an AgentBoard JSON export or upload a `.json` file:
                    </span>
                    <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10">
                      <FileUp size={13} />
                      <span>Choose File</span>
                      <input
                        type="file"
                        accept=".json,application/json"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          file.text().then((txt) => {
                            setImportText(txt);
                            handleImportJson(txt);
                          });
                        }}
                      />
                    </label>
                  </div>
                  <textarea
                    rows={10}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder='{"version": 1, "board": ...}'
                    className="w-full rounded-xl border border-white/10 bg-[#0d0f14] p-3 font-mono text-xs text-zinc-200 outline-none focus:border-indigo-400/70"
                  />
                  {importError && (
                    <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                      {importError}
                    </div>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleImportJson(importText)}
                      className="rounded-lg bg-indigo-500/25 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/35"
                    >
                      Load Board from JSON
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'image' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={includeGrid}
                    onChange={(e) => setIncludeGrid(e.target.checked)}
                    className="rounded border-white/20 bg-[#0d0f14] accent-indigo-500"
                  />
                  <span>Include dot-grid background</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        new Blob([svgCode], { type: 'image/svg+xml;charset=utf-8' }),
                        'agentboard-flow.svg'
                      )
                    }
                    className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10"
                  >
                    <Download size={13} />
                    <span>Download SVG</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="flex items-center gap-1.5 rounded-lg bg-indigo-500/25 px-2.5 py-1 text-xs font-medium text-indigo-200 hover:bg-indigo-500/35"
                  >
                    <ImageIcon size={13} />
                    <span>Download PNG (2x)</span>
                  </button>
                </div>
              </div>

              <div className="flex max-h-80 items-center justify-center overflow-auto rounded-xl border border-white/10 bg-[#0d0f14] p-3">
                <img
                  src={svgDataUrl}
                  alt="AgentBoard SVG preview"
                  className="max-h-72 max-w-full rounded-lg object-contain"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
