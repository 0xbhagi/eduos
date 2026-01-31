
import React, { useState, useEffect } from 'react';
import { GlassCard } from './GlassCard';
import { UserProfile } from '../types';

interface OnboardingProps {
  onComplete: (profile: UserProfile) => void;
}

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const [isDeploying, setIsDeploying] = useState(false);
  const [profile, setProfile] = useState<Partial<UserProfile>>({
    interests: [],
    strengths: [],
    weaknesses: [],
    learningStyle: 'mixed',
    studyTime: 2
  });

  const nextStep = () => {
    if (step === 7) {
        startDeployment();
    } else {
        setStep(s => s + 1);
    }
  };
  
  const prevStep = () => setStep(s => Math.max(1, s - 1));

  const updateProfile = (updates: Partial<UserProfile>) => {
    setProfile(p => ({ ...p, ...updates }));
  };

  const startDeployment = () => {
    setIsDeploying(true);
    setTimeout(() => {
      onComplete(profile as UserProfile);
    }, 3500);
  };

  const StepHeader = ({ title, subtitle }: { title: string, subtitle?: string }) => (
    <div className="mb-10 text-center space-y-3">
      <h2 className="text-4xl font-bold tracking-tight text-white text-glow">{title}</h2>
      {subtitle && <p className="text-white/40 text-lg font-light">{subtitle}</p>}
    </div>
  );

  const renderStep = () => {
    if (isDeploying) {
        return (
            <div className="flex flex-col items-center justify-center space-y-12 py-10 animate-scale-in">
                <div className="relative w-32 h-32">
                    <div className="absolute inset-0 border-4 border-blue-500/20 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-t-blue-500 rounded-full animate-spin"></div>
                    <div className="absolute inset-4 border-4 border-indigo-500/30 rounded-full animate-[spin_2s_linear_infinite_reverse]"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-xs font-bold text-blue-400 animate-pulse">BOOTING</span>
                    </div>
                </div>
                <div className="text-center space-y-4">
                    <h2 className="text-4xl font-bold tracking-tighter text-glow-blue">EduOS AI</h2>
                    <p className="text-white/30 font-mono text-sm tracking-widest uppercase">Initializing Neural Pathways...</p>
                    <div className="flex space-x-2 justify-center">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className={`w-1 h-1 bg-blue-500 rounded-full animate-bounce`} style={{ animationDelay: `${i * 0.2}s` }}></div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    switch (step) {
      case 1:
        return (
          <div className="space-y-8 animate-slide-up">
            <StepHeader title="Identify Yourself" subtitle="Every great journey begins with a name." />
            <div className="space-y-6">
              <div className="group relative">
                <input 
                  type="text" 
                  placeholder="Full Name" 
                  autoFocus
                  className="w-full bg-white/5 border border-white/10 rounded-[2rem] px-8 py-5 text-xl transition-all focus:outline-none focus:border-blue-500/50 focus:bg-white/10 placeholder:opacity-50"
                  value={profile.name || ''}
                  onChange={e => updateProfile({ name: e.target.value })}
                />
              </div>
              <div className="group relative">
                <input 
                  type="number" 
                  placeholder="Age" 
                  className="w-full bg-white/5 border border-white/10 rounded-[2rem] px-8 py-5 text-xl transition-all focus:outline-none focus:border-blue-500/50 focus:bg-white/10 placeholder:opacity-50"
                  value={profile.age || ''}
                  onChange={e => updateProfile({ age: parseInt(e.target.value) })}
                />
              </div>
            </div>
          </div>
        );
      case 2:
        return (
          <div className="space-y-8 animate-slide-up">
            <StepHeader title="Current Rank" subtitle="Where are you in your academic timeline?" />
            <div className="grid grid-cols-2 gap-4">
              {['Class 9', 'Class 10', 'Class 11', 'Class 12', 'College', 'Self-taught'].map((lvl, i) => (
                <button 
                  key={lvl}
                  style={{ animationDelay: `${i * 0.1}s` }}
                  onClick={() => updateProfile({ educationLevel: lvl })}
                  className={`px-6 py-6 rounded-[2rem] border-2 transition-all duration-300 text-lg font-medium animate-slide-up onboarding-btn-glow ${profile.educationLevel === lvl ? 'bg-blue-600/20 border-blue-500 text-white shadow-lg shadow-blue-500/20 scale-105' : 'bg-white/5 border-white/5 hover:border-white/20 hover:bg-white/10'}`}
                >
                  <div className="flex flex-col items-center space-y-2">
                    <span className="opacity-80">{lvl}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      case 3:
        return (
          <div className="space-y-8 animate-slide-up">
            <StepHeader title="The Grand Goal" subtitle="Describe the person you want to become." />
            <textarea 
              placeholder="E.g., I want to build world-changing apps as a Software Architect, or heal people as a Neurosurgeon..." 
              className="w-full h-48 bg-white/5 border border-white/10 rounded-[2.5rem] px-8 py-6 text-lg transition-all focus:outline-none focus:border-blue-500/50 focus:bg-white/10 resize-none leading-relaxed"
              value={profile.careerGoal || ''}
              onChange={e => updateProfile({ careerGoal: e.target.value })}
            />
          </div>
        );
      case 4:
        return (
          <div className="space-y-8 animate-slide-up">
            <StepHeader title="Soul Print" subtitle="List your core interests and strengths." />
            <div className="space-y-6">
                <input 
                  type="text" 
                  placeholder="Coding, Physics, Art, Leadership..." 
                  className="w-full bg-white/5 border border-white/10 rounded-[2rem] px-8 py-6 text-xl transition-all focus:outline-none focus:border-blue-500/50 focus:bg-white/10"
                  onChange={e => updateProfile({ interests: e.target.value.split(',').map(s => s.trim()) })}
                />
                <div className="flex flex-wrap gap-2 px-2">
                    {(profile.interests || []).map((interest, i) => (
                        <span key={i} className="bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs px-4 py-2 rounded-full animate-scale-in">
                            #{interest}
                        </span>
                    ))}
                </div>
            </div>
          </div>
        );
      case 5:
        return (
          <div className="space-y-8 animate-slide-up">
            <StepHeader title="Daily Ignition" subtitle="How many hours will you dedicate today?" />
            <div className="flex flex-col items-center space-y-12 py-10">
               <div className="relative">
                 <div className="absolute -inset-10 bg-blue-500/20 blur-[60px] rounded-full animate-pulse"></div>
                 <span className="text-8xl font-black text-white relative text-glow-blue">{profile.studyTime}h</span>
               </div>
               <div className="w-full space-y-4">
                  <input 
                    type="range" min="1" max="12" step="1" 
                    className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-blue-500"
                    value={profile.studyTime || 2}
                    onChange={e => updateProfile({ studyTime: parseInt(e.target.value) })}
                  />
                  <div className="flex justify-between text-[10px] font-bold tracking-widest text-white/20 uppercase px-2">
                      <span>Light</span>
                      <span>Focused</span>
                      <span>Intense</span>
                  </div>
               </div>
            </div>
          </div>
        );
       case 6:
        return (
          <div className="space-y-8 animate-slide-up">
            <StepHeader title="Modality" subtitle="How do you consume knowledge best?" />
            <div className="grid grid-cols-1 gap-4">
              {['video', 'text', 'mixed'].map((style, i) => (
                <button 
                  key={style}
                  onClick={() => updateProfile({ learningStyle: style as any })}
                  className={`group px-8 py-6 rounded-[2rem] border-2 transition-all duration-500 capitalize text-xl font-medium flex items-center justify-between ${profile.learningStyle === style ? 'bg-blue-600/20 border-blue-500 text-white shadow-xl shadow-blue-500/10' : 'bg-white/5 border-white/5 hover:border-white/20'}`}
                >
                  <span>{style}</span>
                  <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all ${profile.learningStyle === style ? 'border-blue-500 bg-blue-500 text-white' : 'border-white/10'}`}>
                    {profile.learningStyle === style && (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M5 13l4 4L19 7" /></svg>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      case 7:
        return (
          <div className="text-center space-y-10 py-10 animate-slide-up">
            <div className="relative inline-block">
                <div className="absolute -inset-10 bg-blue-500/30 blur-[60px] rounded-full animate-pulse"></div>
                <div className="w-24 h-24 bg-gradient-to-br from-blue-400 to-indigo-600 rounded-[2rem] flex items-center justify-center mx-auto shadow-2xl relative">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                </div>
            </div>
            <div className="space-y-4">
                <h2 className="text-5xl font-bold tracking-tight text-glow">System Ready.</h2>
                <p className="text-white/40 text-lg max-w-sm mx-auto leading-relaxed">Your neural study profile is complete. Click to deploy your personalized EduOS.</p>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-2xl mx-auto mt-24 px-6 pb-20">
      <div className={`mb-12 flex items-center justify-between transition-opacity duration-500 ${isDeploying ? 'opacity-0' : 'opacity-100'}`}>
         <span className="text-white/20 font-mono text-[10px] uppercase tracking-[0.2em]">Profile Progress — Step 0{step}</span>
         <div className="flex-1 mx-8 h-1 bg-white/5 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 shadow-[0_0_15px_rgba(59,130,246,0.5)] transition-all duration-700 ease-out"
              style={{ width: `${(step / 7) * 100}%` }}
            />
         </div>
         <span className="text-blue-500 font-mono text-[10px]">{Math.round((step / 7) * 100)}%</span>
      </div>
      
      <GlassCard className={`p-12 relative overflow-hidden transition-all duration-700 ${isDeploying ? 'border-none bg-transparent shadow-none scale-110' : 'shadow-blue-500/5'}`}>
        <div className="min-h-[400px] flex flex-col justify-center">
          {renderStep()}
        </div>
        
        {!isDeploying && (
            <div className="mt-16 flex items-center justify-between">
            {step > 1 ? (
                <button 
                onClick={prevStep}
                className="px-8 py-4 text-white/30 hover:text-white transition-all text-sm font-bold uppercase tracking-widest active:scale-95"
                >
                ← Back
                </button>
            ) : <div />}
            <button 
                onClick={nextStep}
                disabled={step === 1 && !profile.name}
                className="group relative inline-flex items-center justify-center px-12 py-5 font-bold text-black transition-all duration-200 bg-white font-pj rounded-[2rem] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-900 active:scale-95 disabled:opacity-20 shadow-xl"
            >
                <span className="relative z-10 uppercase tracking-widest text-xs">
                    {step === 7 ? 'Deploy EduOS' : 'Sync Profile →'}
                </span>
            </button>
            </div>
        )}
      </GlassCard>
    </div>
  );
};
