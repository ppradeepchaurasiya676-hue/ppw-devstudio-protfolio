import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { auth, googleProvider, isAuthorizedAdmin } from '../firebase';
import { PROJECTS as DEFAULT_PROJECTS, SERVICES as DEFAULT_SERVICES } from '../data/portfolioData';
import { Project, Service } from '../types';
import {
  fetchProjectsFromFirestore,
  fetchServicesFromFirestore,
} from '../lib/firestoreService';

export type CatalogSource = 'firestore' | 'defaults';

interface PortfolioDataContextValue {
  // Public catalog (falls back to bundled defaults when Firestore is empty)
  projects: Project[];
  services: Service[];
  projectsSource: CatalogSource;
  servicesSource: CatalogSource;
  // Raw Firestore records for the Admin Panel
  firestoreProjects: Project[];
  firestoreServices: Service[];
  isLoadingCatalog: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;
  // Auth state
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const PortfolioDataContext = createContext<PortfolioDataContextValue | null>(null);

export const PortfolioDataProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [firestoreProjects, setFirestoreProjects] = useState<Project[]>([]);
  const [firestoreServices, setFirestoreServices] = useState<Service[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const refreshCatalog = useCallback(async () => {
    setIsLoadingCatalog(true);
    setCatalogError(null);
    try {
      const [remoteProjects, remoteServices] = await Promise.all([
        fetchProjectsFromFirestore(),
        fetchServicesFromFirestore(),
      ]);
      setFirestoreProjects(remoteProjects);
      setFirestoreServices(remoteServices);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load portfolio data from Firestore.';
      console.warn('Portfolio catalog fetch fallback to defaults:', message);
      setCatalogError(message);
    } finally {
      setIsLoadingCatalog(false);
    }
  }, []);

  // Fetch public catalog once on mount (no auto-seeding, no long-lived listeners)
  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const projectsSource: CatalogSource =
    firestoreProjects.length > 0 ? 'firestore' : 'defaults';
  const servicesSource: CatalogSource =
    firestoreServices.length > 0 ? 'firestore' : 'defaults';

  const projects = projectsSource === 'firestore' ? firestoreProjects : DEFAULT_PROJECTS;
  const services = servicesSource === 'firestore' ? firestoreServices : DEFAULT_SERVICES;

  const value: PortfolioDataContextValue = {
    projects,
    services,
    projectsSource,
    servicesSource,
    firestoreProjects,
    firestoreServices,
    isLoadingCatalog,
    catalogError,
    refreshCatalog,
    authReady,
    user,
    isAdmin: isAuthorizedAdmin(user),
    signInWithGoogle,
    signOutUser,
  };

  return (
    <PortfolioDataContext.Provider value={value}>
      {children}
    </PortfolioDataContext.Provider>
  );
};

export function usePortfolioData(): PortfolioDataContextValue {
  const ctx = useContext(PortfolioDataContext);
  if (!ctx) {
    throw new Error('usePortfolioData must be used inside PortfolioDataProvider');
  }
  return ctx;
}
