
import React, { useState, useEffect } from 'react';
import { Onboarding } from './components/Onboarding';
import { Dashboard } from './components/Dashboard';
import { AITutor } from './components/AITutor';
import { UserProfile } from './types';

const App: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem('eduos_profile');
    if (saved) {
      setProfile(JSON.parse(saved));
    }
    setIsInitializing(false);
  }, []);

  const handleUpdateProfile = (newProfile: UserProfile) => {
    setProfile(newProfile);
    localStorage.setItem('eduos_profile', JSON.stringify(newProfile));
  };

  if (isInitializing) {
    return (
      <div className="h-screen w-screen flex items-center justify-center">
        <div className="text-2xl font-light tracking-widest animate-pulse">EDUOS AI</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {!profile ? (
        <div className="animate-in fade-in duration-1000">
           <Onboarding onComplete={handleUpdateProfile} />
        </div>
      ) : (
        <div className="animate-in fade-in zoom-in-95 duration-700">
           <Dashboard profile={profile} onUpdateProfile={handleUpdateProfile} />
           <AITutor />
        </div>
      )}
      
      {/* Background Orbs */}
      <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/10 rounded-full blur-[120px] -z-10 animate-pulse" />
      <div className="fixed bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/10 rounded-full blur-[150px] -z-10" />
    </div>
  );
};

export default App;
