
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { GlassCard } from './GlassCard';
import { decode, encode, decodeAudioData } from '../services/geminiService';

interface Message {
  role: 'ai' | 'user';
  text: string;
  groundingLinks?: { title: string; uri: string }[];
}

export const AITutor: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'ai', text: 'Hi! I am your EduOS AI Tutor. Need help with a concept, career advice, or just feeling unmotivated?' }
  ]);
  const [inputText, setInputText] = useState('');
  const [transcription, setTranscription] = useState({ user: '', ai: '' });
  
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sessionRef = useRef<any>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const micStreamRef = useRef<MediaStream | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, transcription, isThinking]);

  const toggleOpen = () => {
    if (isLiveActive) stopLiveSession();
    setIsOpen(!isOpen);
  };

  const parseContent = (text: string) => {
    // Basic markdown parsing for code blocks and snippets
    const parts = text.split(/(```[\s\S]*?```)/g);
    return parts.map((part, i) => {
      if (part.startsWith('```')) {
        const code = part.replace(/```(\w+)?\n?/, '').replace(/```$/, '');
        return (
          <pre key={i} className="bg-black/60 p-4 rounded-xl my-2 overflow-x-auto text-[13px] font-mono border border-white/10 shadow-inner">
            <code className="text-blue-300">{code}</code>
          </pre>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  const handleSend = async () => {
    if (!inputText.trim()) return;
    
    const userMsg = inputText;
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setInputText('');
    setIsThinking(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
      // Determine if search is likely needed or use gemini-3-pro-preview for complex reasoning
      const useSearch = userMsg.toLowerCase().includes('what is') || userMsg.toLowerCase().includes('latest') || userMsg.toLowerCase().includes('current');
      
      const response = await ai.models.generateContent({
        model: useSearch ? 'gemini-3-flash-preview' : 'gemini-3-pro-preview',
        contents: userMsg,
        config: {
          systemInstruction: "You are a brilliant AI tutor. Provide deep insights, helpful code snippets if relevant, and facts. Use Google Search for up-to-date info. Use Markdown.",
          tools: useSearch ? [{ googleSearch: {} }] : []
        }
      });
      
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      const links = groundingChunks?.map((chunk: any) => ({
        title: chunk.web?.title || 'Source',
        uri: chunk.web?.uri || ''
      })).filter((l: any) => l.uri) || [];

      setMessages(prev => [...prev, { 
        role: 'ai', 
        text: response.text || "I've analyzed your query but hit a roadblock. Can we try again?",
        groundingLinks: links
      }]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { role: 'ai', text: "Error syncing with core... please try again." }]);
    } finally {
      setIsThinking(false);
    }
  };

  const stopLiveSession = () => {
    if (sessionRef.current) { sessionRef.current.close(); sessionRef.current = null; }
    if (micStreamRef.current) { micStreamRef.current.getTracks().forEach(track => track.stop()); micStreamRef.current = null; }
    sourcesRef.current.forEach(source => source.stop());
    sourcesRef.current.clear();
    setIsLiveActive(false);
    setTranscription({ user: '', ai: '' });
  };

  const startLiveSession = async () => {
    if (isLiveActive) { stopLiveSession(); return; }
    setIsLiveActive(true);
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
    if (!inputAudioContextRef.current) inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    if (!outputAudioContextRef.current) outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
            const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) int16[i] = inputData[i] * 32768;
              const base64 = encode(new Uint8Array(int16.buffer));
              sessionPromise.then(s => s.sendRealtimeInput({ media: { data: base64, mimeType: 'audio/pcm;rate=16000' } }));
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current!.destination);
          },
          onmessage: async (m: LiveServerMessage) => {
            const audioData = m.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData) {
              const buffer = await decodeAudioData(decode(audioData), outputAudioContextRef.current!, 24000, 1);
              const source = outputAudioContextRef.current!.createBufferSource();
              source.buffer = buffer;
              source.connect(outputAudioContextRef.current!.destination);
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContextRef.current!.currentTime);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
              source.onended = () => sourcesRef.current.delete(source);
            }
            if (m.serverContent?.interrupted) { sourcesRef.current.forEach(s => s.stop()); sourcesRef.current.clear(); nextStartTimeRef.current = 0; }
            if (m.serverContent?.inputTranscription) setTranscription(p => ({ ...p, user: p.user + m.serverContent!.inputTranscription!.text }));
            if (m.serverContent?.outputTranscription) setTranscription(p => ({ ...p, ai: p.ai + m.serverContent!.outputTranscription!.text }));
            if (m.serverContent?.turnComplete) {
              if (transcription.user || transcription.ai) {
                setMessages(prev => [
                  ...prev,
                  ...(transcription.user ? [{ role: 'user' as const, text: transcription.user }] : []),
                  ...(transcription.ai ? [{ role: 'ai' as const, text: transcription.ai }] : [])
                ]);
              }
              setTranscription({ user: '', ai: '' });
            }
          },
          onerror: (e) => { console.error(e); stopLiveSession(); },
          onclose: () => setIsLiveActive(false),
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: "You are the EduOS voice assistant. Be human-like and concise."
        }
      });
      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error(err);
      stopLiveSession();
    }
  };

  return (
    <>
      <div className="fixed bottom-8 right-8 z-50">
        <button onClick={toggleOpen} className={`w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-all duration-500 hover:scale-110 active:scale-95 ${isLiveActive ? 'bg-red-500 text-white shadow-red-500/50' : 'bg-white text-black hover:shadow-white/20'}`}>
          {isOpen ? <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg> : (
            <div className="relative">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
              {isLiveActive && <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white animate-ping" />}
            </div>
          )}
        </button>
      </div>

      {isOpen && (
        <div className="fixed bottom-28 right-8 w-full max-w-[440px] h-[680px] z-50 animate-in fade-in slide-in-from-bottom-10 duration-500">
          <GlassCard className="h-full flex flex-col p-0 overflow-hidden border-white/20 shadow-2xl">
            <header className="p-6 bg-white/5 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 ${isLiveActive ? 'bg-blue-500 shadow-lg shadow-blue-500/50' : 'bg-white/10'}`}>
                  {isLiveActive ? (
                    <div className="flex space-x-1 items-end h-4">
                      <div className="w-0.5 h-2 bg-white rounded-full animate-bounce" />
                      <div className="w-0.5 h-4 bg-white rounded-full animate-bounce" />
                      <div className="w-0.5 h-3 bg-white rounded-full animate-bounce" />
                    </div>
                  ) : <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" />}
                </div>
                <div>
                  <h3 className="font-bold text-sm">EduOS AI Tutor</h3>
                  <div className="flex items-center space-x-2">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                    <p className="text-[10px] uppercase font-bold tracking-widest text-white/40">{isLiveActive ? 'Voice Mode' : 'Ready to help'}</p>
                  </div>
                </div>
              </div>
            </header>

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth bg-black/10">
              {messages.map((msg, idx) => (
                <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} animate-slide-up`}>
                  <div className={`max-w-[95%] p-4 rounded-2xl text-sm border transition-all ${msg.role === 'user' ? 'bg-blue-600 border-blue-500 shadow-lg' : 'bg-white/5 border-white/10 text-white/90 shadow-sm'}`}>
                    {parseContent(msg.text)}
                  </div>
                  {msg.groundingLinks && msg.groundingLinks.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2 max-w-[90%]">
                      {msg.groundingLinks.map((link, lIdx) => (
                        <a key={lIdx} href={link.uri} target="_blank" rel="noopener noreferrer" className="text-[10px] bg-white/5 border border-white/10 px-2 py-1 rounded-md text-blue-400 hover:bg-white/10 truncate max-w-[150px]">🔗 {link.title}</a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              
              {isThinking && (
                <div className="flex justify-start">
                  <div className="bg-white/5 border border-white/10 p-4 rounded-2xl shadow-inner animate-pulse">
                    <div className="flex space-x-1">
                      <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}

              {isLiveActive && (transcription.user || transcription.ai) && (
                <div className="space-y-4 pt-4 border-t border-white/5">
                  {transcription.user && <div className="flex justify-end opacity-50"><div className="bg-blue-600/20 border border-blue-500/20 p-3 rounded-2xl text-xs italic">{transcription.user}...</div></div>}
                  {transcription.ai && <div className="flex justify-start opacity-50"><div className="bg-white/5 border border-white/10 p-3 rounded-2xl text-xs italic">{transcription.ai}...</div></div>}
                </div>
              )}
            </div>

            <div className="p-6 bg-black/40 border-t border-white/10 space-y-4 backdrop-blur-xl">
              {!isLiveActive && (
                <div className="flex space-x-2">
                  <input type="text" placeholder="Explain a concept..." className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500/30 transition-all text-white" value={inputText} onChange={e => setInputText(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSend()} />
                  <button onClick={handleSend} disabled={!inputText.trim() || isThinking} className="bg-white text-black px-4 rounded-xl hover:bg-white/90 active:scale-95 transition-all shadow-xl disabled:opacity-30 flex items-center justify-center"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg></button>
                </div>
              )}
              <button onClick={startLiveSession} className={`w-full py-4 rounded-xl flex items-center justify-center space-x-3 font-bold text-xs tracking-widest uppercase transition-all duration-500 ${isLiveActive ? 'bg-red-500/20 text-red-400 border border-red-500/40' : 'bg-blue-600 text-white shadow-lg hover:bg-blue-500'}`}>
                {isLiveActive ? <><div className="w-2 h-2 bg-red-400 rounded-full animate-ping" /><span>End Conversation</span></> : <><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg><span>Live Voice Link</span></>}
              </button>
            </div>
          </GlassCard>
        </div>
      )}
    </>
  );
};
