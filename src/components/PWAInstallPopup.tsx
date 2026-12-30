import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const SESSION_DISMISS_KEY = 'ppw_pwa_install_popup_dismissed_v1';

export const PWAInstallPopup: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [isOpen, setIsOpen] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  const dismissForSession = useCallback(() => {
    try {
      sessionStorage.setItem(SESSION_DISMISS_KEY, 'true');
    } catch {
      // Ignore storage access errors
    }
    setIsOpen(false);
    setShowInstructions(false);
  }, []);

  // Automatically open after 2 seconds once per browsing session (unless already installed)
  useEffect(() => {
    if (isInstalled) return;

    let dismissedThisSession = false;
    try {
      dismissedThisSession = sessionStorage.getItem(SESSION_DISMISS_KEY) === 'true';
    } catch {
      dismissedThisSession = false;
    }

    if (dismissedThisSession) return;

    const timer = window.setTimeout(() => {
      setIsOpen(true);
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [isInstalled]);

  // Close popup automatically if the user completes installation
  useEffect(() => {
    if (isInstalled && isOpen) {
      setIsOpen(false);
    }
  }, [isInstalled, isOpen]);

  // Escape key & scroll lock while open
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissForSession();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, dismissForSession]);

  const handleGetApp = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        dismissForSession();
      }
      return;
    }
    setShowInstructions(true);
  };

  if (isInstalled) {
    return null;
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-popup-title"
        >
          {/* Dark transparent overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            onClick={dismissForSession}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
          />

          {/* Centered white modal card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-[420px] bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] overflow-y-auto"
          >
            {/* Top brand accent bar */}
            <div className="h-1.5 w-full bg-gradient-to-r from-[#102A56] via-[#0284c7] to-[#0EA5E9]" />

            {/* Close (X) button */}
            <button
              type="button"
              onClick={dismissForSession}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-[#102A56] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close popup"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="px-6 pt-8 pb-7 sm:px-8 sm:pt-9 sm:pb-8 text-center">
              <h2
                id="pwa-install-popup-title"
                className="text-2xl sm:text-[26px] font-extrabold text-[#102A56] tracking-tight"
              >
                Get Our App
              </h2>

              {/* App logo & name */}
              <div className="mt-6 flex flex-col items-center gap-3">
                <div className="relative flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-[#102A56] via-[#163870] to-[#0EA5E9] shadow-lg shadow-sky-900/20 text-white">
                  <span className="text-2xl font-extrabold tracking-tight">PPW</span>
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#FBBF24] ring-3 ring-white" />
                </div>

                <div>
                  <p className="text-lg font-bold text-[#102A56] leading-tight">
                    PPW DevStudio
                  </p>
                  <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Smartphone className="w-3.5 h-3.5 text-[#0EA5E9]" />
                    <span>Mobile &amp; Web App</span>
                  </div>
                </div>
              </div>

              <p className="mt-4 text-sm text-slate-600 leading-relaxed max-w-xs mx-auto">
                Add PPW DevStudio to your home screen for quick access to our projects, services, and direct inquiries from any device.
              </p>

              {/* Prominent blue Get App button */}
              {!showInstructions && (
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={handleGetApp}
                    className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#0EA5E9] hover:from-[#0369a1] hover:to-[#0284c7] text-white font-bold text-sm sm:text-base shadow-lg shadow-sky-500/25 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
                  >
                    <Download className="w-5 h-5" />
                    <span>Get App</span>
                  </button>
                </div>
              )}

              {/* Cross-device install steps when native prompt isn't available */}
              {showInstructions && (
                <div className="mt-5 text-left space-y-2.5 text-xs text-slate-700 animate-in fade-in duration-200">
                  {isIOS ? (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                      <p className="font-bold text-[#102A56] flex items-center gap-1.5">
                        <Share className="w-3.5 h-3.5 text-[#0EA5E9]" />
                        <span>Install on iPhone / iPad (Safari)</span>
                      </p>
                      <ol className="space-y-1.5 list-decimal list-inside text-slate-600 leading-relaxed">
                        <li>
                          Tap <strong>Share</strong> in Safari&apos;s toolbar.
                        </li>
                        <li>
                          Scroll and tap <strong>Add to Home Screen</strong>.
                        </li>
                        <li>
                          Tap <strong>Add</strong> in the top-right corner.
                        </li>
                      </ol>
                    </div>
                  ) : (
                    <>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                        <p className="font-bold text-[#102A56] flex items-center gap-1.5">
                          <Smartphone className="w-3.5 h-3.5 text-[#0EA5E9]" />
                          <span>Android (Chrome)</span>
                        </p>
                        <p className="text-slate-600 leading-relaxed">
                          Tap <strong>⋮ Menu</strong> → <strong>Install app</strong> or{' '}
                          <strong>Add to Home screen</strong>.
                        </p>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                        <p className="font-bold text-[#102A56] flex items-center gap-1.5">
                          <Share className="w-3.5 h-3.5 text-[#0EA5E9]" />
                          <span>iPhone / iPad (Safari)</span>
                        </p>
                        <p className="text-slate-600 leading-relaxed">
                          Tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.
                        </p>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                        <p className="font-bold text-[#102A56] flex items-center gap-1.5">
                          <Monitor className="w-3.5 h-3.5 text-[#0EA5E9]" />
                          <span>Desktop (Chrome / Edge)</span>
                        </p>
                        <p className="text-slate-600 leading-relaxed">
                          Click the <strong>Install</strong> icon in the address bar.
                        </p>
                      </div>
                    </>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={dismissForSession}
                className="mt-4 text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                {showInstructions ? 'Close' : 'Maybe later'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
