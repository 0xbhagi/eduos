
import React, { useState, useEffect, useRef } from 'react';
import { UserProfile, AppTab, RoadmapStep, Resource, Ticket } from '../types';
import { GlassCard } from './GlassCard';
import { RoadmapView } from './RoadmapView';
import { generateRoadmap, getResourcesForStep, generateQuiz } from '../services/geminiService';
import { ICONS } from '../constants';
import { GoogleGenAI } from "@google/genai";

interface DashboardProps {
  profile: UserProfile;
  onUpdateProfile: (p: UserProfile) => void;
}

interface CommunityPost {
  id: string;
  author: string;
  content: string;
  timestamp: number;
  isMe: boolean;
  color: string;
  replies: number;
}

const DEFAULT_AVATARS = [
  'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=Felix&backgroundColor=b6e3f4',
  'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=Oscar&backgroundColor=c0aede',
  'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=Luna&backgroundColor=ffdfbf',
  'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=Milo&backgroundColor=d1d4f9',
];

export const Dashboard: React.FC<DashboardProps> = ({ profile, onUpdateProfile }) => {
  const [activeTab, setActiveTab] = useState<AppTab>(AppTab.OVERVIEW);
  const [roadmap, setRoadmap] = useState<RoadmapStep[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [completedTasks, setCompletedTasks] = useState<Set<string>>(new Set());
  const [activeCommunity, setActiveCommunity] = useState<string | null>(null);
  
  // Help Desk states
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [helpView, setHelpView] = useState<'new' | 'history'>('new');
  const [ticketForm, setTicketForm] = useState({ category: 'Academic Query', message: '' });

  // Community & Quiz states
  const [newPostText, setNewPostText] = useState('');
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<any[]>([]);
  const [quizStarted, setQuizStarted] = useState(false);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [quizResult, setQuizResult] = useState<{ score: number, feedback: string } | null>(null);
  const [selectedQuizTopic, setSelectedQuizTopic] = useState<string | null>(null);

  // Profile Edit states
  const [editInterests, setEditInterests] = useState(profile.interests.join(', '));
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync Logic with Caching
  const syncAI = async (currentProfile: UserProfile, force: boolean = false) => {
    setLoading(true);
    setSyncError(null);
    try {
      // 1. Check Cache
      const cacheKey = `eduos_cache_${currentProfile.careerGoal.replace(/\s+/g, '_')}_${currentProfile.educationLevel}`;
      const cached = localStorage.getItem(cacheKey);

      if (cached && !force) {
        const { roadmap: cachedRoadmap, resources: cachedResources } = JSON.parse(cached);
        setRoadmap(cachedRoadmap);
        setResources(cachedResources);
        setLoading(false);
        return;
      }

      // 2. Fetch Fresh Data
      const generated = await generateRoadmap(currentProfile);
      setRoadmap(generated);
      
      let res: Resource[] = [];
      if (generated.length > 0) {
        res = await getResourcesForStep(generated[0].title, currentProfile.educationLevel);
        setResources(res);
      }

      // 3. Update Cache
      localStorage.setItem(cacheKey, JSON.stringify({ roadmap: generated, resources: res }));
      
    } catch (err: any) {
      if (err.message === "QUOTA_EXHAUSTED") {
        setSyncError("Neural Quota Exceeded. The AI engine is cooling down. Please wait a few minutes before retrying.");
      } else {
        setSyncError("System sync failed. Check your link and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    syncAI(profile);
  }, [profile.careerGoal, profile.educationLevel]);

  const toggleTask = (id: string) => {
    setCompletedTasks(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const submitTicket = () => {
    if (!ticketForm.message.trim()) return;
    const newTicket: Ticket = {
      id: `TKT-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
      category: ticketForm.category,
      message: ticketForm.message,
      status: 'open',
      timestamp: new Date().toLocaleString()
    };
    setTickets([newTicket, ...tickets]);
    setTicketForm({ category: 'Academic Query', message: '' });
    setHelpView('history');
  };

  const handleUpdateInterests = async () => {
    const newInterests = editInterests.split(',').map(s => s.trim()).filter(Boolean);
    const updatedProfile = { ...profile, interests: newInterests };
    onUpdateProfile(updatedProfile);
    setIsProfileModalOpen(false);
    await syncAI(updatedProfile, true); // Force update on explicit profile change
  };

  // Fix: Implemented missing handler for quiz answer selection
  const handleAnswerSelect = (questionIndex: number, option: string) => {
    setUserAnswers(prev => ({ ...prev, [questionIndex]: option }));
  };

  // Fix: Implemented missing handler for predefined avatar selection
  const handleAvatarSelect = (url: string) => {
    onUpdateProfile({ ...profile, profilePicture: url });
  };

  // Fix: Implemented missing handler for custom avatar file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        onUpdateProfile({ ...profile, profilePicture: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const startAiQuiz = async (topic: string) => {
    setQuizLoading(true);
    setQuizStarted(true);
    setQuizResult(null);
    setUserAnswers({});
    try {
      const questions = await generateQuiz(topic, profile.educationLevel);
      setQuizQuestions(questions);
    } catch (err: any) {
      setSyncError(err.message === "QUOTA_EXHAUSTED" ? "Quiz engine exhausted. Try again later." : "Assessment generation failed.");
      setQuizStarted(false);
    } finally {
      setQuizLoading(false);
    }
  };

  const submitQuiz = async () => {
    setQuizLoading(true);
    let score = 0;
    quizQuestions.forEach((q, idx) => {
      if (userAnswers[idx] === q.correctAnswer) score++;
    });

    try {
      // Fix: Creating new GoogleGenAI instance inside the function to ensure up-to-date config.
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
      const feedbackResponse = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Student scored ${score}/${quizQuestions.length}. Topic: ${selectedQuizTopic}. Provide a 1-sentence supportive feedback.`,
      });
      setQuizResult({ score, feedback: feedbackResponse.text || "Mission Accomplished!" });
    } catch (err) {
      setQuizResult({ score, feedback: "Excellent strategic performance!" });
    } finally {
      setQuizLoading(false);
    }
  };

  const SidebarItem = ({ tab, label, icon: Icon }: any) => (
    <button 
      onClick={() => {
        setActiveTab(tab);
        setIsMenuOpen(false);
        setActiveCommunity(null);
      } }
      className={`w-full flex items-center space-x-4 px-6 py-4 rounded-2xl transition-all active:scale-95 ${activeTab === tab && !activeCommunity ? 'bg-white/10 text-white border border-white/10 shadow-lg shadow-white/5' : 'text-white/40 hover:text-white/70 hover:bg-white/5'}`}
    >
      <Icon />
      <span className="font-medium">{label}</span>
    </button>
  );

  const renderContent = () => {
    if (syncError) {
      return (
        <div className="flex flex-col items-center justify-center h-[60vh] animate-slide-up text-center space-y-8">
          <div className="relative">
            <div className="absolute inset-0 bg-red-500/20 blur-3xl rounded-full" />
            <div className="w-24 h-24 bg-white/5 border border-red-500/30 rounded-[2rem] flex items-center justify-center relative">
               <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
            </div>
          </div>
          <div className="space-y-3 max-w-md">
            <h2 className="text-3xl font-bold tracking-tight text-glow">Signal Interrupted</h2>
            <p className="text-white/40 leading-relaxed">{syncError}</p>
          </div>
          <button onClick={() => syncAI(profile, true)} className="bg-white text-black px-12 py-4 rounded-2xl font-bold uppercase tracking-widest text-xs hover:scale-105 active:scale-95 transition-all">Attempt Reconnection</button>
        </div>
      );
    }

    if (loading) {
      return (
        <div className="flex flex-col items-center justify-center h-[60vh] animate-pulse">
          <div className="w-16 h-16 border-4 border-white/5 border-t-blue-500 rounded-full animate-spin mb-6" />
          <p className="text-white/50 text-lg text-glow font-mono tracking-widest">BOOTING NEURAL PATHWAYS...</p>
        </div>
      );
    }

    switch (activeTab) {
      case AppTab.OVERVIEW:
        return (
          <div className="space-y-8 animate-slide-up">
            <header className="flex justify-between items-end">
              <div>
                <h1 className="text-5xl font-bold mb-3 tracking-tight text-glow">System Overview</h1>
                <p className="text-white/40 text-lg">Your learning environment is ready, {profile.name}.</p>
              </div>
              <div className="text-right">
                <div className="text-4xl font-mono text-blue-400">0%</div>
                <div className="text-xs uppercase tracking-widest text-white/30">Session Progress</div>
              </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <GlassCard className="bg-blue-500/5 group hover:bg-blue-500/10 active:scale-[0.98]">
                <h3 className="text-sm font-bold text-white/40 mb-4 uppercase tracking-widest">ACTIVE GOAL</h3>
                <p className="text-2xl font-bold truncate">{profile.careerGoal}</p>
                <button className="mt-6 text-xs text-blue-400 font-bold uppercase tracking-wider hover:underline" onClick={() => setActiveTab(AppTab.ROADMAP)}>View Roadmap →</button>
              </GlassCard>
              <GlassCard className="hover:bg-white/5 active:scale-[0.98]">
                <h3 className="text-sm font-bold text-white/40 mb-4 uppercase tracking-widest">STUDY STREAK</h3>
                <p className="text-2xl font-bold">0 Days</p>
                <div className="flex mt-6 space-x-1">
                  {[0,0,0,0,0,0,0].map((d, i) => (
                    <div key={i} className={`h-1.5 flex-1 rounded-full ${d ? 'bg-green-500/50' : 'bg-white/10'}`} />
                  ))}
                </div>
              </GlassCard>
              <GlassCard className="hover:bg-white/5 active:scale-[0.98]">
                <h3 className="text-sm font-bold text-white/40 mb-4 uppercase tracking-widest">CACHED MODULES</h3>
                <p className="text-2xl font-bold">{roadmap.length}</p>
                <p className="text-xs text-white/30 mt-2 italic">Neural roadmap synced</p>
              </GlassCard>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-4">
                <h2 className="text-2xl font-bold">Priority Tasks</h2>
                <div className="space-y-3">
                  {roadmap.slice(0, 4).map((step, idx) => (
                    <GlassCard key={step.id} 
                      className={`py-4 flex items-center justify-between border-white/5 transition-all hover:bg-white/5 animate-slide-up ${completedTasks.has(step.id) ? 'opacity-50' : 'opacity-100'}`}
                      style={{animationDelay: `${idx * 0.1}s`}}
                    >
                      <div className="flex items-center space-x-4">
                        <button 
                          onClick={() => toggleTask(step.id)}
                          className={`w-6 h-6 rounded-full border transition-all flex items-center justify-center active:scale-75 ${completedTasks.has(step.id) ? 'bg-blue-500 border-blue-500' : 'border-white/20 hover:border-blue-400'}`}
                        >
                          {completedTasks.has(step.id) && (
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </button>
                        <span className={`font-medium ${completedTasks.has(step.id) ? 'line-through text-white/30' : ''}`}>{step.title}</span>
                      </div>
                      <span className="text-xs text-white/30">{step.duration}</span>
                    </GlassCard>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <h2 className="text-2xl font-bold">Featured Resources</h2>
                <div className="space-y-3">
                  {resources.length > 0 ? resources.slice(0, 4).map((res, idx) => (
                    <GlassCard key={res.id} 
                      className="py-4 flex items-center justify-between border-white/5 hover:bg-white/10 cursor-pointer active:scale-[0.98] animate-slide-up" 
                      style={{animationDelay: `${idx * 0.1}s`}}
                      onClick={() => window.open(res.url, '_blank')}
                    >
                      <div className="flex items-center space-x-4">
                        <div className="p-2 bg-white/5 rounded-lg">
                           <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                        </div>
                        <div className="max-w-[150px]">
                          <p className="font-medium text-sm truncate">{res.title}</p>
                          <p className="text-[10px] text-white/40 uppercase tracking-widest">{res.type}</p>
                        </div>
                      </div>
                    </GlassCard>
                  )) : <p className="text-white/20 text-sm italic p-4">Syncing resources for your path...</p>}
                </div>
              </div>
            </div>
          </div>
        );
      case AppTab.ROADMAP:
        return <div className="animate-slide-up"><RoadmapView roadmap={roadmap} educationLevel={profile.educationLevel} /></div>;
      case AppTab.RESOURCES:
        return (
          <div className="space-y-8 animate-slide-up">
            <header>
               <h1 className="text-4xl font-bold mb-2">Resource Allocation</h1>
               <p className="text-white/50">Auto-sourced materials tailored for: {profile.educationLevel}</p>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {resources.map((res, idx) => (
                <GlassCard key={res.id} className="flex flex-col h-full animate-slide-up" style={{animationDelay: `${idx * 0.05}s`}}>
                  <div className="flex items-center justify-between mb-4">
                    <span className="bg-blue-500/10 text-blue-400 px-3 py-1 rounded-full text-[10px] font-bold uppercase">{res.type}</span>
                    <span className="text-[10px] text-white/30">{res.source}</span>
                  </div>
                  <h3 className="text-lg font-bold mb-2">{res.title}</h3>
                  <p className="text-sm text-white/50 mb-6 flex-1">{res.description}</p>
                  <button onClick={() => window.open(res.url, '_blank')} className="w-full bg-white/5 border border-white/10 py-3 rounded-xl hover:bg-white/10 transition-colors active:scale-95 flex items-center justify-center space-x-2">Access Resource</button>
                </GlassCard>
              ))}
            </div>
          </div>
        );
      case AppTab.QUIZ:
        return (
          <div className="space-y-12 animate-slide-up">
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
               <div>
                 <h1 className="text-5xl font-bold mb-3 tracking-tight text-glow">Assessments</h1>
                 <p className="text-white/40 text-lg">Select a domain to initialize neural testing.</p>
               </div>
               {quizStarted && !quizLoading && (
                 <div className="text-xs font-mono text-blue-400 bg-blue-500/5 px-4 py-2 rounded-full border border-blue-500/10 animate-pulse">
                    ACTIVE_SESSION: {selectedQuizTopic?.toUpperCase()}
                 </div>
               )}
            </header>

            {!quizStarted ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 animate-slide-up">
                <div className="lg:col-span-2 space-y-10">
                  <div className="space-y-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-2 h-2 bg-blue-500 rounded-full shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                      <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-white/40">Curated Learning Path</h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {roadmap.map((step, idx) => (
                        <button
                          key={step.id}
                          style={{ animationDelay: `${idx * 0.05}s` }}
                          onClick={() => setSelectedQuizTopic(step.title)}
                          className={`text-left p-6 rounded-[2rem] transition-all duration-500 border group relative overflow-hidden animate-slide-up ${selectedQuizTopic === step.title ? 'bg-blue-600/20 border-blue-500/50 shadow-[0_0_30px_rgba(59,130,246,0.15)] scale-[1.02]' : 'bg-white/[0.03] border-white/5 hover:border-white/20 hover:bg-white/[0.06] hover:scale-[1.02]'}`}
                        >
                          {selectedQuizTopic === step.title && <div className="absolute inset-0 scanline opacity-20 pointer-events-none" />}
                          <div className="relative z-10 flex flex-col justify-between h-full space-y-4">
                            <span className={`text-[10px] font-bold uppercase tracking-widest transition-colors ${selectedQuizTopic === step.title ? 'text-blue-400' : 'text-white/20'}`}>Module 0{idx + 1}</span>
                            <span className={`font-bold text-base transition-colors ${selectedQuizTopic === step.title ? 'text-white' : 'text-white/70'}`}>{step.title}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-2 h-2 bg-indigo-500 rounded-full shadow-[0_0_8px_rgba(99,102,241,0.5)]" />
                      <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-white/40">Personal Domain</h3>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {profile.interests.map((interest, idx) => (
                        <button
                          key={interest}
                          style={{ animationDelay: `${idx * 0.05}s` }}
                          onClick={() => setSelectedQuizTopic(interest)}
                          className={`px-6 py-3 rounded-2xl transition-all duration-500 border text-sm font-medium animate-slide-up ${selectedQuizTopic === interest ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-lg shadow-indigo-500/20 scale-110' : 'bg-white/5 border-white/5 hover:border-white/20 hover:scale-105'}`}
                        >
                          #{interest}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-1">
                  <div className={`sticky top-32 transition-all duration-700 ${selectedQuizTopic ? 'opacity-100 translate-y-0' : 'opacity-40 translate-y-4 pointer-events-none'}`}>
                    <GlassCard className="p-10 flex flex-col items-center text-center space-y-8 border-white/10 shadow-2xl bg-white/[0.02]">
                       <div className="relative">
                          <div className="absolute inset-0 bg-blue-500/20 blur-3xl rounded-full animate-pulse" />
                          <div className="w-20 h-20 bg-gradient-to-br from-blue-400 to-indigo-600 rounded-[2rem] flex items-center justify-center relative shadow-2xl">
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                          </div>
                       </div>
                       
                       <div className="space-y-3">
                          <h3 className="text-2xl font-bold tracking-tight">System Ready</h3>
                          <p className="text-white/40 text-sm leading-relaxed">
                            Awaiting deployment for <span className="text-blue-400 font-bold">{selectedQuizTopic}</span>.
                          </p>
                       </div>

                       <button 
                        onClick={() => selectedQuizTopic && startAiQuiz(selectedQuizTopic)} 
                        className="w-full bg-white text-black py-5 rounded-2xl font-bold uppercase tracking-widest text-xs transition-all hover:scale-[1.02] active:scale-95 shadow-[0_20px_40px_rgba(255,255,255,0.05)]"
                       >
                         Execute Assessment
                       </button>
                    </GlassCard>
                  </div>
                </div>
              </div>
            ) : quizResult ? (
              <div className="max-w-3xl mx-auto space-y-8 animate-slide-up">
                <GlassCard className="p-16 text-center space-y-8 bg-blue-500/5 border-blue-500/20 shadow-[0_0_50px_rgba(59,130,246,0.1)]">
                  <div className="relative inline-block">
                    <div className="absolute inset-0 bg-blue-400/20 blur-3xl rounded-full animate-pulse" />
                    <div className="text-8xl font-black text-blue-400 relative tracking-tighter">{quizResult.score}<span className="text-4xl text-white/20">/{quizQuestions.length}</span></div>
                  </div>
                  <div className="space-y-4">
                    <h3 className="text-2xl font-bold">Assessment Terminated</h3>
                    <p className="text-lg text-white/50 italic leading-relaxed max-w-lg mx-auto">"{quizResult.feedback}"</p>
                  </div>
                  <button onClick={() => {setQuizStarted(false); setSelectedQuizTopic(null);}} className="bg-white text-black px-12 py-4 rounded-2xl font-bold uppercase tracking-widest text-xs active:scale-95 transition-all shadow-2xl">Return to Domain Selection</button>
                </GlassCard>
              </div>
            ) : (
              <div className="max-w-3xl mx-auto space-y-10 animate-slide-up">
                 {quizLoading ? (
                   <div className="flex flex-col items-center justify-center py-32 space-y-12">
                      <div className="relative w-24 h-24">
                        <div className="absolute inset-0 border-4 border-blue-500/10 rounded-full" />
                        <div className="absolute inset-0 border-4 border-t-blue-500 rounded-full animate-spin" />
                        <div className="absolute inset-4 border-4 border-indigo-500/20 rounded-full animate-[spin_2s_linear_infinite_reverse]" />
                      </div>
                      <div className="text-center space-y-3">
                        <p className="text-white/60 text-lg font-light tracking-tight">Neural engine is compiling test data...</p>
                        <p className="text-[10px] font-mono text-blue-500 uppercase tracking-[0.4em] animate-pulse">Syncing topic: {selectedQuizTopic}</p>
                      </div>
                   </div>
                 ) : (
                   <>
                   <div className="space-y-6">
                    {quizQuestions.map((q, idx) => (
                      <GlassCard key={idx} className="space-y-6 animate-slide-up p-10 border-white/5 hover:border-white/10 group bg-white/[0.01]">
                          <div className="flex items-center space-x-4">
                            <span className="text-xs font-mono text-blue-500/40">QUERY_{idx + 1}</span>
                            <div className="h-px flex-1 bg-white/5" />
                          </div>
                          <h3 className="text-2xl font-bold tracking-tight leading-tight">{q.question}</h3>
                          <div className="grid grid-cols-1 gap-3 pt-4">
                            {q.options.map((opt: string, i: number) => (
                              <button 
                                key={i} 
                                onClick={() => handleAnswerSelect(idx, opt)} 
                                className={`text-left px-8 py-5 rounded-[1.5rem] transition-all duration-500 text-sm font-medium active:scale-95 border ${userAnswers[idx] === opt ? 'bg-blue-600 border-blue-500 text-white shadow-[0_10px_30px_rgba(59,130,246,0.3)] scale-[1.02]' : 'bg-white/[0.03] border-white/5 hover:border-white/20 hover:bg-white/[0.06]'}`}
                              >
                                <div className="flex items-center justify-between">
                                  <span>{opt}</span>
                                  <div className={`w-4 h-4 rounded-full border-2 transition-all ${userAnswers[idx] === opt ? 'border-white bg-white' : 'border-white/10'}`} />
                                </div>
                              </button>
                            ))}
                          </div>
                      </GlassCard>
                    ))}
                   </div>
                   
                   <div className="flex items-center justify-between pt-12 border-t border-white/5">
                      <button onClick={() => setQuizStarted(false)} className="text-white/20 hover:text-white transition-all text-[10px] font-bold uppercase tracking-[0.2em] px-8 py-4">Terminate Link</button>
                      <button 
                        onClick={submitQuiz} 
                        disabled={Object.keys(userAnswers).length < quizQuestions.length} 
                        className="group relative inline-flex items-center justify-center px-12 py-5 font-bold text-black transition-all duration-200 bg-white rounded-2xl active:scale-95 disabled:opacity-20 shadow-2xl"
                      >
                        <span className="relative z-10 uppercase tracking-widest text-xs">Commit Answers</span>
                      </button>
                   </div>
                   </>
                 )}
              </div>
            )}
          </div>
        );
      case AppTab.HELP:
        return (
          <div className="space-y-8 animate-slide-up">
            <header className="flex justify-between items-center">
               <div>
                 <h1 className="text-4xl font-bold mb-2 text-glow">Help Desk</h1>
                 <p className="text-white/50">Expert AI support & Ticket management.</p>
               </div>
               <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
                  <button onClick={() => setHelpView('new')} className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${helpView === 'new' ? 'bg-white text-black' : 'text-white/40 hover:text-white'}`}>New Ticket</button>
                  <button onClick={() => setHelpView('history')} className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${helpView === 'history' ? 'bg-white text-black' : 'text-white/40 hover:text-white'}`}>My Tickets ({tickets.length})</button>
               </div>
            </header>

            {helpView === 'new' ? (
              <div className="max-w-2xl">
                <GlassCard className="space-y-6 animate-slide-up">
                  <div className="space-y-2">
                    <label className="text-sm text-white/40 uppercase tracking-widest font-bold">Query Category</label>
                    <select 
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none text-white cursor-pointer"
                      value={ticketForm.category}
                      onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
                    >
                      <option className="bg-[#0a0a0c]">Academic Query</option>
                      <option className="bg-[#0a0a0c]">Career Path Advice</option>
                      <option className="bg-[#0a0a0c]">System Glitch</option>
                      <option className="bg-[#0a0a0c]">General Feedback</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-white/40 uppercase tracking-widest font-bold">Your Message</label>
                    <textarea 
                      className="w-full h-40 bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-white/30 transition-all" 
                      placeholder="Explain your doubt in detail..." 
                      value={ticketForm.message}
                      onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
                    />
                  </div>
                  <button 
                    onClick={submitTicket}
                    disabled={!ticketForm.message.trim()}
                    className="w-full bg-blue-600 py-4 rounded-xl font-bold hover:bg-blue-500 active:scale-95 transition-all shadow-xl shadow-blue-900/20 disabled:opacity-30"
                  >
                    Submit Ticket
                  </button>
                </GlassCard>
              </div>
            ) : (
              <div className="space-y-4 animate-slide-up">
                {tickets.length === 0 ? (
                  <div className="py-20 text-center opacity-30">No tickets submitted yet.</div>
                ) : (
                  tickets.map(ticket => (
                    <GlassCard key={ticket.id} className="flex justify-between items-center group">
                      <div>
                        <div className="flex items-center space-x-3 mb-1">
                          <span className="text-blue-400 font-mono text-xs">{ticket.id}</span>
                          <span className="text-white font-bold">{ticket.category}</span>
                        </div>
                        <p className="text-sm text-white/50 truncate max-w-lg">{ticket.message}</p>
                        <p className="text-[10px] text-white/20 mt-2 uppercase tracking-widest">{ticket.timestamp}</p>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${ticket.status === 'open' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' : 'bg-green-500/10 text-green-400 border border-green-500/20'}`}>
                          {ticket.status}
                        </span>
                        <button className="mt-4 text-xs text-white/20 group-hover:text-blue-400 transition-all font-bold uppercase tracking-widest">View Details →</button>
                      </div>
                    </GlassCard>
                  ))
                )}
              </div>
            )}
          </div>
        );
      case AppTab.COMMUNITY:
        return (
          <div className="space-y-8 animate-slide-up">
            <header>
               <h1 className="text-4xl font-bold mb-2 text-glow">Communities</h1>
               <p className="text-white/50">Engage in discussions and share knowledge.</p>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {['Technology', 'Medical', 'Business', 'Design', 'Gov Exams'].map((field, idx) => (
                <GlassCard key={field} className="flex items-center space-x-6 animate-slide-up hover:bg-white/5 active:scale-[0.98]" style={{animationDelay: `${idx * 0.1}s`}}>
                  <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center text-2xl shadow-lg border border-white/5">
                    {field === 'Technology' ? '💻' : field === 'Medical' ? '🩺' : field === 'Business' ? '💼' : field === 'Design' ? '🎨' : '📝'}
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-bold">{field} Hub</h3>
                    <p className="text-sm text-white/40">Real-time collaboration active</p>
                  </div>
                  <button onClick={() => setActiveCommunity(field)} className="bg-white text-black px-6 py-2 rounded-xl font-bold text-sm hover:scale-105 active:scale-90 transition-all">Enter Hub</button>
                </GlassCard>
              ))}
            </div>
          </div>
        );
      default:
        return <div>Coming soon...</div>;
    }
  };

  return (
    <div className="min-h-screen relative">
      <div className="fixed top-8 left-8 z-[100]">
        <button 
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className={`p-4 rounded-2xl shadow-2xl transition-all flex items-center space-x-3 active:scale-90 group ${isMenuOpen ? 'bg-white text-black scale-105' : 'glass text-white hover:bg-white/5'}`}
        >
          {isMenuOpen ? <ICONS.BookOpen /> : <ICONS.BookClosed />}
          <span className="font-bold uppercase tracking-widest text-[10px]">{isMenuOpen ? 'System Open' : 'Menu'}</span>
        </button>
      </div>

      <div className={`fixed inset-0 z-[90] transition-opacity duration-500 ${isMenuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
         <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setIsMenuOpen(false)} />
         <div className={`absolute top-0 left-0 h-screen w-80 glass border-r border-white/10 p-12 flex flex-col transition-transform duration-500 transform ${isMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
            <div className="mb-16 mt-12 flex items-center space-x-3">
               <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-indigo-600 rounded-xl flex items-center justify-center font-bold text-xl">E</div>
               <span className="text-xl font-bold">EduOS AI</span>
            </div>
            <nav className="flex-1 space-y-4">
               <SidebarItem tab={AppTab.OVERVIEW} label="Overview" icon={ICONS.Overview} />
               <SidebarItem tab={AppTab.ROADMAP} label="Roadmap" icon={ICONS.Roadmap} />
               <SidebarItem tab={AppTab.RESOURCES} label="Resources" icon={ICONS.Resources} />
               <SidebarItem tab={AppTab.COMMUNITY} label="Communities" icon={ICONS.Community} />
               <SidebarItem tab={AppTab.QUIZ} label="AI Quizzes" icon={ICONS.Quiz} />
               <SidebarItem tab={AppTab.HELP} label="Help Desk" icon={ICONS.Help} />
            </nav>
            <div className="mt-auto">
               <div onClick={() => setIsProfileModalOpen(true)} className="flex items-center space-x-3 p-4 glass rounded-2xl border-white/5 bg-white/5 cursor-pointer hover:bg-white/10">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-pink-500 to-orange-400 overflow-hidden border border-white/20">
                    {profile.profilePicture && <img src={profile.profilePicture} className="w-full h-full object-cover" alt="" />}
                  </div>
                  <div>
                    <p className="font-bold text-sm truncate max-w-[120px]">{profile.name}</p>
                    <p className="text-[10px] text-white/30 uppercase tracking-widest">Edit Profile</p>
                  </div>
               </div>
            </div>
         </div>
      </div>

      {isProfileModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-6">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => setIsProfileModalOpen(false)} />
            <div className="relative w-full max-w-lg glass rounded-[2.5rem] border border-white/10 p-10 animate-slide-up space-y-8 shadow-2xl overflow-y-auto max-h-[90vh]">
                <h2 className="text-3xl font-bold">Profile Settings</h2>
                <div className="space-y-4">
                    <label className="text-xs font-bold uppercase tracking-widest text-white/40">Profile Picture</label>
                    <div className="flex flex-wrap gap-4 items-center">
                        <div className="relative w-20 h-20 rounded-full border-2 border-blue-500/50 p-1 shadow-2xl overflow-hidden bg-white/5">
                            {profile.profilePicture && <img src={profile.profilePicture} className="w-full h-full object-cover" alt="" />}
                        </div>
                        <div className="flex gap-2">
                            {DEFAULT_AVATARS.map((url, i) => (
                                <button key={i} onClick={() => handleAvatarSelect(url)} className="w-12 h-12 rounded-full overflow-hidden border border-white/10 hover:border-white/40 active:scale-90"><img src={url} className="w-full h-full object-cover" /></button>
                            ))}
                        </div>
                        <button onClick={() => fileInputRef.current?.click()} className="bg-white/5 border border-white/10 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest">Upload</button>
                        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                    </div>
                </div>
                <div className="space-y-4">
                    <label className="text-xs font-bold uppercase tracking-widest text-white/40">My Interests</label>
                    <textarea className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-sm focus:outline-none focus:border-blue-500/50 transition-all h-24" value={editInterests} onChange={(e) => setEditInterests(e.target.value)} />
                </div>
                <div className="flex gap-4">
                    <button onClick={handleUpdateInterests} className="flex-1 bg-white text-black py-4 rounded-2xl font-bold shadow-xl">Save & Sync</button>
                    <button onClick={() => setIsProfileModalOpen(false)} className="px-8 bg-white/5 border border-white/10 rounded-2xl font-bold">Cancel</button>
                </div>
            </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto p-12 pt-32 pb-40">
        <div key={activeTab + (activeCommunity || '')} className="tab-transition-enter">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};
