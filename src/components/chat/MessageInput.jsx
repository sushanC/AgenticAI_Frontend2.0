import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Paperclip, Globe, AudioLines, ArrowUp, Square, X, FileText } from 'lucide-react';
import { normalizeAttachment } from '../../utils/attachmentNormalizer';
import { AI_MODEL_CONFIG } from '../../config/aiModel.js';
import './MessageInput.css';

// Verified @ybouane/liquidglass GlassConfig values for the main chat composer.
// Subtle refraction, restrained chromatic aberration, smooth bevel & Fresnel rim.
const COMPOSER_GLASS_CONFIG = JSON.stringify({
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
});

export default function MessageInput({
  onSend,
  isStreaming,
  isCancelable = false,
  onStop = () => {},
  initialValue = '',
  onVoiceTrigger = () => {},
  onFileUpload = null,
  onFocusRef = null,
  onLayoutChange = null,
  onHeightChange = null,
  isWelcome = false,
}) {
  const [text, setText] = useState(initialValue);
  const [prevInitialValue, setPrevInitialValue] = useState(initialValue);
  const [attachments, setAttachments] = useState([]);
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);

  if (initialValue !== prevInitialValue) {
    setPrevInitialValue(initialValue);
    setText(initialValue);
  }

  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const composerRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 180)}px`;
  }, [text]);

  useEffect(() => {
    const focusInput = () => textareaRef.current?.focus();

    if (typeof onFocusRef === 'function') {
      onFocusRef(focusInput);
      return () => onFocusRef(null);
    }

    return undefined;
  }, [onFocusRef]);

  // Notify parent when composer height changes so conversation scroll viewport adjusts cleanly.
  useEffect(() => {
    const el = composerRef.current;
    if (!el || typeof onHeightChange !== 'function') return undefined;

    const report = () => onHeightChange(el.getBoundingClientRect().height);
    report();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onHeightChange]);

  // Notify LiquidGlass stage to re-sample cleanly when chips expand/collapse the composer.
  useEffect(() => {
    if (typeof onLayoutChange === 'function') {
      onLayoutChange();
    }
  }, [attachments.length, onLayoutChange]);

  const handleFileChange = useCallback(
    e => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;

      const normalizedList = files.map(normalizeAttachment).filter(Boolean);
      setAttachments(prev => [...prev, ...normalizedList]);

      if (typeof onFileUpload === 'function') {
        files.forEach(f => onFileUpload(f));
      }

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [onFileUpload]
  );

  const removeAttachment = useCallback(id => {
    setAttachments(prev => prev.filter(att => att.id !== id));
  }, []);

  const handleSend = useCallback(() => {
    if ((!text.trim() && attachments.length === 0) || isStreaming) return;

    onSend({
      text: text.trim(),
      attachments,
      preferredCapability: webSearchEnabled ? 'web_search' : null,
    });

    setText('');
    setAttachments([]);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  }, [text, attachments, isStreaming, onSend, webSearchEnabled]);

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const canSend = (text.trim().length > 0 || attachments.length > 0) && !isStreaming;

  return (
    <>
      {/* Hidden File Input for Paperclip Trigger */}
      <input
        ref={fileInputRef}
        type="file"
        className="composer-hidden-file-input"
        onChange={handleFileChange}
        accept="image/*,.pdf,.txt,.md,.json,.csv,.docx,.xlsx,.pptx,.zip"
        multiple
      />

      {/* Direct child of LiquidGlassStage root so @ybouane/liquidglass attaches its WebGL canvas here */}
      <div
        ref={composerRef}
        className={`input-box ${isWelcome ? 'input-box--welcome' : 'input-box--docked'}`}
        data-liquid-glass="true"
        data-config={COMPOSER_GLASS_CONFIG}
        role="region"
        aria-label="Message composer"
      >
        {/* Subtle hairline highlight overlay (works cleanly alongside WebGL Fresnel rim) */}
        <div className="input-box-chrome" aria-hidden="true" />

        {/* Attachment Chips Display */}
        {attachments.length > 0 && (
          <div className="attachment-chips-container">
            {attachments.map(att => (
              <div key={att.id} className="attachment-chip">
                {att.previewURL ? (
                  <img src={att.previewURL} alt={att.name} className="chip-preview-img" />
                ) : (
                  <FileText size={14} className="chip-file-icon" />
                )}
                <span className="chip-filename" title={att.name}>
                  {att.name}
                </span>
                <button
                  type="button"
                  className="chip-remove-btn"
                  onClick={() => removeAttachment(att.id)}
                  title="Remove attachment"
                  aria-label={`Remove ${att.name}`}
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Multiline Input Row */}
        <div className="input-textarea-row">
          <textarea
            ref={textareaRef}
            className="input-textarea"
            data-selectable="true"
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isStreaming
                ? 'Generating response...'
                : attachments.length > 0
                ? 'Add a message or press Enter to send attachment...'
                : 'Ask anything...'
            }
            aria-label="Ask anything"
            disabled={isStreaming}
            rows={isWelcome ? 2 : 1}
          />
        </div>

        {/* Bottom Controls Toolbar */}
        <div className="input-toolbar">
          <div className="input-toolbar-left">
            <button
              type="button"
              className="composer-pill-btn composer-icon-btn"
              title="Attach file (Images, PDF, TXT, MD, CSV, JSON)"
              aria-label="Attach file"
              disabled={isStreaming}
              onClick={() => fileInputRef.current?.click()}
            >
              <Paperclip size={17} strokeWidth={1.9} />
            </button>

            <button
              type="button"
              className={`composer-pill-btn composer-search-toggle ${webSearchEnabled ? 'is-active' : ''}`}
              aria-pressed={webSearchEnabled}
              aria-label={webSearchEnabled ? 'Disable web search' : 'Enable web search'}
              title={
                webSearchEnabled
                  ? 'Web search enabled for next message (click to turn off)'
                  : 'Search the web for your next message'
              }
              disabled={isStreaming}
              onClick={() => setWebSearchEnabled(prev => !prev)}
            >
              <Globe size={15} strokeWidth={1.9} />
              <span>Search</span>
            </button>
          </div>

          <div className="input-toolbar-right">
            <button
              type="button"
              className="composer-circle-btn composer-voice-btn"
              title="Voice Assistant (Ctrl+Shift+V)"
              aria-label="Start voice assistant"
              onClick={onVoiceTrigger}
              disabled={isStreaming}
            >
              <AudioLines size={17} strokeWidth={2} />
            </button>

            {isCancelable ? (
              <button
                type="button"
                className="composer-circle-btn send-btn stop-btn"
                onClick={onStop}
                aria-label="Stop response"
                title="Stop response"
              >
                <Square size={14} fill="currentColor" strokeWidth={2} />
              </button>
            ) : (
              <motion.button
                type="button"
                className="composer-circle-btn send-btn"
                onClick={handleSend}
                disabled={!canSend}
                whileHover={canSend && !prefersReducedMotion ? { scale: 1.04 } : undefined}
                whileTap={canSend && !prefersReducedMotion ? { scale: 0.96 } : undefined}
                aria-label="Send message"
                title="Send message"
              >
                <ArrowUp size={18} strokeWidth={2.4} />
              </motion.button>
            )}
          </div>
        </div>
      </div>

      {/* Subtle footer row beneath the Liquid Glass composer */}
      <div className={`input-footer ${isWelcome ? 'input-footer--welcome' : 'input-footer--docked'}`}>
        <span className="input-hint">
          {isCancelable ? (
            'Generating — press Stop to cancel'
          ) : (
            <>
              <strong>Enter</strong> to send · <strong>Shift + Enter</strong> for new line
            </>
          )}
        </span>
        <span
          className="input-model-pill"
          aria-label={`Active model ${AI_MODEL_CONFIG.displayName} through ${AI_MODEL_CONFIG.provider}`}
        >
          {AI_MODEL_CONFIG.displayName} · Ollama
        </span>
      </div>
    </>
  );
}
