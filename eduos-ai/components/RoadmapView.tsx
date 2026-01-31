
import React, { useState } from 'react';
import { GlassCard } from './GlassCard';
import { RoadmapStep, Resource } from '../types';
import { getResourcesForStep } from '../services/geminiService';

interface RoadmapViewProps {
  roadmap: RoadmapStep[];
  educationLevel: string;
}

export const RoadmapView: React.FC<RoadmapViewProps> = ({ roadmap, educationLevel }) => {
  const [activeStepResources, setActiveStepResources] = useState<Record<string, Resource[]>>({});
  const [loadingStepId, setLoadingStepId] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(new Set());

  const fetchStepResources = async (stepId: string, title: string) => {
    if (activeStepResources[stepId]) return;
    setLoadingStepId(stepId);
    try {
      const resources = await getResourcesForStep(title, educationLevel);
      setActiveStepResources(prev => ({ ...prev, [stepId]: resources }));
    } catch (err) {
      console.error("Failed to fetch resources for step:", err);
    } finally {
      setLoadingStepId(null);
    }
  };

  const toggleComplete = (id: string) => {
    setCompletedSteps(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const sections = {
    short: roadmap.filter(s => s.type === 'short'),
    mid: roadmap.filter(s => s.type === 'mid'),
    long: roadmap.filter(s => s.type === 'long'),
  };

  return (
    <div className="space-y-12 pb-20">
      <header className="mb-8">
        <h1 className="text-4xl font-bold mb-2">My Growth Journey</h1>
        <p className="text-white/50">Your dynamic path from current syllabus to career mastery with AI-powered video resources.</p>
      </header>

      {(['short', 'mid', 'long'] as const).map(type => (
        <section key={type} className="space-y-6">
          <div className="flex items-center space-x-4">
            <div className="h-px flex-1 bg-white/10" />
            <h3 className="text-sm font-bold uppercase tracking-widest text-white/40">
              {type === 'short' ? 'Current Focus' : type === 'mid' ? 'Medium Term Skills' : 'Career Readiness'}
            </h3>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sections[type].map((step, idx) => {
              const resources = activeStepResources[step.id] || [];
              const videos = resources.filter(r => r.type === 'video');
              const isCompleted = completedSteps.has(step.id);

              return (
                <GlassCard 
                  key={step.id} 
                  className={`group flex flex-col h-full relative transition-all duration-500 overflow-hidden ${isCompleted ? 'border-green-500/30 bg-green-500/5 shadow-green-500/5' : ''}`}
                >
                  {isCompleted && (
                    <div className="absolute top-4 right-4 animate-[bounce_0.5s_ease-out] z-10">
                      <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center shadow-lg shadow-green-500/40">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-between items-start mb-4">
                    <span className="text-blue-400 font-mono text-xs">PHASE {idx + 1}</span>
                    <span className={`bg-white/10 px-3 py-1 rounded-full text-[10px] font-bold uppercase transition-colors ${isCompleted ? 'bg-green-500/20 text-green-400' : ''}`}>
                      {step.duration}
                    </span>
                  </div>
                  <h4 className={`text-xl font-bold mb-2 transition-all ${isCompleted ? 'text-green-300 opacity-60' : 'group-hover:text-blue-300'}`}>{step.title}</h4>
                  <p className={`text-sm leading-relaxed mb-6 transition-all ${isCompleted ? 'text-white/30 italic' : 'text-white/50'}`}>{step.description}</p>
                  
                  <div className="mt-auto space-y-4">
                    <div className="border-t border-white/5 pt-4">
                      {videos.length > 0 ? (
                        <div className="space-y-2">
                          <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-2">Suggested Videos</p>
                          {videos.map(vid => (
                            <a key={vid.id} href={vid.url} target="_blank" rel="noopener noreferrer" className={`flex items-center space-x-2 text-xs transition-colors p-2 rounded-lg bg-white/5 border border-white/10 hover:border-blue-500/30 ${isCompleted ? 'opacity-40 grayscale' : 'text-blue-400'}`}>
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /></svg>
                              <span className="truncate">{vid.title}</span>
                            </a>
                          ))}
                        </div>
                      ) : (
                        <button onClick={() => fetchStepResources(step.id, step.title)} disabled={loadingStepId === step.id || isCompleted} className="w-full py-2 rounded-xl text-xs font-bold uppercase tracking-widest bg-white/5 border border-white/10 hover:bg-white/10 transition-all flex items-center justify-center space-x-2 disabled:opacity-20">
                          {loadingStepId === step.id ? <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <span>AI Resources</span>}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center space-x-3 pt-2">
                       <button 
                        onClick={() => toggleComplete(step.id)}
                        className={`flex-1 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all border ${isCompleted ? 'bg-green-500 border-green-400 text-white' : 'bg-white/5 border-white/10 text-white/40 hover:text-white hover:border-white/30'}`}
                       >
                         {isCompleted ? 'Step Mastered' : 'Mark Complete'}
                       </button>
                    </div>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
