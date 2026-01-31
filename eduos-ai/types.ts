
export interface UserProfile {
  name: string;
  age: number;
  educationLevel: string;
  interests: string[];
  careerGoal: string;
  strengths: string[];
  weaknesses: string[];
  studyTime: number;
  learningStyle: 'video' | 'text' | 'mixed';
  profilePicture?: string;
}

export interface Resource {
  id: string;
  title: string;
  type: 'textbook' | 'video' | 'notes' | 'quiz';
  url: string;
  description: string;
  source?: string;
}

export interface RoadmapStep {
  id: string;
  title: string;
  description: string;
  duration: string;
  type: 'short' | 'mid' | 'long';
  status: 'pending' | 'in-progress' | 'completed';
  resources?: Resource[];
}

export interface Ticket {
  id: string;
  category: string;
  message: string;
  status: 'open' | 'in-review' | 'resolved';
  timestamp: string;
}

export enum AppTab {
  OVERVIEW = 'overview',
  ROADMAP = 'roadmap',
  RESOURCES = 'resources',
  COMMUNITY = 'community',
  QUIZ = 'quiz',
  HELP = 'help'
}
