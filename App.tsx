
import React, { useState, useEffect } from 'react';
import { Page, BlogPost, ServiceItem, AppContent, ServiceTool, User } from './types';
import ChatAssistant from './components/ChatAssistant';
import LiveVoiceCoach from './components/LiveVoiceCoach';
import ServicesHub from './components/ServicesHub';
import { generateSpeech, pcmToAudioBuffer } from './services/geminiService';
import { dbService } from './services/dbService';
import { Menu, X, Heart, Activity, Users, ChevronRight, LayoutDashboard, Edit, Save, Volume2, Stethoscope, ScanFace, Utensils, Sparkles, ArrowRight, ArrowLeft, Share2, Lock, LogIn, AlertCircle, User as UserIcon, LogOut, UserPlus, Mail, Key, Shield } from 'lucide-react';

// --- Components ---

const Logo = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#06b6d4" /> {/* Cyan-500 */}
        <stop offset="100%" stopColor="#3b82f6" /> {/* Blue-500 */}
      </linearGradient>
      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="5" result="coloredBlur"/>
        <feMerge>
          <feMergeNode in="coloredBlur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>
    <circle cx="50" cy="50" r="42" stroke="url(#logoGradient)" strokeWidth="7" filter="url(#glow)" />
    <path 
      d="M22 50 H32 L40 30 L55 70 L65 50 H78" 
      stroke="url(#logoGradient)" 
      strokeWidth="7" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
    />
  </svg>
);

// --- Placeholder Data ---
const INITIAL_BLOG_POSTS: BlogPost[] = [
  {
    id: '1',
    title: 'The Role of AI in Modern Nutrition',
    excerpt: 'How artificial intelligence is helping create personalized diet plans that adapt to your metabolic needs.',
    content: 'Full content about AI nutrition...',
    imageUrl: 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=800&q=80',
    category: 'Nutrition',
    date: 'Oct 12, 2023'
  },
  {
    id: '2',
    title: 'Mindfulness Techniques for a Busy Life',
    excerpt: 'Simple 5-minute breathing exercises you can do anywhere to reduce stress and cortisol levels.',
    content: 'Full content about mindfulness...',
    imageUrl: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80',
    category: 'Mental Health',
    date: 'Oct 15, 2023'
  },
  {
    id: '3',
    title: 'Finding Your Fitness Groove',
    excerpt: 'Why consistency matters more than intensity when starting a new workout routine.',
    content: 'Full content about fitness...',
    imageUrl: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80', 
    category: 'Fitness',
    date: 'Oct 20, 2023'
  },
  {
    id: '4',
    title: 'The Science of Sleep',
    excerpt: 'Understanding circadian rhythms and how to optimize your environment for deep, restorative rest.',
    content: 'Full content about sleep science...',
    imageUrl: 'https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=800&q=80', // Updated reliable image
    category: 'Wellness',
    date: 'Oct 25, 2023'
  },
  {
    id: '5',
    title: 'Hydration Hacks',
    excerpt: 'Beyond 8 glasses a day: How electrolytes and timing affect your energy levels and cognitive function.',
    content: 'Full content about hydration...',
    imageUrl: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=800&q=80',
    category: 'Nutrition',
    date: 'Oct 28, 2023'
  },
  {
    id: '6',
    title: 'Digital Detox for Mental Clarity',
    excerpt: 'Reclaiming your attention span by setting healthy boundaries with technology.',
    content: 'Full content about digital detox...',
    imageUrl: 'https://images.unsplash.com/photo-1515378791036-0648a3ef77b2?auto=format&fit=crop&w=800&q=80',
    category: 'Mental Health',
    date: 'Nov 01, 2023'
  }
];

const SERVICES: (ServiceItem & { theme: string })[] = [
  { id: '1', title: 'Symptom Checker', description: 'Analyze symptoms and get AI-driven health recommendations.', icon: 'Stethoscope', toolId: ServiceTool.SYMPTOM_CHECKER, theme: 'blue' },
  { id: '2', title: 'Pain Mapper', description: 'Interactive body map to identify pain sources and causes.', icon: 'Activity', toolId: ServiceTool.PAIN_MAPPER, theme: 'red' },
  { id: '3', title: 'Food Scanner', description: 'Snap a photo of your meal for instant nutritional breakdown.', icon: 'Utensils', toolId: ServiceTool.FOOD_SCANNER, theme: 'green' },
  { id: '4', title: 'Skin Scanner', description: 'Analyze skin conditions with advanced computer vision.', icon: 'ScanFace', toolId: ServiceTool.SKIN_SCANNER, theme: 'purple' },
];

const INITIAL_CONTENT: AppContent = {
  heroHeadline: "Your AI Companion for a Healthier Life",
  heroTagline: "Experience balanced living through personalized insights, community support, and advanced AI technology."
};

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<Page>(Page.HOME);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeServiceTool, setActiveServiceTool] = useState<ServiceTool>(ServiceTool.NONE);
  
  // Mock CMS State
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>(INITIAL_BLOG_POSTS);
  const [content, setContent] = useState<AppContent>(INITIAL_CONTENT);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);

  // Admin Auth State
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [authError, setAuthError] = useState('');

  // User Auth State
  // Initialize currentUser from our DB service (Session Persistence)
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    return dbService.getSession();
  });

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [userAuthEmail, setUserAuthEmail] = useState('');
  const [userAuthPassword, setUserAuthPassword] = useState('');
  const [userAuthName, setUserAuthName] = useState('');
  const [userAuthError, setUserAuthError] = useState('');

  // Real-time Analytics State
  const [analytics, setAnalytics] = useState({
    users: dbService.getUserCount(),
    blogReads: 0,
    aiQueries: 0
  });

  // Update analytics user count when user changes (signup)
  useEffect(() => {
    setAnalytics(prev => ({
        ...prev,
        users: dbService.getUserCount()
    }));
  }, [currentUser]);

  // Tracking Handlers
  const handleAiInteraction = () => {
    setAnalytics(prev => ({
      ...prev,
      aiQueries: prev.aiQueries + 1,
    }));
  };

  const handleBlogRead = () => {
    setAnalytics(prev => ({
      ...prev,
      blogReads: prev.blogReads + 1,
    }));
  };

  // TTS State
  const [isPlaying, setIsPlaying] = useState(false);
  
  const handlePlayTTS = async (text: string) => {
    if (isPlaying) return;
    setIsPlaying(true);
    try {
        const audioData = await generateSpeech(text);
        if (audioData) {
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            const buffer = pcmToAudioBuffer(audioData, ctx, 24000);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            source.start(0);
            source.onended = () => setIsPlaying(false);
        } else {
            setIsPlaying(false);
        }
    } catch (e) {
        console.error("TTS failed", e);
        setIsPlaying(false);
    }
  };

  const openService = (toolId: ServiceTool) => {
    setActiveServiceTool(toolId);
    setCurrentPage(Page.SERVICES);
    window.scrollTo(0, 0);
  };

  const openBlogPost = (post: BlogPost) => {
    handleBlogRead();
    setSelectedPost(post);
    setCurrentPage(Page.BLOG_POST);
    window.scrollTo(0, 0);
  };

  // Admin Auth Handler
  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminEmail === 'nanakwasiclasspeter@gmail.com') {
      setIsAdminAuthenticated(true);
      setAuthError('');
      setCurrentPage(Page.ADMIN);
    } else {
      setAuthError('Access Restricted: Invalid Credentials');
      setIsAdminAuthenticated(false);
    }
  };

  // User Auth Handlers
  const handleUserAuth = (e: React.FormEvent) => {
    e.preventDefault();
    setUserAuthError('');

    if (authMode === 'signup') {
        // VALIDATION
        if (!userAuthName.trim()) {
            setUserAuthError('Name is required.');
            return;
        }
        if (!userAuthPassword.trim()) {
            setUserAuthError('Password is required.');
            return;
        }

        try {
            // REGISTER via DB Service
            const newUser: User = {
                id: Date.now().toString(),
                name: userAuthName,
                email: userAuthEmail,
                password: userAuthPassword,
                avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${userAuthEmail}`,
                joinedDate: new Date().toISOString()
            };
            
            const createdUser = dbService.registerUser(newUser);
            dbService.setSession(createdUser); // Auto login
            
            setCurrentUser(createdUser);
            setCurrentPage(Page.HOME);
        } catch (err: any) {
            setUserAuthError(err.message || 'Registration failed');
        }

    } else {
        // SIGN IN via DB Service
        const user = dbService.loginUser(userAuthEmail, userAuthPassword);
        
        if (user) {
            dbService.setSession(user); // Remember me
            setCurrentUser(user);
            setCurrentPage(Page.HOME);
        } else {
            setUserAuthError('Invalid email or password.');
        }
    }
  };

  const handleLogout = () => {
    dbService.clearSession();
    setCurrentUser(null);
    setIsAdminAuthenticated(false); 
    setCurrentPage(Page.AUTH);
    // Reset auth forms
    setUserAuthEmail('');
    setUserAuthPassword('');
  };

  const NavLink: React.FC<{ page: Page; label: string }> = ({ page, label }) => (
    <button 
      onClick={() => { setCurrentPage(page); setMobileMenuOpen(false); setActiveServiceTool(ServiceTool.NONE); window.scrollTo(0,0); }}
      className={`relative text-sm font-bold transition-colors duration-300 ${currentPage === page ? 'text-aura-primary' : 'text-gray-600 hover:text-aura-primary'}`}
    >
      {label}
      {currentPage === page && (
        <span className="absolute -bottom-2 left-0 w-full h-0.5 bg-aura-primary rounded-full animate-fade-in-up"></span>
      )}
    </button>
  );

  // --- Views ---

  const AuthView = () => (
      <div className="pt-28 pb-20 px-6 bg-slate-50 min-h-screen flex items-center justify-center">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md border border-gray-100 overflow-hidden animate-fade-in-up">
              <div className="p-8 text-center bg-gradient-to-br from-aura-light to-white border-b border-gray-100">
                  <div className="w-16 h-16 bg-white rounded-full shadow-sm flex items-center justify-center mx-auto mb-4 text-aura-primary">
                      <UserIcon size={32} />
                  </div>
                  <h2 className="text-2xl font-heading font-bold text-aura-dark">
                      {authMode === 'signin' ? 'Welcome Back' : 'Create Account'}
                  </h2>
                  <p className="text-gray-500 text-sm mt-1">
                      {authMode === 'signin' ? 'Sign in to access your personalized wellness hub.' : 'Join AuraLife for free AI health insights.'}
                  </p>
              </div>
              
              <div className="p-8">
                  {userAuthError && (
                    <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl flex items-start gap-3">
                        <AlertCircle size={18} className="shrink-0 mt-0.5" />
                        {userAuthError}
                    </div>
                  )}

                  <form onSubmit={handleUserAuth} className="space-y-5">
                      {authMode === 'signup' && (
                          <div>
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 ml-1">Full Name</label>
                              <div className="relative">
                                  <UserIcon size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                  <input 
                                      type="text" 
                                      value={userAuthName}
                                      onChange={(e) => setUserAuthName(e.target.value)}
                                      className="w-full p-4 pl-12 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-aura-primary focus:bg-white transition-all outline-none"
                                      placeholder="Jane Doe"
                                      required={authMode === 'signup'}
                                  />
                              </div>
                          </div>
                      )}
                      <div>
                          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 ml-1">Email Address</label>
                          <div className="relative">
                              <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                              <input 
                                  type="email" 
                                  value={userAuthEmail}
                                  onChange={(e) => setUserAuthEmail(e.target.value)}
                                  className="w-full p-4 pl-12 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-aura-primary focus:bg-white transition-all outline-none"
                                  placeholder="name@example.com"
                                  required
                              />
                          </div>
                      </div>
                      <div>
                          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 ml-1">Password</label>
                          <div className="relative">
                              <Key size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                              <input 
                                  type="password" 
                                  value={userAuthPassword}
                                  onChange={(e) => setUserAuthPassword(e.target.value)}
                                  className="w-full p-4 pl-12 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-aura-primary focus:bg-white transition-all outline-none"
                                  placeholder="••••••••"
                                  required
                              />
                          </div>
                      </div>
                      
                      <button 
                          type="submit"
                          className="w-full py-4 bg-aura-primary text-white font-bold rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200 flex items-center justify-center gap-2 mt-6"
                      >
                          {authMode === 'signin' ? 'Sign In' : 'Create Account'} <ArrowRight size={18} />
                      </button>
                  </form>

                  <div className="mt-6 text-center">
                      <button 
                          onClick={() => { setAuthMode(authMode === 'signin' ? 'signup' : 'signin'); setUserAuthError(''); }}
                          className="text-sm text-gray-500 font-medium hover:text-aura-primary transition-colors"
                      >
                          {authMode === 'signin' ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
                      </button>
                  </div>
              </div>
              
              {/* Admin Link for Access when site is locked */}
              <div className="bg-gray-50 p-4 text-center border-t border-gray-100">
                 <button 
                    onClick={() => { setCurrentPage(Page.ADMIN); setUserAuthError(''); }}
                    className="text-xs text-gray-400 hover:text-aura-primary flex items-center justify-center gap-1 mx-auto transition-colors"
                 >
                    <Shield size={12} /> Admin Access
                 </button>
              </div>
          </div>
      </div>
  );

  const BlogPostView = () => {
    if (!selectedPost) return null;
    
    // For demo purposes: generate rich content if the mock content is short
    const renderContent = () => {
        if (selectedPost.content.length > 200) {
            return <p className="whitespace-pre-wrap">{selectedPost.content}</p>;
        }
        return (
            <div className="space-y-6 text-gray-700 leading-relaxed text-lg">
                <p className="font-medium text-xl text-gray-500 border-l-4 border-aura-primary pl-4 italic">
                    {selectedPost.excerpt}
                </p>
                <p>
                    In today's rapidly evolving wellness landscape, understanding the nuances of {selectedPost.category.toLowerCase()} is more important than ever. 
                    Researchers and experts agree that a holistic approach often yields the best long-term results.
                </p>
                <h3 className="text-2xl font-bold text-gray-800 mt-8 mb-4">The Science Behind It</h3>
                <p>
                    Recent studies have shown significant correlations between daily habits and overall well-being. 
                    By integrating smart technology, like the tools offered by AuraLife Ai, individuals can track these metrics with unprecedented accuracy.
                </p>
                <div className="my-8 p-6 bg-blue-50 rounded-2xl border border-blue-100">
                    <h4 className="font-bold text-blue-900 mb-2">Did you know?</h4>
                    <p className="text-blue-800">Consistent engagement with wellness apps can improve health outcomes by up to 40% according to recent digital health surveys.</p>
                </div>
                <h3 className="text-2xl font-bold text-gray-800 mt-8 mb-4">Practical Steps</h3>
                <ul className="list-disc pl-6 space-y-2">
                    <li>Start small: Focus on one change at a time.</li>
                    <li>Use data: Leverage AI insights to adjust your routine.</li>
                    <li>Stay consistent: Regularity beats intensity in the long run.</li>
                </ul>
                <p className="mt-6">
                    As we look to the future, the integration of AI in our daily lives will only become more seamless, making healthy living accessible to everyone.
                </p>
            </div>
        );
    };

    return (
      <div className="pt-28 pb-20 px-6 bg-white min-h-screen animate-fade-in-up">
        <article className="max-w-4xl mx-auto">
          <button onClick={() => setCurrentPage(Page.BLOG)} className="group flex items-center gap-2 text-gray-500 hover:text-aura-primary mb-8 font-bold transition-colors">
             <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center group-hover:bg-aura-primary group-hover:text-white transition-all">
               <ArrowLeft size={20} /> 
             </div>
             Back to Journal
          </button>
  
          <div className="mb-8">
             <div className="flex items-center gap-3 mb-6">
                <span className="px-4 py-1.5 bg-aura-light text-aura-primary text-sm font-bold rounded-full uppercase tracking-wide shadow-sm">{selectedPost.category}</span>
                <span className="text-gray-400 font-medium flex items-center gap-2 before:content-['•'] before:mr-2">{selectedPost.date}</span>
                <span className="text-gray-400 font-medium flex items-center gap-2 before:content-['•'] before:mr-2">5 min read</span>
             </div>
             <h1 className="text-4xl md:text-6xl font-heading font-bold text-aura-dark leading-tight mb-8">{selectedPost.title}</h1>
          </div>
  
          <div className="rounded-3xl overflow-hidden shadow-2xl mb-12 aspect-video relative group">
             <img src={selectedPost.imageUrl} alt={selectedPost.title} className="w-full h-full object-cover" />
             <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-60"></div>
          </div>
  
          <div className="grid md:grid-cols-12 gap-10">
              <div className="md:col-span-2">
                  <div className="sticky top-32 flex flex-col gap-4">
                      <button className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 hover:bg-red-50 hover:text-red-500 transition-all shadow-sm">
                          <Heart size={20} />
                      </button>
                      <button className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 hover:bg-blue-50 hover:text-blue-500 transition-all shadow-sm">
                          <Share2 size={20} />
                      </button>
                      <button 
                          onClick={() => handlePlayTTS(selectedPost.excerpt)}
                          className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 hover:bg-aura-primary hover:text-white transition-all shadow-sm"
                          title="Listen"
                      >
                          <Volume2 size={20} className={isPlaying ? 'animate-pulse' : ''} />
                      </button>
                  </div>
              </div>
              <div className="md:col-span-10 prose prose-lg prose-blue max-w-none">
                  {renderContent()}
              </div>
          </div>
        </article>
      </div>
    );
  }

  const HomeView = () => (
    <>
      {/* Hero */}
      <section className="relative bg-gradient-to-b from-slate-50 to-white pt-28 pb-32 px-6 overflow-hidden">
        {/* Decorative Elements */}
        <div className="absolute top-20 right-0 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl animate-float"></div>
        <div className="absolute bottom-0 left-0 w-72 h-72 bg-cyan-400/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }}></div>

        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 items-center relative z-10">
          <div className="space-y-8 animate-fade-in-up">
            {isEditing ? (
               <textarea 
                 value={content.heroHeadline} 
                 onChange={(e) => setContent({...content, heroHeadline: e.target.value})}
                 className="w-full p-4 border-2 border-dashed border-aura-primary/50 rounded-2xl text-5xl font-heading font-bold text-aura-dark bg-white/50 backdrop-blur-sm"
               />
            ) : (
               <h1 className="text-5xl md:text-7xl font-heading font-bold text-aura-dark leading-[1.1]">
                 Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-aura-primary to-aura-accent">AI Companion</span> for a Healthier Life
               </h1>
            )}
            
            {isEditing ? (
               <textarea 
                 value={content.heroTagline} 
                 onChange={(e) => setContent({...content, heroTagline: e.target.value})}
                 className="w-full p-4 border-2 border-dashed border-aura-secondary rounded-xl text-xl text-gray-600"
               />
            ) : (
              <p className="text-lg md:text-xl text-gray-600 leading-relaxed max-w-lg">
                {content.heroTagline}
              </p>
            )}
            
            <div className="flex flex-wrap gap-4 pt-4">
              <button 
                onClick={() => setCurrentPage(Page.LIVE_COACH)} 
                className="group px-8 py-4 bg-gradient-to-r from-aura-primary to-blue-600 text-white rounded-full font-bold shadow-lg shadow-blue-500/30 hover:shadow-blue-600/40 hover:scale-105 transition-all duration-300 flex items-center gap-2"
              >
                <Volume2 className="group-hover:animate-pulse" size={20} /> Try Voice Coach
              </button>
              <button 
                onClick={() => setCurrentPage(Page.AI_ASSISTANT)} 
                className="px-8 py-4 bg-white text-aura-primary border-2 border-aura-primary/20 rounded-full font-bold hover:bg-aura-light hover:border-aura-primary hover:text-aura-dark transition-all duration-300 flex items-center gap-2"
              >
                <Sparkles size={20} /> Chat with Aura
              </button>
            </div>
          </div>
          <div className="relative animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            <div className="relative z-10 rounded-3xl overflow-hidden shadow-2xl shadow-aura-primary/20 transform rotate-2 hover:rotate-0 transition-all duration-700">
               <div className="absolute inset-0 bg-gradient-to-tr from-aura-primary/20 to-transparent z-20 pointer-events-none"></div>
               <img 
                src="https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=1000&q=80" 
                alt="Wellness" 
                className="w-full h-[600px] object-cover"
              />
            </div>
            {/* Floating cards */}
            <div className="absolute -bottom-6 -left-6 z-30 bg-white p-4 rounded-2xl shadow-xl flex items-center gap-3 animate-float" style={{ animationDelay: '1s' }}>
              <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center text-green-600"><Activity size={20}/></div>
              <div>
                <p className="text-xs text-gray-500 font-bold">Daily Activity</p>
                <p className="text-sm font-bold text-gray-800">On Track</p>
              </div>
            </div>
            <div className="absolute top-12 -right-6 z-30 bg-white p-4 rounded-2xl shadow-xl flex items-center gap-3 animate-float" style={{ animationDelay: '2.5s' }}>
               <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center text-purple-600"><Brain size={20} /></div>
               <div>
                  <p className="text-xs text-gray-500 font-bold">Mindfulness</p>
                  <p className="text-sm font-bold text-gray-800">15 min completed</p>
               </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Teaser */}
      <section className="py-24 bg-white px-6 relative">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16 animate-fade-in-up">
             <h2 className="text-4xl font-heading font-bold text-aura-dark mb-4">Holistic Intelligence</h2>
             <p className="text-gray-600 max-w-2xl mx-auto text-lg">Advanced AI tools designed to understand your body and mind.</p>
          </div>
          <div className="grid md:grid-cols-4 gap-6">
            {SERVICES.map((service, idx) => {
               // Dynamic Theme Colors
               const themeColors: Record<string, string> = {
                  blue: 'bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white border-blue-100',
                  red: 'bg-red-50 text-red-600 hover:bg-red-600 hover:text-white border-red-100',
                  green: 'bg-green-50 text-green-600 hover:bg-green-600 hover:text-white border-green-100',
                  purple: 'bg-purple-50 text-purple-600 hover:bg-purple-600 hover:text-white border-purple-100',
               };
               const colorClass = themeColors[service.theme];

               return (
                <div 
                  key={service.id} 
                  onClick={() => openService(service.toolId)} 
                  className="group p-8 bg-white rounded-3xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 cursor-pointer hover:-translate-y-2"
                  style={{ animationDelay: `${idx * 100}ms` }}
                >
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 transition-colors duration-300 ${colorClass}`}>
                    {service.icon === 'Stethoscope' && <Stethoscope size={28} />}
                    {service.icon === 'Activity' && <Activity size={28} />}
                    {service.icon === 'Utensils' && <Utensils size={28} />}
                    {service.icon === 'ScanFace' && <ScanFace size={28} />}
                  </div>
                  <h3 className="text-xl font-bold text-gray-800 mb-3 group-hover:text-aura-primary transition-colors">{service.title}</h3>
                  <p className="text-gray-600 leading-relaxed">{service.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Latest Blog */}
      <section className="py-24 bg-slate-50 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-between items-end mb-12">
            <div>
              <h2 className="text-3xl font-heading font-bold text-aura-dark mb-2">Latest Insights</h2>
              <p className="text-gray-600">Curated content for your well-being.</p>
            </div>
            <button onClick={() => setCurrentPage(Page.BLOG)} className="group text-aura-primary font-bold flex items-center gap-2 hover:gap-3 transition-all">
              View all <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {blogPosts.slice(0, 3).map((post, idx) => (
              <div 
                key={post.id} 
                onClick={() => openBlogPost(post)}
                className="group bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-500 cursor-pointer border border-gray-100"
              >
                <div className="overflow-hidden h-56 relative">
                  <img 
                    src={post.imageUrl} 
                    alt={post.title} 
                    className="w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-700" 
                  />
                  <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-bold text-aura-dark shadow-sm">
                    {post.category}
                  </div>
                </div>
                <div className="p-8">
                  <div className="flex items-center gap-2 mb-3 text-xs text-gray-400 font-medium">
                    <span>{post.date}</span>
                    <span>•</span>
                    <span>5 min read</span>
                  </div>
                  <h3 className="text-xl font-bold text-gray-800 mb-3 line-clamp-2 group-hover:text-aura-primary transition-colors">{post.title}</h3>
                  <p className="text-gray-600 text-sm line-clamp-3 mb-6 leading-relaxed">{post.excerpt}</p>
                  <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                      <button className="text-aura-primary text-sm font-bold hover:underline">Read Article</button>
                      <button 
                        onClick={(e) => { e.stopPropagation(); handlePlayTTS(post.excerpt); }}
                        className="w-8 h-8 rounded-full flex items-center justify-center bg-gray-50 text-gray-400 hover:bg-aura-primary hover:text-white transition-colors"
                        title="Listen to summary"
                      >
                        <Volume2 size={14} className={isPlaying ? 'animate-pulse' : ''} />
                      </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );

  const BlogView = () => (
    <div className="pt-28 pb-20 px-6 bg-slate-50 min-h-screen">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-16">
           <h1 className="text-5xl font-heading font-bold text-aura-dark mb-4">The Wellness Journal</h1>
           <p className="text-xl text-gray-500">Insights for body, mind, and spirit.</p>
        </div>
        <div className="grid gap-10">
          {blogPosts.map(post => (
            <article 
              key={post.id} 
              onClick={() => openBlogPost(post)}
              className="group bg-white rounded-3xl p-6 md:p-0 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col md:flex-row overflow-hidden border border-gray-100 cursor-pointer"
            >
              <div className="md:w-1/3 h-64 md:h-auto overflow-hidden relative">
                <img src={post.imageUrl} alt={post.title} className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700" />
              </div>
              <div className="md:w-2/3 p-8 md:p-10 flex flex-col justify-center">
                <div className="flex items-center gap-3 mb-4">
                  <span className="px-3 py-1 bg-aura-light text-aura-primary text-xs font-bold rounded-full uppercase tracking-wide">{post.category}</span>
                  <span className="text-sm text-gray-400 font-medium">{post.date}</span>
                </div>
                <h2 className="text-3xl font-bold text-gray-800 mb-4 group-hover:text-aura-primary transition-colors">{post.title}</h2>
                <p className="text-gray-600 mb-8 leading-relaxed">{post.excerpt}</p>
                <div className="flex items-center gap-4">
                  <button className="px-6 py-3 bg-gray-900 text-white rounded-full font-bold hover:bg-aura-primary transition-colors shadow-lg shadow-gray-200">
                    Read Full Story
                  </button>
                  <button 
                     onClick={(e) => { e.stopPropagation(); }}
                     className="p-3 rounded-full border border-gray-200 text-gray-500 hover:border-aura-primary hover:text-aura-primary transition-colors"
                  >
                     <Heart size={20} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );

  const AdminLoginView = () => (
    <div className="pt-28 pb-20 px-6 bg-slate-50 min-h-screen flex items-center justify-center">
      <div className="bg-white p-10 rounded-3xl shadow-xl w-full max-w-md border border-gray-100 animate-fade-in-up">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-aura-light rounded-2xl flex items-center justify-center mx-auto mb-4 text-aura-primary">
             <Lock size={32} />
          </div>
          <h1 className="text-2xl font-heading font-bold text-aura-dark">Admin Access</h1>
          <p className="text-gray-500 text-sm mt-1">Please sign in with your authorized email.</p>
        </div>

        {authError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl flex items-start gap-3">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            {authError}
          </div>
        )}

        <form onSubmit={handleAdminLogin} className="space-y-5">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">Email Address</label>
            <input 
              type="email" 
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="w-full p-4 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-aura-primary focus:bg-white transition-all outline-none"
              placeholder="name@company.com"
              required
            />
          </div>
          <button 
            type="submit"
            className="w-full py-4 bg-aura-primary text-white font-bold rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200 flex items-center justify-center gap-2"
          >
            Sign In <LogIn size={18} />
          </button>
        </form>
        <button 
           onClick={() => { setCurrentPage(Page.AUTH); setIsAdminAuthenticated(false); }} 
           className="w-full mt-4 py-2 text-gray-400 text-sm hover:text-gray-600 font-medium transition-colors"
        >
           Back to User Login
        </button>
      </div>
    </div>
  );

  const AdminView = () => (
    <div className="pt-28 pb-20 px-6 bg-gray-100 min-h-screen">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-10">
          <h1 className="text-3xl font-heading font-bold text-aura-dark flex items-center gap-3">
            <LayoutDashboard className="text-aura-primary" /> Admin Dashboard
          </h1>
          <div className="flex gap-3">
             <button 
                onClick={() => setIsEditing(!isEditing)}
                className={`px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all ${isEditing ? 'bg-aura-primary text-white shadow-lg shadow-aura-primary/30' : 'bg-white text-gray-600 shadow-sm hover:bg-gray-50'}`}
            >
                {isEditing ? <Save size={18} /> : <Edit size={18} />}
                {isEditing ? 'Save Changes' : 'Enable Editing'}
            </button>
            <button 
                onClick={() => { setIsAdminAuthenticated(false); setAdminEmail(''); setCurrentPage(Page.AUTH); }}
                className="px-4 py-3 bg-white text-red-500 border border-red-100 rounded-xl font-bold hover:bg-red-50 shadow-sm"
                title="Logout"
            >
                <LogIn size={18} className="rotate-180" />
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-8">
             <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
                <h2 className="text-xl font-bold mb-6 text-gray-800 flex items-center gap-2"><Activity size={20} className="text-aura-accent"/> Analytics</h2>
                <div className="space-y-4">
                    <div className="p-5 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-100">
                      <p className="text-blue-600 text-xs font-bold uppercase tracking-wider mb-1">Total Users</p>
                      <p className="text-3xl font-bold text-gray-800">{analytics.users.toLocaleString()}</p>
                    </div>
                    <div className="p-5 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl border border-emerald-100">
                      <p className="text-emerald-600 text-xs font-bold uppercase tracking-wider mb-1">Blog Reads</p>
                      <p className="text-3xl font-bold text-gray-800">{analytics.blogReads.toLocaleString()}</p>
                    </div>
                    <div className="p-5 bg-gradient-to-br from-purple-50 to-fuchsia-50 rounded-xl border border-purple-100">
                      <p className="text-purple-600 text-xs font-bold uppercase tracking-wider mb-1">AI Queries</p>
                      <p className="text-3xl font-bold text-gray-800">{analytics.aiQueries.toLocaleString()}</p>
                    </div>
                </div>
             </div>
          </div>

          <div className="lg:col-span-2">
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 h-full">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-800">Manage Posts</h2>
                <button 
                  onClick={() => {
                     const newPost: BlogPost = {
                         id: Date.now().toString(),
                         title: "New AI Wellness Discovery",
                         excerpt: "Draft content about the latest in AI health.",
                         content: "Content...",
                         category: "General",
                         date: new Date().toLocaleDateString(),
                         imageUrl: "https://images.unsplash.com/photo-1505576399279-565b52d4ac71?auto=format&fit=crop&w=800&q=80"
                     };
                     setBlogPosts([...blogPosts, newPost]);
                  }}
                  className="px-4 py-2 bg-aura-primary text-white text-sm font-bold rounded-lg hover:bg-aura-dark transition-colors"
                >
                  + New Post
                </button>
              </div>
              <div className="space-y-4">
                {blogPosts.map(post => (
                  <div key={post.id} className="flex items-center gap-4 p-4 border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors group">
                    <img src={post.imageUrl} alt="" className="w-16 h-16 rounded-lg object-cover" />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-gray-800 truncate">{post.title}</h3>
                      <p className="text-xs text-gray-500">{post.date} • {post.category}</p>
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                          onClick={() => {
                              const newTitle = prompt("Edit Title:", post.title);
                              if(newTitle) {
                                  setBlogPosts(posts => posts.map(p => p.id === post.id ? {...p, title: newTitle} : p));
                              }
                          }}
                          className="text-blue-500 hover:bg-blue-50 p-2 rounded-lg"
                      >
                          <Edit size={18} />
                      </button>
                      <button 
                          onClick={() => setBlogPosts(posts => posts.filter(p => p.id !== post.id))}
                          className="text-red-500 hover:bg-red-50 p-2 rounded-lg"
                      >
                          <X size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const AIChatView = () => (
    <div className="pt-24 pb-10 px-4 bg-slate-50 min-h-screen flex flex-col items-center">
        <div className="w-full max-w-4xl mb-8 text-center animate-fade-in-up">
            <h1 className="text-4xl font-heading font-bold text-aura-dark mb-2">Aura Assistant</h1>
            <p className="text-gray-500 text-lg">Your intelligent companion for personalized wellness guidance.</p>
        </div>
        <div className="w-full max-w-4xl animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
            <ChatAssistant onInteraction={handleAiInteraction} />
        </div>
    </div>
  );

  const LiveCoachView = () => (
    <div className="pt-24 pb-10 px-4 bg-slate-50 min-h-screen flex flex-col items-center justify-center">
        <div className="animate-fade-in-up w-full">
             <LiveVoiceCoach />
        </div>
    </div>
  );

  const ServicesView = () => {
    if (activeServiceTool !== ServiceTool.NONE) {
      return <ServicesHub initialTool={activeServiceTool} onBack={() => setActiveServiceTool(ServiceTool.NONE)} onInteraction={handleAiInteraction} />;
    }

    return (
      <div className="pt-28 pb-20 px-6 bg-slate-50 min-h-screen">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-20 animate-fade-in-up">
             <h1 className="text-5xl font-heading font-bold text-aura-dark mb-6">Our Services</h1>
             <p className="text-gray-600 max-w-2xl mx-auto text-xl">Select a tool to begin your health analysis.</p>
          </div>
          <div className="grid md:grid-cols-2 gap-8">
            {SERVICES.map((service, idx) => {
               const themeColors: Record<string, {bg: string, icon: string, btn: string, border: string}> = {
                  blue: { bg: 'hover:shadow-blue-200', icon: 'bg-blue-100 text-blue-600', btn: 'bg-blue-600 hover:bg-blue-700', border: 'border-blue-100' },
                  red: { bg: 'hover:shadow-red-200', icon: 'bg-red-100 text-red-600', btn: 'bg-red-600 hover:bg-red-700', border: 'border-red-100' },
                  green: { bg: 'hover:shadow-green-200', icon: 'bg-green-100 text-green-600', btn: 'bg-green-600 hover:bg-green-700', border: 'border-green-100' },
                  purple: { bg: 'hover:shadow-purple-200', icon: 'bg-purple-100 text-purple-600', btn: 'bg-purple-600 hover:bg-purple-700', border: 'border-purple-100' },
               };
               const theme = themeColors[service.theme];

               return (
                  <div 
                    key={service.id} 
                    className={`bg-white rounded-3xl p-10 shadow-md transition-all duration-500 border hover:-translate-y-2 ${theme.bg} ${theme.border} flex flex-col items-start`}
                    style={{ animationDelay: `${idx * 100}ms` }}
                  >
                     <div className={`w-20 h-20 rounded-3xl flex items-center justify-center mb-8 ${theme.icon}`}>
                        {service.icon === 'Stethoscope' && <Stethoscope size={40} />}
                        {service.icon === 'Activity' && <Activity size={40} />}
                        {service.icon === 'Utensils' && <Utensils size={40} />}
                        {service.icon === 'ScanFace' && <ScanFace size={40} />}
                     </div>
                     <h2 className="text-3xl font-bold text-gray-800 mb-4">{service.title}</h2>
                     <p className="text-gray-600 mb-10 leading-relaxed text-lg flex-grow">{service.description}</p>
                     <button 
                        onClick={() => openService(service.toolId)}
                        className={`w-full py-4 text-white rounded-xl font-bold shadow-lg transition-all flex items-center justify-center gap-2 ${theme.btn}`}
                     >
                        Launch Tool <ChevronRight size={20} />
                     </button>
                  </div>
                )
            })}
          </div>
        </div>
      </div>
    );
  };

  // Helper for icons in ServicesHub (since we can't pass components easily in types)
  const Brain = ({ size }: { size: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z"/></svg>;

  // --- Main Render Logic (Gated) ---
  
  const isAuthenticated = !!currentUser || isAdminAuthenticated;

  return (
    <div className="min-h-screen font-sans text-gray-800 bg-white selection:bg-aura-secondary selection:text-aura-dark">
      {/* Navigation - Only visible when authenticated */}
      <nav className={`fixed w-full z-50 bg-white/80 backdrop-blur-lg border-b border-gray-100 transition-all duration-300 ${!isAuthenticated ? 'hidden' : ''}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-24">
            <div className="flex items-center cursor-pointer group" onClick={() => setCurrentPage(Page.HOME)}>
              <Logo className="h-12 w-12 mr-3 group-hover:scale-110 transition-transform duration-300" />
              <span className="font-heading font-bold text-2xl text-aura-dark tracking-tight">
                AuraLife<span className="text-transparent bg-clip-text bg-gradient-to-r from-aura-accent to-aura-primary">Ai</span>
              </span>
            </div>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center space-x-8">
              <NavLink page={Page.HOME} label="Home" />
              <NavLink page={Page.BLOG} label="Journal" />
              <NavLink page={Page.SERVICES} label="Services" />
              <div className="h-6 w-px bg-gray-200 mx-2"></div>
              <button 
                onClick={() => setCurrentPage(Page.AI_ASSISTANT)}
                className="flex items-center gap-2 px-5 py-2.5 bg-gray-50 text-gray-700 border border-gray-200 rounded-full font-bold hover:bg-white hover:shadow-md transition-all hover:text-aura-primary text-sm"
              >
                <Sparkles size={16} /> AI Chat
              </button>
              
              <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 pr-4 border-r border-gray-200">
                        <img src={currentUser?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${adminEmail}`} alt="User" className="w-8 h-8 rounded-full bg-gray-100" />
                        <div className="text-sm">
                          <p className="font-bold text-gray-800 leading-tight">{currentUser?.name || 'Admin'}</p>
                          <p className="text-xs text-gray-500">{isAdminAuthenticated ? 'Administrator' : 'Member'}</p>
                        </div>
                  </div>
                  <button 
                      onClick={handleLogout}
                      className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                      title="Log Out"
                  >
                      <LogOut size={20} />
                  </button>
              </div>
            </div>

            {/* Mobile Menu Button */}
            <div className="md:hidden">
              <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="text-gray-600 hover:text-aura-primary p-2">
                {mobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-gray-100 px-6 pt-4 pb-8 space-y-4 shadow-xl animate-fade-in-up">
            <div className="flex flex-col gap-4 mt-4">
                <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
                        <img src={currentUser?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${adminEmail}`} alt="User" className="w-10 h-10 rounded-full bg-gray-100" />
                        <div>
                          <p className="font-bold text-gray-800">{currentUser?.name || 'Admin'}</p>
                          <p className="text-xs text-gray-500">{currentUser?.email || adminEmail}</p>
                        </div>
                </div>
                <button onClick={() => {setCurrentPage(Page.HOME); setMobileMenuOpen(false);}} className="text-lg font-bold text-gray-700">Home</button>
                <button onClick={() => {setCurrentPage(Page.BLOG); setMobileMenuOpen(false);}} className="text-lg font-bold text-gray-700">Journal</button>
                <button onClick={() => {setCurrentPage(Page.SERVICES); setMobileMenuOpen(false);}} className="text-lg font-bold text-gray-700">Services</button>
                <hr className="border-gray-100" />
                <button onClick={() => {setCurrentPage(Page.AI_ASSISTANT); setMobileMenuOpen(false);}} className="flex items-center gap-3 text-lg font-bold text-aura-primary"><Sparkles size={20}/> AI Chat</button>
                
                <button onClick={() => {handleLogout(); setMobileMenuOpen(false);}} className="flex items-center gap-3 text-lg font-bold text-red-500"><LogOut size={20}/> Log Out</button>
            </div>
          </div>
        )}
      </nav>

      {/* Main Content Router - GATED */}
      <main className="min-h-screen">
        {!isAuthenticated ? (
          // If not authenticated, ONLY show Auth View (or Admin Login)
          currentPage === Page.ADMIN ? <AdminLoginView /> : <AuthView />
        ) : (
          // If authenticated, show all routes
          <>
            {currentPage === Page.HOME && <HomeView />}
            {currentPage === Page.BLOG && <BlogView />}
            {currentPage === Page.BLOG_POST && <BlogPostView />}
            {currentPage === Page.AUTH && <AuthView />}
            {currentPage === Page.ADMIN && <AdminView />}
            {currentPage === Page.AI_ASSISTANT && <AIChatView />}
            {currentPage === Page.LIVE_COACH && <LiveCoachView />}
            {currentPage === Page.SERVICES && <ServicesView />}
          </>
        )}
      </main>

      {/* Footer - Only visible when authenticated */}
      {isAuthenticated && (
        <footer className="bg-aura-dark text-white pt-20 pb-12 border-t border-slate-800">
          <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-3 gap-12">
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <Logo className="h-10 w-10 text-white" />
                <h3 className="font-heading font-bold text-2xl tracking-tight">AuraLife Ai</h3>
              </div>
              <p className="text-slate-400 leading-relaxed">Empowering your wellness journey with intelligent technology, compassionate community, and holistic care.</p>
            </div>
            <div>
              <h4 className="font-bold text-lg mb-6 text-white">Explore</h4>
              <ul className="space-y-3 text-slate-400">
                <li><button onClick={() => setCurrentPage(Page.BLOG)} className="hover:text-aura-accent transition-colors">Journal</button></li>
                <li><button onClick={() => setCurrentPage(Page.SERVICES)} className="hover:text-aura-accent transition-colors">Services</button></li>
                <li><button onClick={() => setCurrentPage(Page.AI_ASSISTANT)} className="hover:text-aura-accent transition-colors">AI Assistant</button></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-lg mb-6 text-white">Connect</h4>
              <div className="flex space-x-4">
                <div className="w-10 h-10 bg-slate-800 rounded-full flex items-center justify-center hover:bg-aura-accent hover:text-white transition-all cursor-pointer"><Heart size={18} /></div>
                <div className="w-10 h-10 bg-slate-800 rounded-full flex items-center justify-center hover:bg-aura-accent hover:text-white transition-all cursor-pointer"><Users size={18} /></div>
              </div>
            </div>
          </div>
          <div className="border-t border-slate-800 mt-16 pt-8 flex flex-col md:flex-row justify-between items-center text-sm text-slate-500 px-6">
            <p>© {new Date().getFullYear()} AuraLife Ai. All rights reserved.</p>
            {/* Hidden Admin Link in footer - only works if already auth, but effectively redirects to dashboard if admin */}
            <button 
              onClick={() => setCurrentPage(Page.ADMIN)} 
              className="mt-4 md:mt-0 opacity-10 hover:opacity-100 transition-opacity flex items-center gap-1"
              title="Admin Access"
            >
              <Lock size={12} /> Admin
            </button>
          </div>
        </footer>
      )}
    </div>
  );
};

export default App;
