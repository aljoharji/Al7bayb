import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'al7bayb_pwa_dismissed_v1';

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
  return isIos && isSafari;
}

export const PwaInstallBanner: React.FC = () => {
  const { t } = useI18n();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (isStandaloneMode() || dismissed) return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    if (isIosSafari()) {
      setShowIosHint(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [dismissed]);

  if (dismissed || isStandaloneMode() || (!deferredPrompt && !showIosHint)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  return (
    <div className="pwa-banner surface-elevated" role="region" aria-label={t.installAppTitle}>
      <div className="pwa-banner-info">
        <img
          src={`${import.meta.env.BASE_URL}icons/icon.svg`}
          alt=""
          width={36}
          height={36}
          className="pwa-banner-icon"
        />
        <div>
          <div className="pwa-banner-title">{t.installAppTitle}</div>
          <div className="pwa-banner-desc">
            {deferredPrompt ? (
              t.installAppDesc
            ) : (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                {t.installIosHintPrefix}
                <Share size={13} aria-hidden="true" />
                {t.installIosHintSuffix}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="pwa-banner-actions">
        {deferredPrompt && (
          <button
            id="pwa-install-btn"
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleInstall}
          >
            <Download size={14} />
            <span>{t.installAppBtn}</span>
          </button>
        )}
        <button
          type="button"
          className="btn-icon"
          onClick={handleDismiss}
          aria-label={t.close}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};
