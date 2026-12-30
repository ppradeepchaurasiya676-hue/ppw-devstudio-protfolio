import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Download, Smartphone, X } from 'lucide-react';
import { APP_DOWNLOAD_CONFIG } from '../config/appDownload';

export const AppDownloadModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [downloadFeedback, setDownloadFeedback] = useState<'started' | 'unavailable' | null>(null);

  const hasValidApkUrl = Boolean(APP_DOWNLOAD_CONFIG.apkUrl);

  const markDismissedForSession = useCallback(() => {
    try {
      sessionStorage.setItem(APP_DOWNLOAD_CONFIG.storageKey, 'true');
    } catch {
      // Ignore storage access errors (e.g. private browsing restrictions)
    }
  }, []);

  const handleClose = useCallback(() => {
    markDismissedForSession();
    setIsOpen(false);
    setDownloadFeedback(null);
  }, [markDismissedForSession]);

  const handleOpen = useCallback(() => {
    setDownloadFeedback(null);
    setIsOpen(true);
  }, []);

  // Automatically open popup after 2 seconds on first load of the browsing session
  useEffect(() => {
    let dismissedThisSession = false;
    try {
      dismissedThisSession = sessionStorage.getItem(APP_DOWNLOAD_CONFIG.storageKey) === 'true';
    } catch {
      dismissedThisSession = false;
    }

    if (dismissedThisSession) return;

    const timer = window.setTimeout(() => {
      setIsOpen(true);
    }, 2000);

    return () => window.clearTimeout(timer);
  }, []);

  // Close with Escape key and prevent background scroll while open
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleClose]);

  const handleUnavailableClick = () => {
    setDownloadFeedback('unavailable');
  };

  const handleDownloadStarted = () => {
    setDownloadFeedback('started');
  };

  return (
    <>
      {/* Floating Download App Button (allows reopening popup anytime) */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            type="button"
            onClick={handleOpen}
            initial={{ opacity: 0, y: 16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.92 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0284c7] to-[#0EA5E9] hover:from-[#0369a1] hover:to-[#0284c7] text-white font-semibold text-xs sm:text-sm px-4 py-3 shadow-lg shadow-sky-900/20 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer ring-2 ring-white"
            aria-label="Open Download App popup"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Download App</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Centered App Download Popup Modal */}
      <AnimatePresence>
        {isOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="app-download-modal-title"
          >
            {/* Dark transparent overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              onClick={handleClose}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            />

            {/* Modal card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 14 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-[420px] bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden"
            >
              {/* Subtle top brand bar */}
              <div className="h-1.5 w-full bg-gradient-to-r from-[#102A56] via-[#0284c7] to-[#0EA5E9]" />

              {/* Close (X) button */}
              <button
                type="button"
                onClick={handleClose}
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-[#102A56] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close popup"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="px-6 pt-8 pb-7 sm:px-8 sm:pt-9 sm:pb-8 text-center">
                {/* Heading */}
                <h2
                  id="app-download-modal-title"
                  className="text-2xl sm:text-[26px] font-extrabold text-[#102A56] tracking-tight"
                >
                  {APP_DOWNLOAD_CONFIG.heading}
                </h2>

                {/* App logo & name */}
                <div className="mt-6 flex flex-col items-center gap-3">
                  <div className="relative flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-[#102A56] via-[#163870] to-[#0EA5E9] shadow-lg shadow-sky-900/20 text-white">
                    <span className="text-2xl font-extrabold tracking-tight">PPW</span>
                    <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#FBBF24] ring-3 ring-white" />
                  </div>

                  <div>
                    <p className="text-lg font-bold text-[#102A56] leading-tight">
                      {APP_DOWNLOAD_CONFIG.appName}
                    </p>
                    <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <Smartphone className="w-3.5 h-3.5 text-[#0EA5E9]" />
                      <span>{APP_DOWNLOAD_CONFIG.appSubtitle} · Android APK</span>
                    </div>
                  </div>
                </div>

                {/* Short description */}
                <p className="mt-4 text-sm text-slate-600 leading-relaxed max-w-xs mx-auto">
                  {APP_DOWNLOAD_CONFIG.description}
                </p>

                {/* Prominent blue Download App button */}
                <div className="mt-6 space-y-3">
                  {hasValidApkUrl ? (
                    <a
                      href={APP_DOWNLOAD_CONFIG.apkUrl}
                      download={APP_DOWNLOAD_CONFIG.apkFileName}
                      onClick={handleDownloadStarted}
                      className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#0EA5E9] hover:from-[#0369a1] hover:to-[#0284c7] text-white font-bold text-sm sm:text-base shadow-lg shadow-sky-500/25 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
                    >
                      <Download className="w-5 h-5" />
                      <span>Download App</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={handleUnavailableClick}
                      className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#0EA5E9] hover:from-[#0369a1] hover:to-[#0284c7] text-white font-bold text-sm sm:text-base shadow-lg shadow-sky-500/25 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
                    >
                      <Download className="w-5 h-5" />
                      <span>Download App</span>
                    </button>
                  )}

                  {downloadFeedback === 'started' && (
                    <div className="flex items-start gap-2 text-left p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                      <span>
                        Your APK download has started. Open the file once downloaded to install on Android.
                      </span>
                    </div>
                  )}

                  {downloadFeedback === 'unavailable' && (
                    <div className="flex items-start gap-2 text-left p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        The Android APK download link has not been added yet. Please check back once the file is uploaded.
                      </span>
                    </div>
                  )}
                </div>

                {/* Subtle secondary dismiss */}
                <button
                  type="button"
                  onClick={handleClose}
                  className="mt-4 text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  Maybe later
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
