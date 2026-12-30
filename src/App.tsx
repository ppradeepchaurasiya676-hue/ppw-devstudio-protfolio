/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { About } from './components/About';
import { Services } from './components/Services';
import { Skills } from './components/Skills';
import { Experience } from './components/Experience';
import { Projects } from './components/Projects';
import { ClientSatisfaction } from './components/ClientSatisfaction';
import { Contact } from './components/Contact';
import { Footer } from './components/Footer';
import { PhotoUploadModal, PhotoAdjustments } from './components/PhotoUploadModal';
import { HireMeModal } from './components/HireMeModal';
import { AdminPanel } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallPopup } from './components/PWAInstallPopup';
import { PortfolioDataProvider } from './context/PortfolioDataContext';
import { defaultPortrait } from './data/portfolioData';
import { PageId } from './types';
import { Analytics } from '@vercel/analytics/react';

const STORAGE_KEY_PHOTO = 'ppw_portrait_photo_v3';
const STORAGE_KEY_ADJUSTMENTS = 'ppw_portrait_adjustments_v3';

const VALID_PAGES: PageId[] = [
  'home',
  'about',
  'services',
  'skills',
  'experience',
  'projects',
  'satisfaction',
  'contact',
  'admin',
];

const PAGE_TITLES: Record<PageId, string> = {
  home: 'PPW DevStudio | Pradeep Kumar - Web Developer Portfolio',
  about: 'About Me | PPW DevStudio',
  services: 'Services | PPW DevStudio',
  skills: 'Skills & Technologies | PPW DevStudio',
  experience: 'Experience | PPW DevStudio',
  projects: 'Featured Projects | PPW DevStudio',
  satisfaction: 'Client Satisfaction | PPW DevStudio',
  contact: 'Contact | PPW DevStudio',
  admin: 'Admin Panel | PPW DevStudio',
};

function parsePageFromLocation(): PageId {
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  if (pathname === '/admin') {
    return 'admin';
  }
  const cleaned = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (VALID_PAGES.includes(cleaned as PageId)) {
    return cleaned as PageId;
  }
  return 'home';
}

function PortfolioApp() {
  const [currentPage, setCurrentPage] = useState<PageId>(() =>
    parsePageFromLocation()
  );
  const [portraitUrl, setPortraitUrl] = useState<string>(defaultPortrait);
  const [isCustomPhoto, setIsCustomPhoto] = useState<boolean>(false);
  const [adjustments, setAdjustments] = useState<PhotoAdjustments>({
    zoom: 1,
    offsetY: 0,
    glowIntensity: 'medium',
  });

  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState<boolean>(false);
  const [isHireMeModalOpen, setIsHireMeModalOpen] = useState<boolean>(false);
  const [selectedService, setSelectedService] = useState<string>('Website Development');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Keep page state synced with browser Back/Forward, pathname, and hash changes
  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentPage(parsePageFromLocation());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };

    window.addEventListener('hashchange', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);
    return () => {
      window.removeEventListener('hashchange', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);

  // Update browser tab title for the active page
  useEffect(() => {
    document.title = PAGE_TITLES[currentPage];
  }, [currentPage]);

  const navigateTo = useCallback((page: PageId) => {
    setCurrentPage(page);
    if (page === 'admin') {
      if (window.location.pathname.replace(/\/+$/, '').toLowerCase() !== '/admin') {
        window.history.pushState(null, '', '/admin');
      }
    } else {
      const targetHash = page === 'home' ? '#/' : `#/${page}`;
      const isCurrentlyAdminPath =
        window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/admin';
      if (isCurrentlyAdminPath) {
        window.history.pushState(null, '', `/${targetHash}`);
      } else if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Load persisted photo & adjustments on mount
  useEffect(() => {
    try {
      const savedPhoto = localStorage.getItem(STORAGE_KEY_PHOTO);
      const savedAdj = localStorage.getItem(STORAGE_KEY_ADJUSTMENTS);

      if (savedPhoto) {
        setPortraitUrl(savedPhoto);
        setIsCustomPhoto(true);
      }

      if (savedAdj) {
        setAdjustments(JSON.parse(savedAdj));
      }
    } catch (err) {
      console.warn('Could not read from localStorage:', err);
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const handleSavePhoto = (newPhotoUrl: string, newAdjustments?: PhotoAdjustments) => {
    try {
      localStorage.setItem(STORAGE_KEY_PHOTO, newPhotoUrl);
      if (newAdjustments) {
        localStorage.setItem(STORAGE_KEY_ADJUSTMENTS, JSON.stringify(newAdjustments));
        setAdjustments(newAdjustments);
      }
      setPortraitUrl(newPhotoUrl);
      setIsCustomPhoto(true);
      showToast('Your personal photograph has been updated and applied to the hero section!');
    } catch (err) {
      console.error('Error saving photo to localStorage:', err);
      setPortraitUrl(newPhotoUrl);
      if (newAdjustments) setAdjustments(newAdjustments);
      setIsCustomPhoto(true);
      showToast('Photo applied to active session!');
    }
  };

  const handleResetPhoto = () => {
    try {
      localStorage.removeItem(STORAGE_KEY_PHOTO);
      localStorage.removeItem(STORAGE_KEY_ADJUSTMENTS);
    } catch (err) {
      console.warn('Error resetting localStorage:', err);
    }
    setPortraitUrl(defaultPortrait);
    setIsCustomPhoto(false);
    setAdjustments({
      zoom: 1,
      offsetY: 0,
      glowIntensity: 'medium',
    });
    showToast('Reset to default studio portrait.');
  };

  const handleSelectService = (serviceName: string) => {
    setSelectedService(serviceName);
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'about':
        return <About onOpenHireMe={() => setIsHireMeModalOpen(true)} onNavigate={navigateTo} />;
      case 'services':
        return <Services onSelectService={handleSelectService} onNavigate={navigateTo} />;
      case 'skills':
        return <Skills />;
      case 'experience':
        return <Experience onOpenHireMe={() => setIsHireMeModalOpen(true)} onNavigate={navigateTo} />;
      case 'projects':
        return <Projects onOpenHireMe={() => setIsHireMeModalOpen(true)} onNavigate={navigateTo} />;
      case 'satisfaction':
        return <ClientSatisfaction onOpenHireMe={() => setIsHireMeModalOpen(true)} onNavigate={navigateTo} />;
      case 'contact':
        return <Contact selectedService={selectedService} />;
      case 'home':
      default:
        return (
          <Hero
            portraitUrl={portraitUrl}
            adjustments={adjustments}
            isCustomPhoto={isCustomPhoto}
            onOpenPhotoModal={() => setIsPhotoModalOpen(true)}
            onOpenHireMe={() => setIsHireMeModalOpen(true)}
            onNavigate={navigateTo}
          />
        );
    }
  };

  if (currentPage === 'admin') {
    return <AdminPanel onNavigate={navigateTo} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#102A56] font-['Plus_Jakarta_Sans',sans-serif] relative selection:bg-[#0EA5E9]/20 selection:text-[#102A56]">
      {/* Top Notification Toast */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-[#102A56] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl border border-sky-400/40 flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-300">
          <span className="w-2 h-2 rounded-full bg-[#FBBF24] animate-pulse" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Navigation Bar */}
      <Navbar
        currentPage={currentPage}
        onNavigate={navigateTo}
        onOpenHireMe={() => setIsHireMeModalOpen(true)}
      />

      {/* Active Page Content */}
      <main key={currentPage} className="flex-1 animate-in fade-in duration-300">
        {renderPage()}
      </main>

      {/* Footer */}
      <Footer onNavigate={navigateTo} />

      {/* Photo Upload & Framing Modal */}
      <PhotoUploadModal
        isOpen={isPhotoModalOpen}
        onClose={() => setIsPhotoModalOpen(false)}
        currentPhoto={portraitUrl}
        defaultPhoto={defaultPortrait}
        adjustments={adjustments}
        onSavePhoto={handleSavePhoto}
        onResetPhoto={handleResetPhoto}
      />

      {/* Hire Me Project Consultation Modal */}
      <HireMeModal
        isOpen={isHireMeModalOpen}
        onClose={() => setIsHireMeModalOpen(false)}
      />

      {/* PWA Install Popup Modal */}
      <PWAInstallPopup />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Vercel Web Analytics */}
      <Analytics />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortfolioDataProvider>
        <PortfolioApp />
      </PortfolioDataProvider>
    </ErrorBoundary>
  );
}
