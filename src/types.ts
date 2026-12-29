export type PageId =
  | 'home'
  | 'about'
  | 'services'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'satisfaction'
  | 'contact'
  | 'admin';

export interface Project {
  id: string;
  name: string;
  tagline: string;
  description: string;
  longDescription: string;
  thumbnail: string;
  technologies: string[];
  liveDemoUrl: string;
  category: string;
  highlights: string[];
  client: string;
  year: string;
  status: 'Live' | 'Featured' | 'Live & Operational' | string;
  designTheme?: string;
  isLiveUrlPending?: boolean;
  order?: number;
  authorId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const SERVICE_ICON_OPTIONS = [
  'Code2',
  'Layout',
  'Sparkles',
  'BarChart3',
  'Globe',
  'Smartphone',
  'Database',
  'Rocket',
  'Shield',
  'Cpu',
  'Palette',
  'Layers',
] as const;

export type ServiceIconName = (typeof SERVICE_ICON_OPTIONS)[number];

export interface Service {
  id: string;
  title: string;
  shortDesc: string;
  fullDesc: string;
  iconName: ServiceIconName | string;
  deliverables: string[];
  order?: number;
  authorId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type MessageStatus = 'new' | 'read' | 'replied';

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  service: string;
  message: string;
  source: 'contact' | 'hire_me';
  timeline?: string;
  budget?: string;
  status: MessageStatus;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface SkillItem {
  name: string;
  category: 'Frontend' | 'Core' | 'Data & AI' | 'Tools';
  description: string;
  icon: string;
  level: string;
}

export interface ContactFormData {
  name: string;
  email: string;
  service: string;
  budget?: string;
  message: string;
}
