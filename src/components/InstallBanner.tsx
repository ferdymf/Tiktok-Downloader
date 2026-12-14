import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'pwa-dismissed';

export function InstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(display-mode: standalone)').matches) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      try {
        if (!window.localStorage.getItem(DISMISS_KEY)) {
          timer = setTimeout(() => setVisible(true), 2000);
        }
      } catch {
        // Ignore storage errors
      }
    };

    const handleInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) {
      setVisible(false);
      return;
    }
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } catch {
      // Prompt cancelled or unsupported
    } finally {
      // Always close banner once prompt is consumed so button never becomes dead
      setVisible(false);
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
  };

  if (!visible || !deferredPrompt) return null;

  return (
    <aside
      aria-label="Instal aplikasi TikSave"
      className="fixed bottom-4 left-4 right-4 z-40 max-w-sm mx-auto safe-bottom-offset animate-fade-in"
    >
      <div className="surface-card rounded-2xl p-4 shadow-2xl border-white/15">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#fe2c55] to-[#ff6b8a] flex items-center justify-center shrink-0">
            <Download className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm text-[#f2f2fa]">Instal TikSave</p>
            <p className="text-xs text-[#9898b0] mt-0.5">
              Tambahkan ke layar utama untuk akses cepat &amp; Share langsung dari TikTok.
            </p>
            <div className="flex gap-2 mt-3">
              <button
                type="button"
                onClick={handleInstall}
                className="flex-1 h-9 rounded-lg bg-[#fe2c55] text-white text-xs font-semibold hover:bg-[#ff3d65] transition-colors"
              >
                Instal
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Tutup banner instalasi"
                className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#9898b0] flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
