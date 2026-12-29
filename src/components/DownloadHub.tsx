import React, { useEffect, useState } from 'react';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  Laptop,
  Monitor,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface DownloadHubProps {
  onBack?: () => void;
}

interface NativeOption {
  id: string;
  title: string;
  subtitle: string;
  requirement: string;
  href: string;
  actionLabel: string;
  direct: boolean;
  test?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

const RELEASES_URL = 'https://github.com/sdlksdsf/Lmarena/releases';

function configuredUrl(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}

const androidApkUrl = configuredUrl(import.meta.env.VITE_ANDROID_APK_URL as string | undefined);
const androidAabUrl = configuredUrl(import.meta.env.VITE_ANDROID_AAB_URL as string | undefined);
const iosTestFlightUrl = configuredUrl(import.meta.env.VITE_IOS_TESTFLIGHT_URL as string | undefined);
const windowsInstallerUrl = configuredUrl(import.meta.env.VITE_WINDOWS_INSTALLER_URL as string | undefined);
const macInstallerUrl = configuredUrl(import.meta.env.VITE_MAC_INSTALLER_URL as string | undefined);
const linuxAppImageUrl = configuredUrl(import.meta.env.VITE_LINUX_APPIMAGE_URL as string | undefined);
const hasDirectNativeDownload = Boolean(
  androidApkUrl || androidAabUrl || iosTestFlightUrl || windowsInstallerUrl || macInstallerUrl || linuxAppImageUrl
);
const androidTestBuild = /debug/i.test(androidApkUrl ?? '');
const windowsTestBuild = /unsigned/i.test(windowsInstallerUrl ?? '');
const hasTestNativeDownload = androidTestBuild || windowsTestBuild;

export const DownloadHub: React.FC<DownloadHubProps> = ({ onBack }) => {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installNotice, setInstallNotice] = useState<string | null>(null);
  const homeHref = window.location.protocol === 'file:' || Capacitor.isNativePlatform() ? '#' : '/';
  const pwaInstallAvailable =
    !Capacitor.isNativePlatform() &&
    window.location.protocol !== 'file:' &&
    Boolean(window.isSecureContext);

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
      setInstallNotice(null);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setInstallNotice('AintFlix was installed. Open it from your device app launcher.');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const installPwa = async () => {
    if (!pwaInstallAvailable) {
      setInstallNotice('Open the AintFlix website in your browser to install the web app. Native package options are below.');
      return;
    }
    if (!installPrompt) {
      setInstallNotice(
        'Use your browser menu to install AintFlix: Chrome/Edge → Install app, or Safari → Share → Add to Home Screen.'
      );
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallNotice(
        choice.outcome === 'accepted'
          ? 'Installation requested. Open AintFlix from your app launcher when it finishes.'
          : 'Installation dismissed. You can try again from this page.'
      );
      setInstallPrompt(null);
    } catch {
      setInstallNotice('The browser could not start installation. Use your browser menu → Install app.');
    }
  };

  const openExternal = async (event: React.MouseEvent<HTMLAnchorElement>, url: string) => {
    if (!Capacitor.isNativePlatform()) return;
    event.preventDefault();
    try {
      await Browser.open({ url });
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const nativeOptions: NativeOption[] = [
    {
      id: 'android',
      title: 'Android',
      subtitle: 'Native Capacitor APK / App Bundle',
      requirement: androidApkUrl
        ? androidTestBuild
          ? 'Download the debug-signed test APK for evaluation. It is not a Play Store release; allow installation from your chosen source.'
          : 'Download the package, then allow installation from your chosen source.'
        : androidAabUrl
          ? 'Download the package, then allow installation from your chosen source.'
          : 'APK/AAB signing and a Google Play release are pending. The native Android project is included.',
      href: androidApkUrl || androidAabUrl || RELEASES_URL,
      actionLabel: androidApkUrl
        ? androidTestBuild ? 'Download Android debug APK' : 'Download Android APK'
        : androidAabUrl ? 'Download Android AAB' : 'View native releases',
      direct: Boolean(androidApkUrl || androidAabUrl),
      test: androidTestBuild,
      icon: Smartphone,
    },
    {
      id: 'ios',
      title: 'iPhone & iPad',
      subtitle: 'Native Capacitor Xcode project',
      requirement: iosTestFlightUrl
        ? 'Open the TestFlight invitation to install AintFlix.'
        : 'TestFlight/App Store distribution requires macOS, Xcode, and Apple Developer signing.',
      href: iosTestFlightUrl || RELEASES_URL,
      actionLabel: iosTestFlightUrl ? 'Open TestFlight' : 'View release status',
      direct: Boolean(iosTestFlightUrl),
      icon: Smartphone,
    },
    {
      id: 'windows',
      title: 'Windows PC',
      subtitle: 'Electron desktop application',
      requirement: windowsInstallerUrl
        ? windowsTestBuild
          ? 'Download the unsigned test installer for evaluation. Windows SmartScreen may warn; this is not a signed production release.'
          : 'Run the installer and follow the Windows setup prompts.'
        : 'The NSIS installer is configured. A signed Windows release is pending your code-signing certificate.',
      href: windowsInstallerUrl || RELEASES_URL,
      actionLabel: windowsInstallerUrl
        ? windowsTestBuild ? 'Download unsigned Windows test installer' : 'Download Windows installer'
        : 'View release status',
      direct: Boolean(windowsInstallerUrl),
      test: windowsTestBuild,
      icon: Monitor,
    },
    {
      id: 'macos',
      title: 'macOS',
      subtitle: 'Electron desktop application',
      requirement: macInstallerUrl
        ? 'Open the disk image and install AintFlix.'
        : 'The DMG target is configured. Build and sign it on macOS for distribution.',
      href: macInstallerUrl || RELEASES_URL,
      actionLabel: macInstallerUrl ? 'Download macOS installer' : 'View release status',
      direct: Boolean(macInstallerUrl),
      icon: Laptop,
    },
    {
      id: 'linux',
      title: 'Linux',
      subtitle: 'Electron AppImage',
      requirement: linuxAppImageUrl
        ? 'Download the AppImage and make it executable before launching.'
        : 'The AppImage target is configured. Build it on Linux for distribution.',
      href: linuxAppImageUrl || RELEASES_URL,
      actionLabel: linuxAppImageUrl ? 'Download Linux AppImage' : 'View release status',
      direct: Boolean(linuxAppImageUrl),
      icon: Laptop,
    },
  ];

  return (
    <main className="min-h-screen bg-[#07070b] text-white" data-download-page="true">
      <header className="border-b border-white/10 bg-[#0b0b0f]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <a
            href={homeHref}
            className="font-display text-2xl font-black tracking-tight text-[#e50914]"
            onClick={onBack ? (event) => { event.preventDefault(); onBack(); } : undefined}
          >
            AINT<span className="text-white">FLIX</span>
          </a>
          {onBack ? (
            <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white/75 hover:bg-white/10">
              <ArrowLeft className="h-4 w-4" /> Back to app
            </button>
          ) : (
            <a href={homeHref} className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white/75 hover:bg-white/10">
              <ArrowLeft className="h-4 w-4" /> Back to app
            </a>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <section className="max-w-3xl">
          <p className="text-xs font-black uppercase tracking-[0.25em] text-red-300">AintFlix apps</p>
          <h1 className="mt-3 font-display text-4xl font-black leading-tight sm:text-6xl">Watch on your devices.</h1>
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">
            Install AintFlix as a web app right now, or use a native Android, iOS, or desktop package when a signed release is available.
          </p>
        </section>

        {!hasDirectNativeDownload && (
          <p role="status" className="mt-6 rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-xs leading-relaxed text-amber-100">
            No signed native installer is published yet. The platform links below open the repository release page; no APK, IPA, or EXE is claimed as available.
          </p>
        )}
        {hasTestNativeDownload && (
          <p role="status" className="mt-6 rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-xs leading-relaxed text-amber-100">
            Test artifacts are available for evaluation only. They are not signed production or store releases, and real-device validation is still required.
          </p>
        )}

        <section className="mt-10 overflow-hidden rounded-3xl border border-red-500/25 bg-gradient-to-br from-red-500/15 via-[#171717] to-[#101014] p-6 sm:p-8" data-pwa-panel="true">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-bold text-emerald-200">
                <Check className="h-3.5 w-3.5" /> {pwaInstallAvailable ? 'Install now · no store account needed' : 'Web app fallback'}
              </div>
              <h2 className="mt-4 font-display text-2xl font-black sm:text-3xl">Install the AintFlix web app</h2>
              <p className="mt-2 text-sm leading-relaxed text-white/60">
                {pwaInstallAvailable
                  ? 'Get a standalone app icon and launch experience on supported browsers. Android, iOS, Windows, macOS, and Linux instructions are below.'
                  : 'Open the AintFlix website in your browser to install the web app. Native package options are below.'}
              </p>
            </div>
            <button
              type="button"
              data-pwa-install="true"
              onClick={() => void installPwa()}
              disabled={!pwaInstallAvailable}
              title={pwaInstallAvailable ? 'Install AintFlix' : 'Open the website in a browser to install'}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-black transition hover:bg-white/85 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-5 w-5" /> Install AintFlix
            </button>
          </div>
          {installNotice && <p role="status" className="mt-5 rounded-xl border border-white/10 bg-black/20 p-3 text-xs leading-relaxed text-white/70">{installNotice}</p>}
          {pwaInstallAvailable && (
            <div className="mt-6 grid gap-3 text-xs text-white/50 sm:grid-cols-3">
              <p><span className="font-bold text-white/75">Android:</span> Chrome menu → Install app / Add to Home screen.</p>
              <p><span className="font-bold text-white/75">iOS:</span> Safari → Share → Add to Home Screen.</p>
              <p><span className="font-bold text-white/75">Desktop:</span> Edge/Chrome install icon or browser menu → Install AintFlix.</p>
            </div>
          )}
        </section>

        <section className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.22em] text-red-300">Native packages</p>
              <h2 className="mt-2 font-display text-2xl font-black sm:text-3xl">Choose your platform</h2>
            </div>
            <a href={RELEASES_URL} target="_blank" rel="noreferrer" onClick={(event) => void openExternal(event, RELEASES_URL)} className="inline-flex items-center gap-2 text-xs font-semibold text-white/55 hover:text-white">
              All native releases <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {nativeOptions.map((option) => {
              const Icon = option.icon;
              return (
                <article key={option.id} data-native-platform={option.id} data-build-status={option.test ? 'test' : option.direct ? 'configured' : 'pending'} className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.035] p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/15 text-red-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-100">
                      {option.test ? 'Test build · not store-signed' : option.direct ? 'Link configured' : 'Signing / release pending'}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{option.title}</h3>
                  <p className="mt-1 text-xs font-semibold text-white/45">{option.subtitle}</p>
                  <p className="mt-3 flex-1 text-xs leading-relaxed text-white/55">{option.requirement}</p>
                  <a
                    href={option.href}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(event) => void openExternal(event, option.href)}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
                  >
                    {option.actionLabel} <ExternalLink className="h-4 w-4" />
                  </a>
                </article>
              );
            })}
          </div>
        </section>

        <section className="mt-10 rounded-2xl border border-white/10 bg-white/[0.025] p-5 text-xs leading-relaxed text-white/50">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
            <p>
              <span className="font-bold text-white/75">About native releases:</span> the repository includes Capacitor Android/iOS projects and Electron desktop targets. App Store/Play Store approval, signing certificates, and real-device testing are separate release steps; this page does not claim those steps are complete.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
};
