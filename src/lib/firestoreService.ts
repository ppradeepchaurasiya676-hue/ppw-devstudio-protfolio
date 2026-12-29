import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  ContactMessage,
  MessageStatus,
  Project,
  SERVICE_ICON_OPTIONS,
  Service,
  ServiceIconName,
} from '../types';
import { PROJECTS as DEFAULT_PROJECTS, SERVICES as DEFAULT_SERVICES } from '../data/portfolioData';
import { getPresetKeyForProjectId } from './projectThumbnails';

const PROJECTS_COLLECTION = 'projects';
const SERVICES_COLLECTION = 'services';
const MESSAGES_COLLECTION = 'messages';

const URL_REGEX = /^https?:\/\/[^\s]+$/;
const THUMBNAIL_PRESET_REGEX = /^preset:[a-zA-Z0-9_-]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOC_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function assertValidDocId(id: string): string {
  const cleaned = id.trim();
  if (!cleaned || cleaned.length > 128 || !DOC_ID_REGEX.test(cleaned)) {
    throw new Error('Invalid document ID. Use only letters, numbers, hyphens, or underscores.');
  }
  return cleaned;
}

export function slugifyId(input: string, fallbackPrefix: string): string {
  const slug = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (slug && DOC_ID_REGEX.test(slug)) {
    return slug;
  }
  return `${fallbackPrefix}-${Date.now()}`;
}

function clampOrder(val: unknown, fallback = 0): number {
  const num = typeof val === 'number' ? Math.round(val) : Number.parseInt(String(val ?? ''), 10);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(1000, num));
}

function normalizeStringArray(items: unknown, maxItems = 12): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => String(item ?? '').trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, maxItems);
}

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate();
  }
  if (value instanceof Date) return value;
  return null;
}

function validateUrlOrEmpty(url: string, label: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.length > 500 || !URL_REGEX.test(trimmed)) {
    throw new Error(`${label} must be empty or a valid http(s):// URL.`);
  }
  return trimmed;
}

function validateThumbnail(thumbnail: string): string {
  const trimmed = thumbnail.trim();
  if (!trimmed) return '';
  if (
    trimmed.length > 1000 ||
    (!URL_REGEX.test(trimmed) && !THUMBNAIL_PRESET_REGEX.test(trimmed))
  ) {
    throw new Error('Thumbnail must be empty, a valid http(s):// image URL, or a built-in preset.');
  }
  return trimmed;
}

function validateIconName(iconName: string): ServiceIconName {
  if ((SERVICE_ICON_OPTIONS as readonly string[]).includes(iconName)) {
    return iconName as ServiceIconName;
  }
  return 'Code2';
}

export interface ProjectInput {
  id?: string;
  name: string;
  tagline: string;
  category: string;
  designTheme?: string;
  description: string;
  longDescription: string;
  thumbnail: string;
  technologies: string[];
  liveDemoUrl: string;
  client: string;
  year: string;
  status: string;
  highlights: string[];
  order: number;
  isLiveUrlPending?: boolean;
}

function sanitizeProjectPayload(input: ProjectInput) {
  const name = input.name.trim();
  const tagline = input.tagline.trim();
  const category = input.category.trim();
  const designTheme = (input.designTheme ?? '').trim();
  const description = input.description.trim();
  const longDescription = input.longDescription.trim();
  const thumbnail = validateThumbnail(input.thumbnail);
  const technologies = normalizeStringArray(input.technologies, 12);
  const liveDemoUrl = validateUrlOrEmpty(input.liveDemoUrl, 'Live Demo URL');
  const client = input.client.trim();
  const year = input.year.trim();
  const status = input.status.trim();
  const highlights = normalizeStringArray(input.highlights, 12);
  const order = clampOrder(input.order, 0);
  const isLiveUrlPending = Boolean(input.isLiveUrlPending);

  if (!name || name.length > 120) throw new Error('Project name is required (max 120 characters).');
  if (tagline.length > 180) throw new Error('Tagline must be 180 characters or fewer.');
  if (!category || category.length > 100) throw new Error('Category is required (max 100 characters).');
  if (designTheme.length > 200) throw new Error('Design theme must be 200 characters or fewer.');
  if (!description || description.length > 600) throw new Error('Short description is required (max 600 characters).');
  if (longDescription.length > 2500) throw new Error('Full overview must be 2500 characters or fewer.');
  if (!client || client.length > 120) throw new Error('Client name is required (max 120 characters).');
  if (!year || year.length > 10) throw new Error('Year is required (max 10 characters).');
  if (!status || status.length > 40) throw new Error('Status is required (max 40 characters).');

  return {
    name,
    tagline,
    category,
    designTheme,
    description,
    longDescription,
    thumbnail,
    technologies,
    liveDemoUrl,
    client,
    year,
    status,
    highlights,
    order,
    isLiveUrlPending,
  };
}

export interface ServiceInput {
  id?: string;
  title: string;
  shortDesc: string;
  fullDesc: string;
  iconName: string;
  deliverables: string[];
  order: number;
}

function sanitizeServicePayload(input: ServiceInput) {
  const title = input.title.trim();
  const shortDesc = input.shortDesc.trim();
  const fullDesc = input.fullDesc.trim();
  const iconName = validateIconName(input.iconName);
  const deliverables = normalizeStringArray(input.deliverables, 12);
  const order = clampOrder(input.order, 0);

  if (!title || title.length > 120) throw new Error('Service title is required (max 120 characters).');
  if (!shortDesc || shortDesc.length > 400) throw new Error('Short description is required (max 400 characters).');
  if (fullDesc.length > 2000) throw new Error('Full description must be 2000 characters or fewer.');

  return {
    title,
    shortDesc,
    fullDesc,
    iconName,
    deliverables,
    order,
  };
}

// ---------- Read Operations ----------

export async function fetchProjectsFromFirestore(): Promise<Project[]> {
  try {
    const q = query(
      collection(db, PROJECTS_COLLECTION),
      where('order', '>=', 0),
      where('order', '<=', 1000),
      orderBy('order', 'asc'),
      limit(50)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        name: String(data.name ?? ''),
        tagline: String(data.tagline ?? ''),
        category: String(data.category ?? ''),
        designTheme: data.designTheme ? String(data.designTheme) : '',
        description: String(data.description ?? ''),
        longDescription: String(data.longDescription ?? ''),
        thumbnail: String(data.thumbnail ?? ''),
        technologies: Array.isArray(data.technologies) ? data.technologies.map(String) : [],
        liveDemoUrl: String(data.liveDemoUrl ?? ''),
        client: String(data.client ?? ''),
        year: String(data.year ?? ''),
        status: String(data.status ?? 'Live'),
        highlights: Array.isArray(data.highlights) ? data.highlights.map(String) : [],
        order: clampOrder(data.order, 0),
        isLiveUrlPending: Boolean(data.isLiveUrlPending),
        authorId: data.authorId ? String(data.authorId) : undefined,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PROJECTS_COLLECTION);
  }
}

export async function fetchServicesFromFirestore(): Promise<Service[]> {
  try {
    const q = query(
      collection(db, SERVICES_COLLECTION),
      where('order', '>=', 0),
      where('order', '<=', 1000),
      orderBy('order', 'asc'),
      limit(50)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        title: String(data.title ?? ''),
        shortDesc: String(data.shortDesc ?? ''),
        fullDesc: String(data.fullDesc ?? ''),
        iconName: validateIconName(String(data.iconName ?? 'Code2')),
        deliverables: Array.isArray(data.deliverables) ? data.deliverables.map(String) : [],
        order: clampOrder(data.order, 0),
        authorId: data.authorId ? String(data.authorId) : undefined,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, SERVICES_COLLECTION);
  }
}

export async function fetchMessagesFromFirestore(): Promise<ContactMessage[]> {
  try {
    const q = query(
      collection(db, MESSAGES_COLLECTION),
      where('status', 'in', ['new', 'read', 'replied']),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const messages: ContactMessage[] = snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      const rawStatus = String(data.status ?? 'new');
      const status: MessageStatus =
        rawStatus === 'read' || rawStatus === 'replied' ? rawStatus : 'new';
      const source = data.source === 'hire_me' ? 'hire_me' : 'contact';
      return {
        id: docSnap.id,
        name: String(data.name ?? ''),
        email: String(data.email ?? ''),
        service: String(data.service ?? ''),
        message: String(data.message ?? ''),
        source,
        timeline: data.timeline ? String(data.timeline) : undefined,
        budget: data.budget ? String(data.budget) : undefined,
        status,
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });

    // Sort client-side newest first so no composite index is required
    return messages.sort((a, b) => {
      const timeA = a.createdAt ? a.createdAt.getTime() : 0;
      const timeB = b.createdAt ? b.createdAt.getTime() : 0;
      return timeB - timeA;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, MESSAGES_COLLECTION);
  }
}

// ---------- Admin Write Operations ----------

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must be signed in as the verified admin to modify content.');
  }
  return uid;
}

export async function createProject(input: ProjectInput): Promise<string> {
  const uid = requireUid();
  const payload = sanitizeProjectPayload(input);
  const projectId = input.id
    ? assertValidDocId(input.id)
    : slugifyId(payload.name, 'project');

  // Ensure unique ID by appending timestamp suffix if needed
  const existingSnapshot = await getDocs(
    query(
      collection(db, PROJECTS_COLLECTION),
      where('order', '>=', 0),
      where('order', '<=', 1000),
      limit(50)
    )
  );
  const existingIds = new Set(existingSnapshot.docs.map((d) => d.id));
  const finalId = existingIds.has(projectId)
    ? `${projectId.slice(0, 50)}-${Date.now().toString(36)}`
    : projectId;

  const docPath = `${PROJECTS_COLLECTION}/${finalId}`;
  try {
    await setDoc(doc(db, PROJECTS_COLLECTION, finalId), {
      ...payload,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return finalId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateProject(id: string, input: ProjectInput): Promise<void> {
  requireUid();
  const validId = assertValidDocId(id);
  const payload = sanitizeProjectPayload(input);
  const docPath = `${PROJECTS_COLLECTION}/${validId}`;
  try {
    await updateDoc(doc(db, PROJECTS_COLLECTION, validId), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteProject(id: string): Promise<void> {
  requireUid();
  const validId = assertValidDocId(id);
  const docPath = `${PROJECTS_COLLECTION}/${validId}`;
  try {
    await deleteDoc(doc(db, PROJECTS_COLLECTION, validId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function createService(input: ServiceInput): Promise<string> {
  const uid = requireUid();
  const payload = sanitizeServicePayload(input);
  const serviceId = input.id
    ? assertValidDocId(input.id)
    : slugifyId(payload.title, 'service');

  const existingSnapshot = await getDocs(
    query(
      collection(db, SERVICES_COLLECTION),
      where('order', '>=', 0),
      where('order', '<=', 1000),
      limit(50)
    )
  );
  const existingIds = new Set(existingSnapshot.docs.map((d) => d.id));
  const finalId = existingIds.has(serviceId)
    ? `${serviceId.slice(0, 50)}-${Date.now().toString(36)}`
    : serviceId;

  const docPath = `${SERVICES_COLLECTION}/${finalId}`;
  try {
    await setDoc(doc(db, SERVICES_COLLECTION, finalId), {
      ...payload,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return finalId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateService(id: string, input: ServiceInput): Promise<void> {
  requireUid();
  const validId = assertValidDocId(id);
  const payload = sanitizeServicePayload(input);
  const docPath = `${SERVICES_COLLECTION}/${validId}`;
  try {
    await updateDoc(doc(db, SERVICES_COLLECTION, validId), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteService(id: string): Promise<void> {
  requireUid();
  const validId = assertValidDocId(id);
  const docPath = `${SERVICES_COLLECTION}/${validId}`;
  try {
    await deleteDoc(doc(db, SERVICES_COLLECTION, validId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

// ---------- Contact & Hire Me Messages ----------

export interface SubmitMessageInput {
  name: string;
  email: string;
  service: string;
  message: string;
  source: 'contact' | 'hire_me';
  timeline?: string;
  budget?: string;
}

export async function submitMessage(input: SubmitMessageInput): Promise<string> {
  const name = input.name.trim();
  const email = input.email.trim();
  const service = input.service.trim() || 'Website Development';
  const message = input.message.trim();
  const timeline = input.timeline?.trim();
  const budget = input.budget?.trim();

  if (!name || name.length > 100) throw new Error('Please enter your name (max 100 characters).');
  if (!EMAIL_REGEX.test(email) || email.length > 150) throw new Error('Please enter a valid email address.');
  if (!service || service.length > 120) throw new Error('Please select a valid service.');
  if (!message || message.length > 3000) throw new Error('Please enter your message (max 3000 characters).');

  // Rules explicitly disallow 'updatedAt' on message creation
  const payload: Record<string, unknown> = {
    name,
    email,
    service,
    message,
    source: input.source === 'hire_me' ? 'hire_me' : 'contact',
    status: 'new',
    createdAt: serverTimestamp(),
  };

  if (timeline) {
    payload.timeline = timeline.slice(0, 80);
  }
  if (budget) {
    payload.budget = budget.slice(0, 80);
  }

  try {
    const docRef = await addDoc(collection(db, MESSAGES_COLLECTION), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, MESSAGES_COLLECTION);
  }
}

export async function updateMessageStatus(id: string, status: MessageStatus): Promise<void> {
  requireUid();
  const validId = assertValidDocId(id);
  const docPath = `${MESSAGES_COLLECTION}/${validId}`;
  try {
    await updateDoc(doc(db, MESSAGES_COLLECTION, validId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteMessage(id: string): Promise<void> {
  requireUid();
  const validId = assertValidDocId(id);
  const docPath = `${MESSAGES_COLLECTION}/${validId}`;
  try {
    await deleteDoc(doc(db, MESSAGES_COLLECTION, validId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

// ---------- Explicit One-Click Seeding (Admin Only) ----------

export async function seedInitialPortfolio(): Promise<{
  projectsAdded: number;
  servicesAdded: number;
}> {
  const uid = requireUid();

  const [existingProjectsSnap, existingServicesSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, PROJECTS_COLLECTION),
        where('order', '>=', 0),
        where('order', '<=', 1000),
        limit(50)
      )
    ),
    getDocs(
      query(
        collection(db, SERVICES_COLLECTION),
        where('order', '>=', 0),
        where('order', '<=', 1000),
        limit(50)
      )
    ),
  ]);

  const existingProjectIds = new Set(existingProjectsSnap.docs.map((d) => d.id));
  const existingServiceIds = new Set(existingServicesSnap.docs.map((d) => d.id));

  const batch = writeBatch(db);
  let projectsAdded = 0;
  let servicesAdded = 0;

  DEFAULT_PROJECTS.forEach((project, idx) => {
    const id = assertValidDocId(project.id);
    if (existingProjectIds.has(id)) return;

    const presetKey = getPresetKeyForProjectId(id);
    const sanitized = sanitizeProjectPayload({
      name: project.name,
      tagline: project.tagline,
      category: project.category,
      designTheme: project.designTheme ?? '',
      description: project.description,
      longDescription: project.longDescription,
      thumbnail: presetKey,
      technologies: project.technologies,
      liveDemoUrl: project.liveDemoUrl,
      client: project.client,
      year: project.year,
      status: project.status,
      highlights: project.highlights,
      order: idx,
      isLiveUrlPending: Boolean(project.isLiveUrlPending),
    });

    batch.set(doc(db, PROJECTS_COLLECTION, id), {
      ...sanitized,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    projectsAdded += 1;
  });

  DEFAULT_SERVICES.forEach((service, idx) => {
    const id = assertValidDocId(service.id);
    if (existingServiceIds.has(id)) return;

    const sanitized = sanitizeServicePayload({
      title: service.title,
      shortDesc: service.shortDesc,
      fullDesc: service.fullDesc,
      iconName: service.iconName,
      deliverables: service.deliverables,
      order: idx,
    });

    batch.set(doc(db, SERVICES_COLLECTION, id), {
      ...sanitized,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    servicesAdded += 1;
  });

  if (projectsAdded > 0 || servicesAdded > 0) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'projects/services seed');
    }
  }

  return { projectsAdded, servicesAdded };
}
