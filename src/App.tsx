/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { ComposeStage } from './components/ComposeStage';
import { ExportInspector } from './components/ExportInspector';
import { ExportToast } from './components/ExportToast';
import { MobileTabBar, type MobileTabId } from './components/MobileTabBar';
import { PageGridStage } from './components/PageGridStage';
import { PageRail } from './components/PageRail';
import { QaPreviewStage } from './components/QaPreviewStage';
import { TextSnippetModal } from './components/TextSnippetModal';
import { TopBar } from './components/TopBar';
import type {
  DocumentPage,
  ExportResult,
  ExportSettings,
  ImageAdjustments,
  TextPageItem,
  WorkspaceView,
} from './types/pdf';
import { ingestUploadedFiles } from './utils/fileIngestion';
import { generatePdfDocument } from './utils/pdfGenerator';
import {
  DEFAULT_EXPORT_SETTINGS,
  applyAdjustmentsToAllImages,
  duplicatePageItem,
  movePageByDelta,
  removePageItem,
  reorderPages,
  reversePages,
  rotateAllImagePages,
  sortPagesByName,
} from './utils/pdfLayout';
import {
  resolveSmartBackAction,
  shouldKeepBackSentinel,
  type SmartBackState,
} from './utils/smartBack';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface NavSnapshot {
  view: WorkspaceView;
  mobileTab: MobileTabId;
}

const STUDIO_BACKDROP_SRC = '/src/assets/images/bg_monochrome_texture_1795616780983.jpg';
const MAX_HISTORY = 30;

export default function App() {
  const [pages, setPages] = useState<DocumentPage[]>([]);
  const [past, setPast] = useState<DocumentPage[][]>([]);
  const [future, setFuture] = useState<DocumentPage[][]>([]);
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeView, setActiveView] = useState<WorkspaceView>('compose');
  const [mobileTab, setMobileTab] = useState<MobileTabId>('compose');
  const [navHistory, setNavHistory] = useState<NavSnapshot[]>([]);
  const [settings, setSettings] = useState<ExportSettings>(DEFAULT_EXPORT_SETTINGS);
  const [showGuides, setShowGuides] = useState<boolean>(false);
  const [isTextModalOpen, setIsTextModalOpen] = useState<boolean>(false);
  const [isCropModalOpen, setIsCropModalOpen] = useState<boolean>(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isWindowDragActive, setIsWindowDragActive] = useState<boolean>(false);

  const [splashPhase, setSplashPhase] = useState<'visible' | 'leaving' | 'done'>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'done'
      : 'visible'
  );
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [exitArmed, setExitArmed] = useState<boolean>(false);

  const globalFileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef<number>(0);
  const sentinelActiveRef = useRef<boolean>(false);
  const exitTimerRef = useRef<number | null>(null);
  const navHistoryRef = useRef<NavSnapshot[]>([]);
  navHistoryRef.current = navHistory;

  // Smooth initial launch curtain timing
  useEffect(() => {
    if (splashPhase !== 'visible') return;
    const leaveTimer = window.setTimeout(() => setSplashPhase('leaving'), 620);
    const doneTimer = window.setTimeout(() => setSplashPhase('done'), 1020);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, [splashPhase]);

  // Chrome installability prompt & online/offline listeners
  useEffect(() => {
    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
    };
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleInstallApp = useCallback(async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
    }
  }, [installPrompt]);

  const commitPages = useCallback((updater: (prev: DocumentPage[]) => DocumentPage[]) => {
    setPages((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
      setFuture([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setPages((curr) => {
        setFuture((f) => [curr, ...f].slice(0, MAX_HISTORY));
        return previous;
      });
      return p.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPages((curr) => {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), curr]);
        return next;
      });
      return f.slice(1);
    });
  }, []);

  // Clean up object URL when exportResult changes
  useEffect(() => {
    return () => {
      if (exportResult?.blobUrl) {
        URL.revokeObjectURL(exportResult.blobUrl);
      }
    };
  }, [exportResult]);

  // Keep selectedPageId and selectedIds valid whenever pages change
  useEffect(() => {
    const validIds = new Set(pages.map((p) => p.id));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (validIds.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    if (pages.length === 0) {
      if (selectedPageId !== null) setSelectedPageId(null);
      return;
    }
    if (!selectedPageId || !pages.some((p) => p.id === selectedPageId)) {
      setSelectedPageId(pages[0].id);
    }
  }, [pages, selectedPageId]);

  const selectedPageIndex = useMemo(
    () => pages.findIndex((p) => p.id === selectedPageId),
    [pages, selectedPageId]
  );
  const selectedPage = selectedPageIndex >= 0 ? pages[selectedPageIndex] : null;

  // Close image-only overlays when switching away from an image page
  useEffect(() => {
    if (selectedPage?.kind !== 'image') {
      setIsCropModalOpen(false);
      setIsFiltersOpen(false);
    }
  }, [selectedPage?.id, selectedPage?.kind]);

  const pushNavHistory = useCallback((nextView: WorkspaceView, nextTab: MobileTabId) => {
    setActiveView((currView) => {
      setMobileTab((currTab) => {
        if (currView !== nextView || currTab !== nextTab) {
          setNavHistory((prev) => [...prev.slice(-19), { view: currView, mobileTab: currTab }]);
        }
        return nextTab;
      });
      return nextView;
    });
  }, []);

  const handleSelectDesktopView = useCallback(
    (view: WorkspaceView) => {
      pushNavHistory(view, view);
    },
    [pushNavHistory]
  );

  const handleSelectMobileTab = useCallback(
    (tab: MobileTabId) => {
      const nextView: WorkspaceView =
        tab === 'compose' || tab === 'grid' || tab === 'qa' ? tab : activeView;
      pushNavHistory(nextView, tab);
    },
    [activeView, pushNavHistory]
  );

  // Smart Back button state & history sentinel management
  const backState: SmartBackState = {
    isCropModalOpen,
    isTextModalOpen,
    isFiltersOpen,
    selectedCount: selectedIds.size,
    hasViewHistory: navHistory.length > 0,
    isAtRootView: activeView === 'compose' && mobileTab === 'compose',
    pageCount: pages.length,
    exitArmed,
  };
  const backStateRef = useRef<SmartBackState>(backState);
  backStateRef.current = backState;

  useEffect(() => {
    if (shouldKeepBackSentinel(backState) && !sentinelActiveRef.current) {
      window.history.pushState({ monolithSentinel: true }, '');
      sentinelActiveRef.current = true;
    }
  }, [
    backState.isCropModalOpen,
    backState.isTextModalOpen,
    backState.isFiltersOpen,
    backState.selectedCount,
    backState.hasViewHistory,
    backState.isAtRootView,
    backState.pageCount,
    backState.exitArmed,
  ]);

  useEffect(() => {
    const onPopState = () => {
      sentinelActiveRef.current = false;
      const action = resolveSmartBackAction(backStateRef.current);

      switch (action) {
        case 'close-crop':
          setIsCropModalOpen(false);
          break;
        case 'close-text':
          setIsTextModalOpen(false);
          break;
        case 'close-filters':
          setIsFiltersOpen(false);
          break;
        case 'clear-selection':
          setSelectedIds(new Set());
          break;
        case 'pop-view': {
          const prevList = navHistoryRef.current;
          const last = prevList[prevList.length - 1];
          setNavHistory((prev) => prev.slice(0, -1));
          if (last) {
            setActiveView(last.view);
            setMobileTab(last.mobileTab);
          }
          break;
        }
        case 'go-root':
          setActiveView('compose');
          setMobileTab('compose');
          break;
        case 'arm-exit':
          setExitArmed(true);
          if (exitTimerRef.current !== null) {
            window.clearTimeout(exitTimerRef.current);
          }
          exitTimerRef.current = window.setTimeout(() => {
            setExitArmed(false);
            exitTimerRef.current = null;
          }, 2200);
          break;
        case 'allow-exit':
          break;
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  const handleStepPage = useCallback(
    (delta: number) => {
      if (pages.length === 0 || selectedPageIndex < 0) return;
      const nextIndex = Math.max(0, Math.min(pages.length - 1, selectedPageIndex + delta));
      setSelectedPageId(pages[nextIndex].id);
    },
    [pages, selectedPageIndex]
  );

  const handleUploadFiles = useCallback(
    async (fileList: FileList | File[]) => {
      setErrorMessage(null);
      const { pages: ingested, errors } = await ingestUploadedFiles(fileList);
      if (ingested.length > 0) {
        commitPages((prev) => [...prev, ...ingested]);
        setSelectedPageId(ingested[0].id);
        setActiveView('compose');
        setMobileTab('compose');
      }
      if (errors.length > 0) {
        setErrorMessage(errors[0]);
      }
    },
    [commitPages]
  );

  // Global clipboard paste support for images (Cmd/Ctrl+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items || items.length === 0) return;
      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        handleUploadFiles(imageFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleUploadFiles]);

  // Global keyboard shortcuts (Escape closes modals; Ctrl/Cmd+Z undo/redo; Left/Right steps pages)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isCropModalOpen) {
          setIsCropModalOpen(false);
          return;
        }
        if (isTextModalOpen) {
          setIsTextModalOpen(false);
          return;
        }
      }
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditing || isTextModalOpen || isCropModalOpen) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (activeView === 'compose' && pages.length > 1) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleStepPage(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleStepPage(1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeView,
    handleRedo,
    handleStepPage,
    handleUndo,
    isCropModalOpen,
    isTextModalOpen,
    pages.length,
  ]);

  // Global window-level drag-and-drop overlay for external files
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsWindowDragActive(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setIsWindowDragActive(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      dragDepthRef.current = 0;
      setIsWindowDragActive(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        e.preventDefault();
        handleUploadFiles(e.dataTransfer.files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleUploadFiles]);

  const handleAddSnippet = useCallback(
    (snippet: TextPageItem) => {
      commitPages((prev) => [...prev, snippet]);
      setSelectedPageId(snippet.id);
      setActiveView('compose');
      setMobileTab('compose');
    },
    [commitPages]
  );

  const handleUpdatePage = useCallback(
    (updated: DocumentPage) => {
      commitPages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    },
    [commitPages]
  );

  const handleApplyAdjustmentsToAll = useCallback(
    (adjustments: ImageAdjustments) => {
      commitPages((prev) => applyAdjustmentsToAllImages(prev, adjustments));
    },
    [commitPages]
  );

  const handleReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      commitPages((prev) => reorderPages(prev, fromIndex, toIndex));
    },
    [commitPages]
  );

  const handleMoveDelta = useCallback(
    (id: string, delta: number) => {
      commitPages((prev) => movePageByDelta(prev, id, delta));
    },
    [commitPages]
  );

  const handleDuplicate = useCallback(
    (id: string) => {
      const newId = `copy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      commitPages((prev) => duplicatePageItem(prev, id, newId));
      setSelectedPageId(newId);
    },
    [commitPages]
  );

  const handleDelete = useCallback(
    (id: string) => {
      commitPages((prev) => removePageItem(prev, id));
    },
    [commitPages]
  );

  const handleClearAll = useCallback(() => {
    commitPages(() => []);
    setSelectedPageId(null);
    setSelectedIds(new Set());
  }, [commitPages]);

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(() => {
    setSelectedIds(new Set(pages.map((p) => p.id)));
  }, [pages]);

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const handleDeleteSelected = useCallback(() => {
    commitPages((prev) => prev.filter((p) => !selectedIds.has(p.id)));
    setSelectedIds(new Set());
  }, [commitPages, selectedIds]);

  const handleSortByName = useCallback(() => {
    commitPages((prev) => sortPagesByName(prev));
  }, [commitPages]);

  const handleReversePages = useCallback(() => {
    commitPages((prev) => reversePages(prev));
  }, [commitPages]);

  const handleRotateAll = useCallback(() => {
    commitPages((prev) => rotateAllImagePages(prev, 90));
  }, [commitPages]);

  const handleExportPdf = useCallback(async () => {
    if (pages.length === 0 || isExporting) return;
    setIsExporting(true);
    setErrorMessage(null);

    try {
      const pagesToExport =
        selectedIds.size > 0 ? pages.filter((p) => selectedIds.has(p.id)) : pages;
      if (pagesToExport.length === 0) {
        throw new Error('Select at least one page to export.');
      }

      const normalizedFilename = (settings.filename.trim() || 'document')
        .replace(/\.pdf$/i, '')
        .concat('.pdf');

      const { bytes, pageCount } = await generatePdfDocument(pagesToExport, {
        ...settings,
        filename: normalizedFilename,
      });

      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);

      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = normalizedFilename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      setExportResult({
        blobUrl,
        filename: normalizedFilename,
        byteLength: bytes.byteLength,
        pageCount,
        dpi: settings.dpi,
        completedAt: Date.now(),
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'PDF export failed.';
      setErrorMessage(message);
    } finally {
      setIsExporting(false);
    }
  }, [pages, selectedIds, settings, isExporting]);

  const triggerFilePicker = useCallback(() => {
    globalFileInputRef.current?.click();
  }, []);

  return (
    <div className="relative h-dvh overflow-hidden flex flex-col bg-[#08080A] text-white">
      {/* Black & White Textured Studio Backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <img
          src={STUDIO_BACKDROP_SRC}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-50 scale-[1.03] filter contrast-115"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/48 to-black/80" />
        <div className="bw-grain-layer absolute inset-0" />
      </div>

      {/* Hidden Global Multi-Format Upload Input */}
      <input
        ref={globalFileInputRef}
        type="file"
        multiple
        accept="image/*,.pdf,.txt,.md,.markdown,.csv,.json"
        aria-label="Import files"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleUploadFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Frosted iOS Top Bar */}
      <div className="animate-topbar-in relative z-30 shrink-0">
        <TopBar
          activeView={activeView}
          onSelectView={handleSelectDesktopView}
          onExport={handleExportPdf}
          isExporting={isExporting}
          canExport={pages.length > 0}
          canUndo={past.length > 0}
          canRedo={future.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          selectedCount={selectedIds.size}
          canInstall={installPrompt !== null}
          onInstall={handleInstallApp}
          isOffline={isOffline}
        />
      </div>

      {/* Responsive Studio Shell */}
      <main
        id="workspace"
        className="animate-workspace-in relative z-10 flex flex-1 min-h-0 flex-col lg:flex-row gap-3 lg:gap-4 p-2.5 sm:p-4 pb-[70px] lg:pb-4 max-w-[1920px] w-full mx-auto overflow-hidden"
      >
        {/* Left Reorderable Sequence Rail */}
        <div
          className={`${
            mobileTab === 'pages' ? 'flex flex-1 min-h-0' : 'hidden'
          } ${activeView === 'compose' ? 'lg:flex lg:flex-initial lg:min-h-0' : 'lg:hidden'}`}
        >
          <PageRail
            pages={pages}
            selectedPageId={selectedPageId}
            selectedIds={selectedIds}
            settings={settings}
            onSelectPage={(id) => {
              setSelectedPageId(id);
              pushNavHistory('compose', 'compose');
            }}
            onToggleSelect={handleToggleSelect}
            onSelectAll={handleSelectAll}
            onClearSelection={handleClearSelection}
            onDeleteSelected={handleDeleteSelected}
            onSortByName={handleSortByName}
            onReversePages={handleReversePages}
            onRotateAll={handleRotateAll}
            onUploadFiles={handleUploadFiles}
            onOpenTextModal={() => setIsTextModalOpen(true)}
            onReorder={handleReorder}
            onMoveDelta={handleMoveDelta}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onClearAll={handleClearAll}
          />
        </div>

        {/* Center Active Stage: Compose */}
        <div
          className={`${
            mobileTab === 'compose' ? 'flex flex-1 min-h-0 min-w-0' : 'hidden'
          } ${activeView === 'compose' ? 'lg:flex lg:flex-1 lg:min-h-0 lg:min-w-0' : 'lg:hidden'}`}
        >
          <ComposeStage
            page={selectedPage}
            pageIndex={selectedPageIndex}
            totalPages={pages.length}
            settings={settings}
            showGuides={showGuides}
            cropModalOpen={isCropModalOpen}
            onCropModalOpenChange={setIsCropModalOpen}
            filtersOpen={isFiltersOpen}
            onFiltersOpenChange={setIsFiltersOpen}
            onToggleGuides={() => setShowGuides((g) => !g)}
            onUpdatePage={handleUpdatePage}
            onApplyAdjustmentsToAll={handleApplyAdjustmentsToAll}
            onStepPage={handleStepPage}
            onUploadFiles={handleUploadFiles}
            onTriggerUpload={triggerFilePicker}
            onOpenTextModal={() => setIsTextModalOpen(true)}
          />
        </div>

        {/* Center Active Stage: Page Grid */}
        <div
          className={`${
            mobileTab === 'grid' ? 'flex flex-1 min-h-0 min-w-0' : 'hidden'
          } ${activeView === 'grid' ? 'lg:flex lg:flex-1 lg:min-h-0 lg:min-w-0' : 'lg:hidden'}`}
        >
          <PageGridStage
            pages={pages}
            selectedPageId={selectedPageId}
            selectedIds={selectedIds}
            settings={settings}
            onSelectAndCompose={(id) => {
              setSelectedPageId(id);
              pushNavHistory('compose', 'compose');
            }}
            onToggleSelect={handleToggleSelect}
            onSelectAll={handleSelectAll}
            onClearSelection={handleClearSelection}
            onDeleteSelected={handleDeleteSelected}
            onSortByName={handleSortByName}
            onReversePages={handleReversePages}
            onRotateAll={handleRotateAll}
            onReorder={handleReorder}
            onMoveDelta={handleMoveDelta}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onTriggerUpload={triggerFilePicker}
            onOpenTextModal={() => setIsTextModalOpen(true)}
          />
        </div>

        {/* Center Active Stage: QA Preview */}
        <div
          className={`${
            mobileTab === 'qa' ? 'flex flex-1 min-h-0 min-w-0' : 'hidden'
          } ${activeView === 'qa' ? 'lg:flex lg:flex-1 lg:min-h-0 lg:min-w-0' : 'lg:hidden'}`}
        >
          <QaPreviewStage
            pages={pages}
            settings={settings}
            onExport={handleExportPdf}
            onTriggerUpload={triggerFilePicker}
            isExporting={isExporting}
          />
        </div>

        {/* Right Custom Export Settings Inspector */}
        <div
          className={`${
            mobileTab === 'settings' ? 'flex flex-1 min-h-0' : 'hidden'
          } lg:flex lg:flex-initial lg:min-h-0`}
        >
          <ExportInspector settings={settings} onChange={setSettings} />
        </div>
      </main>

      {/* Mobile & Tablet iOS Frosted Glass Bottom Tab Bar */}
      <MobileTabBar
        activeTab={mobileTab}
        pageCount={pages.length}
        onSelectTab={handleSelectMobileTab}
      />

      {/* Frosted iOS Modal for Authoring New Text Snippets */}
      <TextSnippetModal
        open={isTextModalOpen}
        onClose={() => setIsTextModalOpen(false)}
        onAddSnippet={handleAddSnippet}
      />

      {/* Frosted iOS Notifications */}
      <ExportToast
        result={exportResult}
        errorMessage={errorMessage}
        onDismissResult={() => setExportResult(null)}
        onDismissError={() => setErrorMessage(null)}
      />

      {/* Smart Back Exit Confirmation Pill */}
      {exitArmed && (
        <div
          role="status"
          className="ios-glass-dock pointer-events-none fixed bottom-[76px] lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-[12px] font-medium text-white whitespace-nowrap"
        >
          Press back again to exit
        </div>
      )}

      {/* Global Drag-and-Drop Overlay */}
      {isWindowDragActive && (
        <div
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-6"
          aria-hidden="true"
        >
          <div className="ios-glass-elevated flex items-center justify-center rounded-[28px] border border-white/30 p-7">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-black shadow-lg">
              <Upload className="h-5 w-5" />
            </div>
          </div>
        </div>
      )}

      {/* Smooth Initial Obsidian Launch Curtain */}
      {splashPhase !== 'done' && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#08080A] transition-all duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            splashPhase === 'leaving'
              ? 'opacity-0 scale-[1.03] pointer-events-none'
              : 'opacity-100 scale-100'
          }`}
        >
          <div className="relative h-20 w-20 overflow-hidden rounded-[22px] border border-white/15 bg-[#131518] shadow-2xl animate-splash-emblem">
            <img
              src="/logo.png"
              alt=""
              className="h-full w-full object-cover"
            />
            <span className="animate-splash-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          </div>
        </div>
      )}
    </div>
  );
}
