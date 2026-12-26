import { useState, useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Toaster } from 'react-hot-toast';
import toast from 'react-hot-toast';
import { Menu, X } from 'lucide-react';

import Sidebar from '../components/layout/Sidebar';
import ChatWindow from '../components/chat/ChatWindow';
import MessageInput from '../components/chat/MessageInput';
import WelcomeScreen from '../components/chat/WelcomeScreen';
import LiquidGlassStage from '../components/ui/LiquidGlassStage';
import '../styles/legacy-page-styles.css';
import './Home.css';
import DashboardPage from '../components/pages/DashboardPage';
import MemoryPage from '../components/pages/MemoryPage';
import TasksPage from '../components/pages/TasksPage';
import NotesPage from '../components/pages/NotesPage';
import PDFPage from '../components/pages/PDFPage';
import SettingsPage from '../components/pages/SettingsPage';
import WorkspacePage from '../components/pages/WorkspacePage';

// Desktop layer (gracefully no-ops outside Electron)
import CommandPalette from '../desktop/CommandPalette';
import DragDropOverlay from '../desktop/DragDropOverlay';
import { useDesktopBridge } from '../desktop/useDesktopBridge';

// Developer Console (Electron-only observability, zero UX impact)
import DeveloperConsole from '../developer/DeveloperConsole';
import VoiceExperience from '../components/VoiceExperience';

import { useChat } from '../hooks/useChat';
import { useTasks } from '../hooks/useTasks';
import { useMemory } from '../hooks/useMemory';

import { initDefaultCommands } from '../registry/commandRegistry';

const CHAT_GLASS_DEFAULTS = {
  blurAmount: 0.24,
  refraction: 0.48,
  chromAberration: 0.02,
  edgeHighlight: 0.42,
  specular: 0.26,
  fresnel: 0.9,
  distortion: 0.0,
  cornerRadius: 26,
  zRadius: 22,
  opacity: 1.0,
  saturation: 0.08,
  tintStrength: 0.06,
  brightness: 0.06,
  shadowOpacity: 0.24,
  shadowSpread: 14,
  shadowOffsetY: 6,
  floating: false,
  button: false,
  bevelMode: 0,
};

export default function Home() {
  const [page, setPage] = useState('chat');
  const [quickActionPrompt, setQuickActionPrompt] = useState('');
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [devConsoleOpen, setDevConsoleOpen] = useState(false);
  const [voiceExperienceOpen, setVoiceExperienceOpen] = useState(false);
  const [voiceAutoStart, setVoiceAutoStart] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [composerHeight, setComposerHeight] = useState(124);
  const [glassLayoutTick, setGlassLayoutTick] = useState(0);

  const {
    messages,
    isStreaming,
    canCancel,
    agentPhase,
    timeline,
    sendMessage,
    stopGeneration,
    clearMessages,
    handleConfirmed,
    handleCancelled,
  } = useChat();
  const { tasks } = useTasks();
  const { facts } = useMemory();
  const { isElectron, desktopAPI } = useDesktopBridge();

  const chatInputFocusRef = useRef(null); // set by MessageInput via callback
  const registerChatInputFocus = useCallback((focus) => {
    chatInputFocusRef.current = focus;
  }, []);

  const handleComposerLayoutChange = useCallback(() => {
    setGlassLayoutTick(t => t + 1);
  }, []);

  const pendingTasks = tasks.filter(t => !t.completed).length;
  const showWelcome = messages.length === 0 && !isStreaming;

  // ── New Chat & Quick Action Handlers ─────────────────────────────────────
  const handleNewChat = useCallback(() => {
    clearMessages();
    setQuickActionPrompt('');
    setPage('chat');
    setMobileSidebarOpen(false);
  }, [clearMessages]);

  const handleSetPage = useCallback((targetPage) => {
    setPage(targetPage);
    setMobileSidebarOpen(false);
  }, []);

  const handleQuickAction = useCallback((prompt) => {
    setQuickActionPrompt(prompt || '');
    setPage('chat');
    setMobileSidebarOpen(false);
  }, []);

  // ── File drop handler (from DragDropOverlay) ──────────────────────────────
  const handleFilesAccepted = useCallback((files) => {
    if (files.length === 0) return;

    const pdfFiles = files.filter(f => f.ext === 'pdf');
    const otherFiles = files.filter(f => f.ext !== 'pdf');

    if (pdfFiles.length > 0) {
      setPage('pdfs');
      toast.success(`${pdfFiles.length} PDF${pdfFiles.length > 1 ? 's' : ''} ready to upload`);
    }

    if (otherFiles.length > 0) {
      const names = otherFiles.map(f => f.name).join(', ');
      sendMessage(`[Dropped files: ${names}]\nPlease analyze these files.`);
      setPage('chat');
    }
  }, [sendMessage]);

  useEffect(() => {
    if (!isElectron) return;

    const unsubNewChat = desktopAPI.onNewChat(() => {
      handleNewChat();
    });

    const unsubNavigate = desktopAPI.onNavigate(({ page: targetPage }) => {
      if (targetPage) setPage(targetPage);
    });

    const unsubPalette = desktopAPI.onOpenCommandPalette(() => {
      setCommandPaletteOpen(true);
    });

    const unsubFocus = desktopAPI.onFocusChatInput(() => {
      chatInputFocusRef.current?.();
    });

    const unsubDev = desktopAPI.onOpenDeveloperConsole?.(() => setDevConsoleOpen(true)) || (() => {});

    const unsubToggleVoice = desktopAPI.onToggleVoice?.(() => {
      setVoiceExperienceOpen(prev => {
        if (prev) {
          desktopAPI.cancelListening?.();
          desktopAPI.stopSpeaking?.();
          setVoiceAutoStart(false);
          return false;
        }
        setVoiceAutoStart(true);
        return true;
      });
    }) || (() => {});

    const unsubVoiceCommand = desktopAPI.onVoiceCommand?.((payload) => {
      if (payload.action === 'start-conversation' || payload.action === 'push-to-talk') {
        setVoiceAutoStart(true);
        setVoiceExperienceOpen(true);
      } else if (payload.action === 'stop-conversation') {
        desktopAPI.cancelListening?.();
        desktopAPI.stopSpeaking?.();
        setVoiceAutoStart(false);
        setVoiceExperienceOpen(false);
      } else if (payload.action === 'mute') {
        desktopAPI.pauseSpeaking?.();
      } else if (payload.action === 'unmute') {
        desktopAPI.resumeSpeaking?.();
      }
    }) || (() => {});

    return () => {
      unsubNewChat();
      unsubNavigate();
      unsubPalette();
      unsubFocus();
      unsubDev();
      unsubToggleVoice();
      unsubVoiceCommand();
    };
  }, [isElectron, desktopAPI, handleNewChat]);

  // ── Command Registry Initialization ────────────────────────────────────────
  useEffect(() => {
    initDefaultCommands({
      setPage,
      handleNewChat,
      setVoiceOpen: setVoiceExperienceOpen,
      setDevOpen: setDevConsoleOpen,
    });
  }, [handleNewChat]);

  useEffect(() => {
    const handleGlobalKeyDown = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (mobileSidebarOpen) {
          setMobileSidebarOpen(false);
          return;
        }
        if (
          page === 'pdfs' &&
          document.activeElement.tagName !== 'INPUT' &&
          document.activeElement.tagName !== 'TEXTAREA' &&
          !document.activeElement.isContentEditable
        ) {
          e.preventDefault();
          setPage('chat');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [page, mobileSidebarOpen]);

  return (
    <div className="app-shell" style={{ position: 'relative' }}>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#091B5E',
            color: '#F4F8FF',
            border: '1px solid rgba(244,248,255,0.22)',
            borderRadius: '12px',
            fontSize: 'var(--type-label)',
          },
        }}
      />

      {/* ── Command Palette (desktop only, graceful no-op in browser) ── */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />

      {/* ── Universal Drag & Drop overlay ────────────────────────────── */}
      <DragDropOverlay onFilesAccepted={handleFilesAccepted} />

      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="mobile-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Responsive Sidebar wrapper (permanent on desktop, drawer on mobile) */}
      <div className={`sidebar-shell ${mobileSidebarOpen ? 'is-open' : ''}`}>
        <Sidebar
          page={page}
          setPage={handleSetPage}
          onNewChat={handleNewChat}
          taskCount={pendingTasks}
          memoryCount={facts.length}
        />
      </div>

      {/* Mobile Sidebar Toggle Button */}
      <button
        type="button"
        className="mobile-nav-toggle"
        onClick={() => setMobileSidebarOpen(prev => !prev)}
        aria-label={mobileSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={mobileSidebarOpen}
      >
        {mobileSidebarOpen ? <X size={18} /> : <Menu size={18} />}
      </button>

      <div className="main-content">
        <AnimatePresence mode="wait">
          {page !== 'pdfs' && (
            <motion.div
              key={page}
              style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {page === 'dashboard' && <DashboardPage setPage={handleSetPage} onQuickAction={handleQuickAction} />}
              {page === 'workspace' && (
                <WorkspacePage
                  setPage={handleSetPage}
                  setVoiceOpen={setVoiceExperienceOpen}
                  setDevOpen={setDevConsoleOpen}
                />
              )}
              {page === 'notes' && <NotesPage />}
              {page === 'tasks' && <TasksPage />}
              {page === 'memory' && <MemoryPage />}
              {page === 'settings' && <SettingsPage />}
              {page === 'chat' && (
                <div className={`chat-page-shell ${showWelcome ? 'is-welcome' : 'is-conversation'}`}>
                  {/* Single @ybouane/liquidglass WebGL stage for the entire Chat page.
                      Both WelcomeScreen and MessageInput are direct children of the root
                      so the real WebGL refraction, blur, Fresnel rim, and shadow stay alive
                      across welcome -> conversation transitions without context churn. */}
                  <LiquidGlassStage
                    className="chat-liquid-stage"
                    defaults={CHAT_GLASS_DEFAULTS}
                    refreshKey={`${showWelcome ? 'welcome' : 'chat'}-${glassLayoutTick}`}
                  >
                    <div className="lg-stage-bg" aria-hidden="true" />
                    {showWelcome && <WelcomeScreen />}
                    <MessageInput
                      onSend={sendMessage}
                      onStop={stopGeneration}
                      isStreaming={isStreaming}
                      isCancelable={canCancel}
                      initialValue={quickActionPrompt}
                      isWelcome={showWelcome}
                      onFocusRef={registerChatInputFocus}
                      onLayoutChange={handleComposerLayoutChange}
                      onHeightChange={setComposerHeight}
                      onVoiceTrigger={() => {
                        setVoiceAutoStart(true);
                        setVoiceExperienceOpen(true);
                      }}
                    />
                  </LiquidGlassStage>

                  {/* Scrollable message stream sits outside LiquidGlass capture so long
                      Markdown/code chats keep smooth scrolling and native text selection. */}
                  {!showWelcome && (
                    <div
                      className="chat-conversation-overlay"
                      style={{ bottom: `${Math.max(composerHeight + 66, 176)}px` }}
                    >
                      <ChatWindow
                        messages={messages}
                        isStreaming={isStreaming}
                        agentPhase={agentPhase}
                        timeline={timeline}
                        onConfirmed={handleConfirmed}
                        onCancelled={handleCancelled}
                        onRegenerate={() => {
                          const lastUser = [...messages].reverse().find(m => m.role === 'user');
                          if (lastUser) sendMessage(lastUser.content);
                        }}
                      />
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/*
        PDF Workspace Overlay
        Keeps PDFPage permanently mounted so selected document, loaded PDFs,
        conversation history, and scroll positions are fully preserved without reloads.
      */}
      <motion.div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          zIndex: page === 'pdfs' ? 50 : -1,
          pointerEvents: page === 'pdfs' ? 'auto' : 'none',
          background: 'var(--pdf-bg)',
        }}
        initial={{ opacity: 0, x: 40 }}
        animate={{
          opacity: page === 'pdfs' ? 1 : 0,
          x: page === 'pdfs' ? 0 : 40,
        }}
        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
      >
        <PDFPage onBack={() => setPage('chat')} />
      </motion.div>

      {/* Developer Console — Electron-only AI observability overlay */}
      <DeveloperConsole
        isOpen={devConsoleOpen}
        onClose={() => setDevConsoleOpen(false)}
      />

      {/* Full-Screen Voice Experience Page Overlay */}
      <AnimatePresence>
        {voiceExperienceOpen && (
          <motion.div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              zIndex: 9999,
            }}
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
          >
            <VoiceExperience
              autoStart={voiceAutoStart}
              onAutoStart={() => setVoiceAutoStart(false)}
              onClose={() => { setVoiceAutoStart(false); setVoiceExperienceOpen(false); }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
