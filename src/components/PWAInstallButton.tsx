import React, { useEffect, useState } from 'react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  fullWidth?: boolean;
  iconOnly?: boolean;
  onActionComplete?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  className = '',
  fullWidth = false,
  iconOnly = false,
  onActionComplete,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowGuide(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onActionComplete?.();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install PPW DevStudio App"
        title="Install App"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0284c7] border border-sky-200 transition-colors cursor-pointer whitespace-nowrap ${
          iconOnly
            ? 'w-9 h-9 p-0'
            : fullWidth
            ? 'w-full px-3 py-2.5 text-sm font-semibold'
            : 'px-3 py-2 text-xs font-semibold'
        } ${className}`}
      >
        <Download className="w-4 h-4 shrink-0" />
        {!iconOnly && <span>Install App</span>}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div
            className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 text-left space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-[#102A56] flex items-center justify-center cursor-pointer"
              aria-label="Close install instructions"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 pr-8">
              <div className="relative flex items-center justify-center w-11 h-11 rounded-xl bg-gradient-to-br from-[#102A56] to-[#0EA5E9] text-white font-extrabold text-sm shrink-0 shadow-xs">
                PPW
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#FBBF24] ring-2 ring-white" />
              </div>
              <div>
                <h3
                  id="pwa-install-guide-title"
                  className="text-base font-extrabold text-[#102A56] leading-tight"
                >
                  Install PPW DevStudio
                </h3>
                <p className="text-xs text-slate-500">
                  Add to your home screen for quick access
                </p>
              </div>
            </div>

            {isIOS ? (
              <ol className="text-sm text-slate-700 space-y-2.5 list-decimal list-inside">
                <li>
                  Tap the <Share className="inline w-4 h-4 text-[#0EA5E9] mx-0.5" />{' '}
                  <strong>Share</strong> button in Safari.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> in the top-right corner.
                </li>
              </ol>
            ) : (
              <div className="space-y-3 text-xs text-slate-700">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-[#102A56]">
                    <Smartphone className="w-3.5 h-3.5 text-[#0EA5E9]" />
                    <span>Android (Chrome)</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Tap the <strong>⋮ Menu</strong> button at top-right, then select{' '}
                    <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-[#102A56]">
                    <Share className="w-3.5 h-3.5 text-[#0EA5E9]" />
                    <span>iPhone / iPad (Safari)</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Tap <strong>Share</strong>, then choose <strong>Add to Home Screen</strong>.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-[#102A56]">
                    <Monitor className="w-3.5 h-3.5 text-[#0EA5E9]" />
                    <span>Desktop (Chrome / Edge)</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Click the <strong>Install</strong> icon inside the browser address bar.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setShowGuide(false);
                onActionComplete?.();
              }}
              className="w-full rounded-xl bg-gradient-to-r from-[#102A56] to-[#0EA5E9] hover:from-[#0c2246] hover:to-[#0284c7] py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
