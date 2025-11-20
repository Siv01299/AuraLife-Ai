import React, { useEffect, useRef, useState } from 'react';
import { connectLiveSession, createBlob } from '../services/geminiService';
import { Mic, MicOff, Activity, Volume2 } from 'lucide-react';
import { Modality } from '@google/genai';

const LiveVoiceCoach: React.FC = () => {
  const [connected, setConnected] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('Ready to connect');

  // Refs for Audio Context and Session
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startSession = async () => {
    setError(null);
    setStatus('Initializing audio...');
    
    try {
      // 1. Setup Audio Contexts
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      // 2. Get Media Stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // 3. Connect to Live API
      setStatus('Connecting to Aura Live...');
      
      sessionPromiseRef.current = connectLiveSession({
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
        },
        systemInstruction: 'You are a calm, supportive, and knowledgeable health coach named Aura. Provide brief, encouraging advice on wellness, mindfulness, and healthy living. Keep responses conversational and warm.',
      }, {
        onopen: () => {
            setConnected(true);
            setStatus('Listening...');
            setupAudioProcessing(stream);
        },
        onmessage: async (message: any) => {
             // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current) {
                setStatus('Aura is speaking...');
                setIsSpeaking(true);
                playAudioChunk(base64Audio);
            }

            const interrupted = message.serverContent?.interrupted;
            if (interrupted) {
                stopAudioPlayback();
                setStatus('Listening...');
                setIsSpeaking(false);
            }
            
            if (message.serverContent?.turnComplete) {
                setStatus('Listening...');
                setIsSpeaking(false);
            }
        },
        onclose: () => {
            setConnected(false);
            setStatus('Disconnected');
        },
        onerror: (e) => {
            console.error(e);
            setError('Connection error');
            disconnect();
        }
      });

    } catch (err) {
      console.error(err);
      setError('Failed to access microphone or connect.');
      setStatus('Error');
    }
  };

  const setupAudioProcessing = (stream: MediaStream) => {
    if (!inputAudioContextRef.current) return;

    const source = inputAudioContextRef.current.createMediaStreamSource(stream);
    const scriptProcessor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);

    scriptProcessor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      const pcmBlob = createBlob(inputData);
      
      if (sessionPromiseRef.current) {
        sessionPromiseRef.current.then(session => {
            session.sendRealtimeInput({ media: pcmBlob });
        });
      }
    };

    source.connect(scriptProcessor);
    scriptProcessor.connect(inputAudioContextRef.current.destination);
  };

  const decode = (base64: string) => {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }

  const decodeAudioData = async (data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> => {
      const dataInt16 = new Int16Array(data.buffer);
      const frameCount = dataInt16.length / numChannels;
      const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

      for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < frameCount; i++) {
          channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
        }
      }
      return buffer;
  }

  const playAudioChunk = async (base64Audio: string) => {
    if (!outputAudioContextRef.current) return;
    const ctx = outputAudioContextRef.current;

    const audioBuffer = await decodeAudioData(
        decode(base64Audio),
        ctx,
        24000,
        1
    );

    nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
    
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    
    source.addEventListener('ended', () => {
        sourcesRef.current.delete(source);
    });
    
    source.start(nextStartTimeRef.current);
    nextStartTimeRef.current += audioBuffer.duration;
    sourcesRef.current.add(source);
  };

  const stopAudioPlayback = () => {
      sourcesRef.current.forEach(source => source.stop());
      sourcesRef.current.clear();
      nextStartTimeRef.current = 0;
  };

  const disconnect = () => {
    if (sessionPromiseRef.current) {
        sessionPromiseRef.current.then(session => session.close());
    }
    
    if (inputAudioContextRef.current) inputAudioContextRef.current.close();
    if (outputAudioContextRef.current) outputAudioContextRef.current.close();
    
    if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
    }

    setConnected(false);
    setStatus('Disconnected');
    setIsSpeaking(false);
    sessionPromiseRef.current = null;
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
        disconnect();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="w-full max-w-md mx-auto bg-white rounded-2xl shadow-lg overflow-hidden border border-aura-secondary">
      <div className="p-8 flex flex-col items-center justify-center space-y-6 bg-gradient-to-b from-aura-light to-white">
        <div className="relative">
            <div className={`w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 ${connected ? 'bg-aura-primary shadow-lg shadow-aura-primary/40' : 'bg-gray-200'}`}>
                {connected ? (
                    <div className="relative">
                         <Volume2 className={`w-10 h-10 text-white ${isSpeaking ? 'animate-pulse' : ''}`} />
                         {isSpeaking && (
                            <span className="absolute -top-1 -right-1 w-3 h-3 bg-aura-accent rounded-full animate-ping"></span>
                         )}
                    </div>
                ) : (
                    <MicOff className="w-10 h-10 text-gray-400" />
                )}
            </div>
            {connected && (
                <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 bg-white px-2 py-0.5 rounded-full text-xs font-bold text-aura-primary shadow-sm flex items-center gap-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    LIVE
                </div>
            )}
        </div>

        <div className="text-center space-y-2">
            <h3 className="font-heading font-bold text-xl text-gray-800">Aura Voice Coach</h3>
            <p className={`text-sm font-medium ${error ? 'text-red-500' : 'text-gray-500'}`}>
                {error || status}
            </p>
        </div>

        {!connected ? (
            <button 
                onClick={startSession}
                className="w-full py-3 bg-aura-primary text-white rounded-full font-semibold hover:bg-aura-dark transition-colors flex items-center justify-center gap-2 shadow-md"
            >
                <Mic size={20} /> Start Conversation
            </button>
        ) : (
            <button 
                onClick={disconnect}
                className="w-full py-3 bg-red-50 text-red-600 border border-red-200 rounded-full font-semibold hover:bg-red-100 transition-colors flex items-center justify-center gap-2"
            >
                <MicOff size={20} /> End Session
            </button>
        )}
        
        <div className="text-xs text-center text-gray-400 max-w-xs">
            Powered by Gemini 2.5 Live API. Talk naturally about your health goals.
        </div>
      </div>
      
      {/* Hidden elements for stream capture if needed */}
      <video ref={videoRef} className="hidden" autoPlay playsInline muted></video>
      <canvas ref={canvasRef} className="hidden"></canvas>
    </div>
  );
};

export default LiveVoiceCoach;
