
import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, ChatMode } from '../types';
import { getQuickResponse, getSmartResponse, getThinkingResponse, getSearchResponse, analyzeImage } from '../services/geminiService';
import { ArrowUp, Zap, Brain, Search, Image as ImageIcon, Loader2, Sparkles, MoreHorizontal } from 'lucide-react';

interface ChatAssistantProps {
  onInteraction?: () => void;
}

const ChatAssistant: React.FC<ChatAssistantProps> = ({ onInteraction }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'model', text: 'Hello! I am your AuraLife AI assistant. How can I help you achieve balance today?' }
  ]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<ChatMode>(ChatMode.SMART);
  const [loading, setLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{base64: string, mimeType: string} | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        // Remove data URL prefix
        const base64 = base64String.split(',')[1];
        setSelectedImage({
          base64,
          mimeType: file.type
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSend = async () => {
    if ((!input.trim() && !selectedImage) || loading) return;

    // Track interaction
    if (onInteraction) onInteraction();

    const userMsg: ChatMessage = { role: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      let responseText = '';
      let groundingUrls: string[] | undefined;

      if (selectedImage) {
        // Logic for Image Analysis
        responseText = await analyzeImage(selectedImage.base64, selectedImage.mimeType, input || "Analyze this image in the context of health and wellness.");
        setSelectedImage(null);
      } else {
        // Logic for Text Models
        switch (mode) {
          case ChatMode.FAST:
            responseText = await getQuickResponse(input);
            break;
          case ChatMode.DEEP_THINK:
            responseText = await getThinkingResponse(input);
            break;
          case ChatMode.RESEARCH:
            const searchResult = await getSearchResponse(input);
            responseText = searchResult.text;
            groundingUrls = searchResult.urls;
            break;
          case ChatMode.SMART:
          default:
            responseText = await getSmartResponse(input);
            break;
        }
      }

      setMessages(prev => [...prev, { role: 'model', text: responseText, groundingUrls }]);

    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'model', text: "I apologize, but I encountered an error processing your request." }]);
    } finally {
      setLoading(false);
    }
  };

  const ModeButton = ({ m, icon: Icon, label }: any) => (
    <button 
        onClick={() => setMode(m)} 
        className={`group relative px-3 py-2 rounded-lg transition-all duration-300 flex items-center gap-2 text-xs font-bold ${
            mode === m 
            ? 'bg-white text-aura-primary shadow-md scale-105' 
            : 'text-blue-100 hover:bg-white/10 hover:text-white'
        }`}
        title={label}
    >
        <Icon size={14} className={m === ChatMode.DEEP_THINK && mode === m ? 'animate-pulse' : ''} />
        <span className="hidden md:inline">{label}</span>
        {mode === m && <span className="md:hidden absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-white rounded-full"></span>}
    </button>
  );

  return (
    <div className="flex flex-col h-[650px] bg-white rounded-3xl shadow-2xl border border-white/50 overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-aura-primary to-blue-600 p-5 flex justify-between items-center">
        <div className="flex items-center gap-3 text-white">
          <div className="p-2 bg-white/10 rounded-lg backdrop-blur-sm">
             <Sparkles className="w-5 h-5" />
          </div>
          <div>
             <h2 className="font-heading font-bold text-lg leading-tight">Aura Chat</h2>
             <p className="text-xs text-blue-100 opacity-80 font-medium">AI Health Assistant</p>
          </div>
        </div>
        <div className="flex gap-1 bg-blue-800/30 p-1 rounded-xl backdrop-blur-md border border-white/10">
          <ModeButton m={ChatMode.FAST} icon={Zap} label="Fast" />
          <ModeButton m={ChatMode.SMART} icon={Brain} label="Smart" />
          <ModeButton m={ChatMode.DEEP_THINK} icon={Brain} label="Deep Think" />
          <ModeButton m={ChatMode.RESEARCH} icon={Search} label="Research" />
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/50 scroll-smooth">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in-up`}>
            <div className={`max-w-[80%] p-5 rounded-3xl shadow-sm text-sm md:text-base leading-relaxed ${
              msg.role === 'user' 
                ? 'bg-gradient-to-br from-aura-primary to-blue-600 text-white rounded-br-none shadow-blue-200' 
                : 'bg-white border border-gray-100 text-gray-700 rounded-bl-none'
            }`}>
               <p className="whitespace-pre-wrap">{msg.text}</p>
               {msg.groundingUrls && msg.groundingUrls.length > 0 && (
                 <div className="mt-4 pt-3 border-t border-gray-200/50">
                   <p className="text-xs font-bold text-gray-500 mb-2 flex items-center gap-1"><Search size={12}/> Sources identified:</p>
                   <ul className="space-y-1.5">
                     {msg.groundingUrls.map((url, i) => (
                       <li key={i}>
                         <a href={url} target="_blank" rel="noreferrer" className="text-xs bg-gray-100 hover:bg-blue-50 text-blue-600 px-2 py-1 rounded-md truncate block max-w-full transition-colors">
                           {new URL(url).hostname}
                         </a>
                       </li>
                     ))}
                   </ul>
                 </div>
               )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start animate-fade-in-up">
            <div className="bg-white p-4 rounded-3xl rounded-bl-none border border-gray-100 shadow-sm flex items-center gap-3">
              <div className="relative">
                 <Loader2 className="w-5 h-5 animate-spin text-aura-primary" />
                 <div className="absolute inset-0 bg-aura-primary blur-lg opacity-20 animate-pulse"></div>
              </div>
              <span className="text-sm text-gray-500 font-medium">
                {mode === ChatMode.DEEP_THINK ? 'Thinking deeply...' : 'Aura is processing...'}
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-5 bg-white border-t border-gray-100">
        {selectedImage && (
          <div className="flex items-center gap-3 mb-3 p-3 bg-blue-50 border border-blue-100 rounded-xl text-sm animate-fade-in-up">
             <div className="p-2 bg-white rounded-lg text-blue-600"><ImageIcon size={16} /></div>
             <span className="font-medium text-blue-800">Image attached</span>
             <button onClick={() => setSelectedImage(null)} className="ml-auto p-1 hover:bg-blue-100 rounded-full text-blue-500 font-bold transition-colors">
                 <span className="sr-only">Remove</span>
                 ×
             </button>
          </div>
        )}
        <div className="flex gap-3 items-center">
          <input 
            type="file" 
            accept="image/*" 
            className="hidden" 
            ref={fileInputRef}
            onChange={handleImageSelect}
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="p-3 text-gray-400 hover:text-aura-primary hover:bg-blue-50 rounded-full transition-all active:scale-90"
            title="Upload Image"
          >
            <ImageIcon size={22} />
          </button>
          <div className="flex-1 relative">
            <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder={mode === ChatMode.DEEP_THINK ? "Ask a complex question..." : "Type your message..."}
                className="w-full p-4 pr-12 bg-gray-50 border-none rounded-full focus:ring-2 focus:ring-aura-secondary focus:bg-white transition-all text-gray-800 placeholder:text-gray-400 shadow-inner"
            />
          </div>
          <button 
            onClick={handleSend}
            disabled={loading || (!input && !selectedImage)}
            className="p-4 bg-gradient-to-r from-aura-primary to-blue-600 text-white rounded-full hover:shadow-lg hover:shadow-blue-200 disabled:opacity-50 disabled:shadow-none transition-all active:scale-95 transform hover:-translate-y-0.5"
          >
            <ArrowUp size={20} strokeWidth={3} />
          </button>
        </div>
        <div className="text-center mt-3">
           <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest">Powered by Gemini AI</p>
        </div>
      </div>
    </div>
  );
};

export default ChatAssistant;
