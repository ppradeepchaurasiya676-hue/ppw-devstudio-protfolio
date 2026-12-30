import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  fullWidth?: boolean;
  onActionComplete?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  className = '',
  fullWidth = false,
  onActionComplete,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    await install();
    onActionComplete?.();
  };

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={handleInstallClick}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0284c7] border border-sky-200 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          fullWidth ? 'w-full py-2.5 text-sm' : ''
        } ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0284c7] border border-sky-200 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            fullWidth ? 'w-full py-2.5 text-sm' : ''
          } ${className}`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Install App</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
            <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 text-left space-y-4">
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
                aria-label="Close instructions"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-1 pr-6">
                <h3 className="text-lg font-extrabold text-[#102A56]">
                  Install on iPhone / iPad
                </h3>
                <p className="text-xs text-slate-500">
                  Add PPW DevStudio directly to your home screen:
                </p>
              </div>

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

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-xl bg-[#102A56] hover:bg-[#0c2246] py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
