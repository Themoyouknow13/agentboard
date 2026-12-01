import { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  clearGistConfig,
  deleteCloudBoard,
  loadGistConfig,
  pullCloudBoards,
  saveCloudBoard,
  saveGistConfig,
  validateGistToken,
  type CloudBoardEntry,
  type GistConfig,
} from '../../engine/gistSync';
import { buildShareUrl, decodeBoardFromHash } from '../../engine/shareUrl';
import { useBoardStore } from '../../store/useBoardStore';

interface SyncModalProps {
  open: boolean;
  onClose: () => void;
}

export function SyncModal({ open, onClose }: SyncModalProps) {
  const shapes = useBoardStore((s) => s.shapes);
  const textNodes = useBoardStore((s) => s.textNodes);
  const edges = useBoardStore((s) => s.edges);
  const loadBoard = useBoardStore((s) => s.loadBoard);
  const zoomToFit = useBoardStore((s) => s.zoomToFit);

  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [pasteLink, setPasteLink] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  const [config, setConfig] = useState<GistConfig | null>(() => loadGistConfig());
  const [tokenInput, setTokenInput] = useState('');
  const [boardName, setBoardName] = useState('Untitled Agent Flow');
  const [boards, setBoards] = useState<Record<string, CloudBoardEntry>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setPasteLink('');
    setPasteError(null);
    setError(null);
    setStatusMsg(null);
    let cancelled = false;
    buildShareUrl({ shapes, textNodes, edges }, window.location.href)
      .then(({ url }) => {
        if (!cancelled) setShareUrl(url);
      })
      .catch(() => {
        if (!cancelled) setShareUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, shapes, textNodes, edges]);

  useEffect(() => {
    if (!open || !config?.token) return;
    let cancelled = false;
    setBusy(true);
    setError(null);
    pullCloudBoards(config.token, config.gistId)
      .then((res) => {
        if (cancelled) return;
        setBoards(res.boards);
        if (res.gistId && res.gistId !== config.gistId) {
          const updated: GistConfig = { ...config, gistId: res.gistId };
          setConfig(updated);
          saveGistConfig(updated);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load cloud boards.');
        }
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, config?.token]);

  if (!open) return null;

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleLoadPastedLink = async () => {
    const raw = pasteLink.trim();
    const idx = raw.indexOf('#board=');
    const hash = idx >= 0 ? raw.slice(idx) : raw.startsWith('gz.') || raw.startsWith('raw.') ? `#board=${raw}` : '';
    if (!hash) {
      setPasteError('Paste a full AgentBoard share link containing #board=...');
      return;
    }
    try {
      setPasteError(null);
      const data = await decodeBoardFromHash(hash);
      if (!data) {
        setPasteError('Invalid share link format.');
        return;
      }
      loadBoard(data);
      zoomToFit(window.innerWidth, window.innerHeight);
      onClose();
    } catch (err) {
      setPasteError(err instanceof Error ? err.message : 'Failed to decode share link.');
    }
  };

  const handleConnect = async () => {
    const trimmed = tokenInput.trim();
    if (!trimmed) {
      setError('Paste a GitHub Personal Access Token with gist scope.');
      return;
    }
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const { login } = await validateGistToken(trimmed);
      const pulled = await pullCloudBoards(trimmed, null);
      const nextConfig: GistConfig = {
        token: trimmed,
        gistId: pulled.gistId,
        login,
      };
      saveGistConfig(nextConfig);
      setConfig(nextConfig);
      setBoards(pulled.boards);
      setTokenInput('');
      setStatusMsg(`Connected as @${login}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    if (!config) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const pulled = await pullCloudBoards(config.token, config.gistId);
      setBoards(pulled.boards);
      if (pulled.gistId && pulled.gistId !== config.gistId) {
        const next = { ...config, gistId: pulled.gistId };
        setConfig(next);
        saveGistConfig(next);
      }
      setStatusMsg('Synced latest cloud boards.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refresh failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveToCloud = async () => {
    if (!config) return;
    const cleanName = boardName.trim() || 'Untitled Agent Flow';
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const existingMatch = Object.values(boards).find(
        (b) => b.name.toLowerCase() === cleanName.toLowerCase()
      );
      const entry: CloudBoardEntry = {
        id:
          existingMatch?.id ??
          `brd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        updatedAt: new Date().toISOString(),
        data: { shapes, textNodes, edges },
      };
      const saved = await saveCloudBoard(config.token, config.gistId, entry);
      setBoards(saved.boards);
      if (saved.gistId !== config.gistId) {
        const next = { ...config, gistId: saved.gistId };
        setConfig(next);
        saveGistConfig(next);
      }
      setStatusMsg(`Saved "${cleanName}" to private Gist.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadCloudBoard = (entry: CloudBoardEntry) => {
    loadBoard(entry.data);
    zoomToFit(window.innerWidth, window.innerHeight);
    onClose();
  };

  const handleDeleteCloudBoard = async (boardId: string) => {
    if (!config?.gistId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await deleteCloudBoard(config.token, config.gistId, boardId);
      setBoards(res.boards);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = () => {
    clearGistConfig();
    setConfig(null);
    setBoards({});
    setStatusMsg(null);
    setError(null);
  };

  const sortedBoards = Object.values(boards).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="sync-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
      }}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#141720] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-zinc-100">
            Share &amp; Cross-Device Sync
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Section 1: Instant Share Link */}
          <section className="rounded-xl border border-white/10 bg-[#0d0f14] p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Link2 size={15} className="text-indigo-400" />
                <h3 className="text-xs font-semibold text-zinc-100">
                  Instant Share Link
                </h3>
              </div>
              <span className="font-mono text-[10px] text-zinc-500">
                {shareUrl ? `${shareUrl.length} chars` : 'Generating...'}
              </span>
            </div>
            <p className="mb-3 text-[11px] text-zinc-400">
              Compresses the entire board into the URL hash—open on your laptop or another browser with zero sign-in.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                data-testid="share-url-input"
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 rounded-lg border border-white/10 bg-[#141720] px-2.5 py-1.5 font-mono text-[11px] text-zinc-300 outline-none"
              />
              <button
                type="button"
                data-testid="copy-share-link-btn"
                onClick={handleCopyShareUrl}
                disabled={!shareUrl}
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-500/25 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/35 disabled:opacity-40"
              >
                {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                <span>{copied ? 'Copied!' : 'Copy Link'}</span>
              </button>
            </div>

            <div className="mt-3 border-t border-white/8 pt-3">
              <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
                Open a Share Link
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  data-testid="paste-share-link-input"
                  value={pasteLink}
                  onChange={(e) => setPasteLink(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleLoadPastedLink();
                    }
                  }}
                  placeholder="Paste https://.../#board=gz... link from another device"
                  className="flex-1 rounded-lg border border-white/10 bg-[#141720] px-2.5 py-1.5 font-mono text-[11px] text-zinc-200 outline-none focus:border-indigo-400/70 placeholder:text-zinc-500"
                />
                <button
                  type="button"
                  data-testid="load-share-link-btn"
                  onClick={() => void handleLoadPastedLink()}
                  className="shrink-0 rounded-lg border border-white/10 bg-white/8 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/15"
                >
                  Load
                </button>
              </div>
              {pasteError && (
                <div className="mt-1.5 text-[11px] text-rose-300">{pasteError}</div>
              )}
            </div>
          </section>

          {/* Section 2: GitHub Gist Cloud Sync */}
          <section className="rounded-xl border border-white/10 bg-[#0d0f14] p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud size={15} className="text-emerald-400" />
                <h3 className="text-xs font-semibold text-zinc-100">
                  Private GitHub Gist Sync
                </h3>
              </div>
              {config && (
                <div className="flex items-center gap-2">
                  {config.login && (
                    <span className="text-[11px] text-zinc-400">@{config.login}</span>
                  )}
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={busy}
                    title="Refresh cloud boards"
                    className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-zinc-200 disabled:opacity-40"
                  >
                    <RefreshCw size={12} className={busy ? 'animate-spin' : ''} />
                  </button>
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    title="Disconnect GitHub token"
                    className="rounded p-1 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <LogOut size={12} />
                  </button>
                </div>
              )}
            </div>

            {!config ? (
              <div className="space-y-2.5">
                <p className="text-[11px] text-zinc-400">
                  Optional: connect a GitHub Personal Access Token with the <code className="rounded bg-white/5 px-1 text-zinc-300">gist</code> scope to save &amp; sync multiple named boards in a private Gist across devices. Stored only in this browser&apos;s localStorage.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="ghp_... or github_pat_..."
                    className="flex-1 rounded-lg border border-white/10 bg-[#141720] px-2.5 py-1.5 font-mono text-xs text-zinc-200 outline-none focus:border-indigo-400/70"
                  />
                  <button
                    type="button"
                    onClick={handleConnect}
                    disabled={busy}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-200 ring-1 ring-emerald-400/35 hover:bg-emerald-500/30 disabled:opacity-40"
                  >
                    {busy ? <Loader2 size={13} className="animate-spin" /> : <Cloud size={13} />}
                    <span>Connect</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={boardName}
                    onChange={(e) => setBoardName(e.target.value)}
                    placeholder="Board name..."
                    className="flex-1 rounded-lg border border-white/10 bg-[#141720] px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-indigo-400/70"
                  />
                  <button
                    type="button"
                    onClick={handleSaveToCloud}
                    disabled={busy}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-200 ring-1 ring-emerald-400/35 hover:bg-emerald-500/30 disabled:opacity-40"
                  >
                    {busy ? <Loader2 size={13} className="animate-spin" /> : <UploadCloud size={13} />}
                    <span>Save to Cloud</span>
                  </button>
                </div>

                {sortedBoards.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-white/10 px-3 py-4 text-center text-[11px] text-zinc-500">
                    {busy ? 'Loading cloud boards...' : 'No cloud boards saved yet.'}
                  </div>
                ) : (
                  <div className="max-h-44 space-y-1.5 overflow-y-auto">
                    {sortedBoards.map((entry) => {
                      const shapeCount = Object.keys(entry.data.shapes).length;
                      const edgeCount = Object.keys(entry.data.edges).length;
                      return (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-[#141720] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-zinc-200">
                              {entry.name}
                            </div>
                            <div className="text-[10px] text-zinc-500">
                              {shapeCount} nodes · {edgeCount} edges ·{' '}
                              {new Date(entry.updatedAt).toLocaleString()}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleLoadCloudBoard(entry)}
                              className="rounded-md bg-indigo-500/20 px-2.5 py-1 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/30"
                            >
                              Load
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCloudBoard(entry.id)}
                              disabled={busy}
                              className="rounded-md p-1 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="mt-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-300">
                {error}
              </div>
            )}
            {statusMsg && !error && (
              <div className="mt-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] text-emerald-300">
                {statusMsg}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
