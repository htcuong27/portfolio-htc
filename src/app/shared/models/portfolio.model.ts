export interface PersonalInfo {
  name: string;
  title: string;
  avatar: string;
  phone: string;
  email: string;
  web3formsAccessKey?: string;
  birthday?: string;
  location: string;
  socialLinks: SocialLink[];
}

export interface SocialLink {
  platform: string;
  url: string;
  icon: string;
}

export interface Service {
  icon: string;
  title: string;
  description: string;
}

export interface Testimonial {
  name: string;
  avatar: string;
  text: string;
  rating: number;
}

export interface EducationItem {
  title: string;
  institution?: string;
  period: string;
  description?: string;
}

export interface ExperienceItem {
  company: string;
  period: string;
  position: string;
  projects: Project[];
}

export interface Skill {
  core: string[];
  soft: string[];
}

export interface Project {
  title: string;
  summary?: string;
  domain?: string;
  featured?: boolean;
  responsibilities: string[];
  techs: string[];
  achievements: string[];
}

export interface BlogPost {
  id: number;
  title: string;
  date: string;
  category: string;
  image: string;
  excerpt: string;
  content: string;
}

export interface Language {
  name: string;
  level: string;
}

export interface Portfolio {
  personalInfo: PersonalInfo;
  summary: string;
  services: Service[];
  testimonials: Testimonial[];
  educations: EducationItem[];
  experiences: ExperienceItem[];
  skills: Skill;
  languages: Language[];
  blogPosts: BlogPost[];
}