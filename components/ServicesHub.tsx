
import React, { useState, useRef, useEffect } from 'react';
import { ServiceTool, FoodAnalysisResult, FoodHistoryItem } from '../types';
import { analyzeSymptoms, analyzePain, analyzeFood, analyzeSkin, generateSpeech, pcmToAudioBuffer } from '../services/geminiService';
import { 
  Stethoscope, 
  Activity, 
  Utensils, 
  ScanFace, 
  Upload, 
  Loader2, 
  AlertCircle,
  ArrowLeft,
  Camera,
  Share2,
  Volume2,
  Save,
  Trash2,
  History,
  Clock,
  CheckCircle2,
  RotateCcw
} from 'lucide-react';

interface ServicesHubProps {
  initialTool: ServiceTool;
  onBack: () => void;
  onInteraction?: () => void;
}

const ServicesHub: React.FC<ServicesHubProps> = ({ initialTool, onBack, onInteraction }) => {
  const [activeTool, setActiveTool] = useState<ServiceTool>(initialTool);
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [inputImage, setInputImage] = useState<{base64: string, mimeType: string, url: string} | null>(null);
  
  // Symptom State
  const [symptoms, setSymptoms] = useState('');
  
  // Pain Map State - Now supports multiple selections
  const [painLocations, setPainLocations] = useState<string[]>([]);
  const [painIntensity, setPainIntensity] = useState(5);

  // Food Scanner State
  const [foodResult, setFoodResult] = useState<FoodAnalysisResult | null>(null);
  const [foodHistory, setFoodHistory] = useState<FoodHistoryItem[]>([]);
  const [isPlayingTTS, setIsPlayingTTS] = useState(false);

  // Camera State
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load History from LocalStorage
  useEffect(() => {
    const savedHistory = localStorage.getItem('aura_food_history');
    if (savedHistory) {
      setFoodHistory(JSON.parse(savedHistory));
    }
  }, []);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        const base64 = base64String.split(',')[1];
        setInputImage({
          base64,
          mimeType: file.type,
          url: URL.createObjectURL(file)
        });
        setResult(null);
        setFoodResult(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsCameraOpen(true);
        setResult(null);
        setFoodResult(null);
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("Could not access camera. Please check permissions.");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg');
        const base64 = dataUrl.split(',')[1];
        setInputImage({
          base64,
          mimeType: 'image/jpeg',
          url: dataUrl
        });
        stopCamera();
      }
    }
  };

  const resetTool = (tool: ServiceTool) => {
    stopCamera();
    setActiveTool(tool);
    setResult(null);
    setFoodResult(null);
    setLoading(false);
    setInputImage(null);
    setSymptoms('');
    setPainLocations([]);
    window.scrollTo(0, 0);
  };

  const runAnalysis = async () => {
    setLoading(true);
    if (onInteraction) onInteraction();
    try {
      let response = '';
      switch (activeTool) {
        case ServiceTool.SYMPTOM_CHECKER:
          if (!symptoms) return;
          response = await analyzeSymptoms(symptoms);
          setResult(response);
          break;
        case ServiceTool.PAIN_MAPPER:
          if (painLocations.length === 0) return;
          response = await analyzePain(painLocations.join(', '), painIntensity.toString());
          setResult(response);
          break;
        case ServiceTool.FOOD_SCANNER:
          if (!inputImage) return;
          const foodData = await analyzeFood(inputImage.base64, inputImage.mimeType);
          setFoodResult(foodData);
          break;
        case ServiceTool.SKIN_SCANNER:
          if (!inputImage) return;
          response = await analyzeSkin(inputImage.base64, inputImage.mimeType);
          setResult(response);
          break;
      }
    } catch (error) {
      console.error(error);
      setResult("An error occurred during analysis. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // --- Food Specific Actions ---

  const saveFoodToHistory = () => {
    if (!foodResult || !inputImage) return;
    const newItem: FoodHistoryItem = {
      id: Date.now().toString(),
      date: Date.now(),
      imageUrl: inputImage.url,
      result: foodResult
    };
    const updatedHistory = [newItem, ...foodHistory];
    setFoodHistory(updatedHistory);
    localStorage.setItem('aura_food_history', JSON.stringify(updatedHistory));
    alert("Result saved to history!");
  };

  const deleteFromHistory = (id: string) => {
    const updatedHistory = foodHistory.filter(item => item.id !== id);
    setFoodHistory(updatedHistory);
    localStorage.setItem('aura_food_history', JSON.stringify(updatedHistory));
  };

  const shareResult = async () => {
    if (!foodResult) return;
    const textToShare = `Checked my meal with AuraLife AI!\n\nFood: ${foodResult.foodName}\nHealth Score: ${foodResult.healthScore}/10\n\nTry it out!`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'AuraLife Food Analysis',
          text: textToShare,
        });
      } catch (err) {
        console.error('Share failed', err);
      }
    } else {
      navigator.clipboard.writeText(textToShare);
      alert("Result copied to clipboard!");
    }
  };

  const playFoodSummary = async () => {
    if (!foodResult || isPlayingTTS) return;
    setIsPlayingTTS(true);
    const text = `Analysis for ${foodResult.foodName}. Health Score: ${foodResult.healthScore} out of 10. ${foodResult.summary}`;
    
    try {
      const audioData = await generateSpeech(text);
      if (audioData) {
          const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
          const buffer = pcmToAudioBuffer(audioData, ctx, 24000);
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          source.start(0);
          source.onended = () => setIsPlayingTTS(false);
      } else {
        setIsPlayingTTS(false);
      }
    } catch (e) {
      console.error("TTS error", e);
      setIsPlayingTTS(false);
    }
  };

  // --- UI Components ---

  const ResultDisplay = () => {
    if (!result) return null;
    return (
      <div className="mt-8 bg-white rounded-2xl p-8 shadow-lg border border-aura-secondary/30 animate-fade-in-up">
        <h3 className="font-heading font-bold text-xl text-aura-dark mb-6 flex items-center gap-3 pb-4 border-b border-gray-100">
          <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Activity size={20} /></div>
          AI Analysis Result
        </h3>
        <div className="prose prose-lg prose-blue max-w-none text-gray-600 whitespace-pre-wrap leading-relaxed">
          {result}
        </div>
        <div className="mt-8 p-4 bg-amber-50 text-amber-800 text-sm rounded-xl border border-amber-100 flex items-start gap-3">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <p><strong>Medical Disclaimer:</strong> AuraLife Ai provides information for educational purposes only. It is not a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of your physician.</p>
        </div>
      </div>
    );
  };

  const FoodResultDisplay = ({ data }: { data: FoodAnalysisResult }) => {
    // Color code score
    const getScoreColor = (score: number) => {
      if (score >= 8) return 'text-emerald-600 bg-emerald-50 border-emerald-200 ring-emerald-100';
      if (score >= 5) return 'text-amber-600 bg-amber-50 border-amber-200 ring-amber-100';
      return 'text-red-600 bg-red-50 border-red-200 ring-red-100';
    };

    const scoreColorClass = getScoreColor(data.healthScore);

    const MacroBar = ({ label, value, color }: { label: string, value: string, color: string }) => {
        // Simple heuristic for width
        const num = parseInt(value.replace(/\D/g, '')) || 0;
        let width = '10%';
        if (label === 'Protein') width = Math.min(num * 2, 100) + '%';
        if (label === 'Carbs') width = Math.min(num * 1.5, 100) + '%';
        if (label === 'Fat') width = Math.min(num * 3, 100) + '%';

        return (
            <div className="mb-2">
                <div className="flex justify-between text-xs font-bold text-gray-500 mb-1 uppercase tracking-wider">
                    <span>{label}</span>
                    <span>{value}</span>
                </div>
                <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                    <div className={`h-full ${color} rounded-full`} style={{ width }}></div>
                </div>
            </div>
        )
    }

    return (
      <div className="mt-10 animate-fade-in-up space-y-8">
        {/* Header Card */}
        <div className="bg-white rounded-3xl p-8 shadow-xl border border-gray-100 overflow-hidden relative">
          {/* Background Decoration */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-green-50 rounded-full -translate-y-1/2 translate-x-1/3 opacity-50 pointer-events-none"></div>

          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-6 relative z-10">
             <div>
                <h2 className="text-3xl font-bold text-gray-900 mb-1">{data.foodName}</h2>
                <p className="text-gray-500 font-medium">Nutritional Intelligence</p>
             </div>
             <div className={`flex flex-col items-center justify-center w-24 h-24 rounded-full border-4 ring-4 ${scoreColorClass}`}>
                <span className="text-3xl font-bold">{data.healthScore}</span>
                <span className="text-[10px] uppercase font-black tracking-wide">Score</span>
             </div>
          </div>

          {/* Macros */}
          <div className="grid md:grid-cols-2 gap-8 mb-8 relative z-10">
             <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
                <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Activity size={18} className="text-aura-primary"/> Macros</h3>
                <div className="space-y-4">
                    <MacroBar label="Protein" value={data.nutrition.protein} color="bg-blue-500" />
                    <MacroBar label="Carbs" value={data.nutrition.carbs} color="bg-orange-500" />
                    <MacroBar label="Fat" value={data.nutrition.fats} color="bg-yellow-500" />
                    <div className="flex justify-between text-sm font-bold text-gray-700 pt-2 border-t border-gray-200 mt-2">
                        <span>Calories</span>
                        <span>{data.nutrition.calories}</span>
                    </div>
                </div>
             </div>
             <div className="flex flex-col justify-center">
                 <p className="text-lg text-gray-600 italic leading-relaxed bg-blue-50/50 p-6 rounded-2xl border border-blue-100">
                    "{data.summary}"
                 </p>
             </div>
          </div>

          {/* Pros/Cons */}
          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="bg-emerald-50/50 p-6 rounded-2xl border border-emerald-100">
               <h4 className="font-bold text-emerald-800 mb-4 flex items-center gap-2"><CheckCircle2 size={18}/> Benefits</h4>
               <ul className="space-y-2">
                  {data.benefits.map((item, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full mt-1.5 shrink-0"></span>
                          {item}
                      </li>
                  ))}
               </ul>
            </div>
            <div className="bg-red-50/50 p-6 rounded-2xl border border-red-100">
               <h4 className="font-bold text-red-800 mb-4 flex items-center gap-2"><AlertCircle size={18}/> Consider</h4>
               <ul className="space-y-2">
                  {data.disadvantages.map((item, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                          <span className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5 shrink-0"></span>
                          {item}
                      </li>
                  ))}
               </ul>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap gap-4 border-t border-gray-100 pt-6">
             <button onClick={saveFoodToHistory} className="flex-1 py-3 flex items-center justify-center gap-2 bg-gray-100 hover:bg-gray-200 rounded-xl font-bold text-gray-700 transition-all active:scale-95">
                <Save size={18} /> Save
             </button>
             <button onClick={playFoodSummary} disabled={isPlayingTTS} className="flex-1 py-3 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all shadow-md shadow-blue-200 active:scale-95 disabled:opacity-70 disabled:active:scale-100">
                <Volume2 size={18} className={isPlayingTTS ? 'animate-pulse' : ''} /> {isPlayingTTS ? 'Playing...' : 'Listen'}
             </button>
             <button onClick={shareResult} className="flex-1 py-3 flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold transition-all shadow-md shadow-emerald-200 active:scale-95">
                <Share2 size={18} /> Share
             </button>
          </div>
        </div>
      </div>
    );
  };

  // --- Views ---

  const SymptomCheckerView = () => (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white p-8 rounded-3xl shadow-lg border border-blue-100">
        <div className="flex items-center gap-4 mb-8">
          <div className="p-4 bg-blue-100 text-blue-600 rounded-2xl"><Stethoscope size={32} /></div>
          <div>
             <h2 className="text-2xl font-bold text-gray-900">Symptom Checker</h2>
             <p className="text-gray-500">Describe how you feel for AI analysis</p>
          </div>
        </div>
        <div className="relative">
            <textarea
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
            placeholder="E.g. 'I have a sharp pain in my lower right abdomen that gets worse when I move...'"
            className="w-full h-48 p-6 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all text-gray-700 resize-none text-lg placeholder:text-gray-400"
            />
            <div className="absolute bottom-4 right-4 text-xs text-gray-400">Powered by Gemini 3 Pro</div>
        </div>
        <button
          onClick={runAnalysis}
          disabled={!symptoms || loading}
          className="w-full mt-6 py-4 bg-blue-600 text-white rounded-xl font-bold text-lg hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 disabled:opacity-50 disabled:shadow-none flex items-center justify-center gap-3"
        >
          {loading ? <Loader2 className="animate-spin" /> : <>Analyze Symptoms <Activity size={20} /></>}
        </button>
      </div>
      <ResultDisplay />
    </div>
  );

  const PainMapperView = () => {
    const bodyParts = ['Head', 'Neck', 'Shoulders', 'Chest', 'Upper Back', 'Lower Back', 'Stomach', 'Hips', 'Legs', 'Feet', 'Arms', 'Hands'];
    
    const togglePart = (part: string) => {
      setPainLocations(prev => 
        prev.includes(part) 
          ? prev.filter(p => p !== part)
          : [...prev, part]
      );
    };

    return (
      <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-10">
        <div className="bg-white p-8 rounded-3xl shadow-lg border border-red-100 h-fit">
           <div className="flex items-center gap-4 mb-8">
            <div className="p-4 bg-red-100 text-red-600 rounded-2xl"><Activity size={32} /></div>
            <div>
                <h2 className="text-2xl font-bold text-gray-900">Pain Mapper</h2>
                <p className="text-gray-500">Select all areas that hurt</p>
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-3 mb-8">
            {bodyParts.map(part => {
              const isSelected = painLocations.includes(part);
              return (
                <button
                  key={part}
                  onClick={() => togglePart(part)}
                  className={`py-3 px-2 rounded-xl text-sm font-bold transition-all duration-300 border ${
                    isSelected 
                    ? 'bg-red-500 text-white shadow-lg shadow-red-300 transform scale-105 border-red-500' 
                    : 'bg-white text-gray-600 border-gray-100 hover:border-red-200 hover:bg-red-50'
                  }`}
                >
                  {part}
                </button>
              );
            })}
          </div>

          {painLocations.length > 0 && (
            <div className="animate-fade-in-up p-6 bg-red-50 rounded-2xl border border-red-100">
               <div className="flex justify-between items-center mb-4">
                 <label className="block font-bold text-gray-800">Intensity Level</label>
                 <span className="text-2xl font-bold text-red-600">{painIntensity}</span>
               </div>
               <input 
                 type="range" 
                 min="1" 
                 max="10" 
                 value={painIntensity}
                 onChange={(e) => setPainIntensity(parseInt(e.target.value))}
                 className="w-full h-3 bg-red-200 rounded-lg appearance-none cursor-pointer accent-red-600 mb-2"
               />
               <div className="flex justify-between text-xs font-bold text-red-400 uppercase tracking-wider">
                 <span>Mild</span>
                 <span>Severe</span>
               </div>
               
               <div className="flex gap-3 mt-6">
                 <button
                   onClick={() => setPainLocations([])}
                   disabled={loading}
                   className="flex-1 py-3 bg-white text-red-500 border border-red-200 rounded-xl font-bold hover:bg-red-50 transition-colors flex items-center justify-center gap-2"
                 >
                   <RotateCcw size={18} /> Clear
                 </button>
                 <button
                  onClick={runAnalysis}
                  disabled={loading}
                  className="flex-[2] py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-300 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="animate-spin" /> : `Analyze (${painLocations.length})`}
                </button>
               </div>
            </div>
          )}
        </div>
        <div>
          {result ? (
            <div className="sticky top-28">
              <ResultDisplay />
            </div>
          ) : (
             <div className="h-full min-h-[400px] flex items-center justify-center text-gray-300 p-8 border-3 border-dashed border-gray-200 rounded-3xl bg-gray-50/50">
               <div className="text-center">
                 <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                    <Activity size={32} className="opacity-20" />
                 </div>
                 <p className="font-medium">Select body parts to see analysis</p>
               </div>
             </div>
          )}
        </div>
      </div>
    );
  };

  const ScannerView = ({ type }: { type: 'FOOD' | 'SKIN' }) => {
    const isFood = type === 'FOOD';
    const title = isFood ? 'Food Scanner' : 'Skin Scanner';
    const subtitle = isFood ? 'Get instant nutritional insights' : 'AI dermatological assessment';
    const icon = isFood ? <Utensils size={32} /> : <ScanFace size={32} />;
    const theme = isFood 
        ? { text: 'text-green-600', bg: 'bg-green-100', border: 'border-green-100', btn: 'bg-green-600 hover:bg-green-700 shadow-green-200', ring: 'focus:ring-green-500' } 
        : { text: 'text-purple-600', bg: 'bg-purple-100', border: 'border-purple-100', btn: 'bg-purple-600 hover:bg-purple-700 shadow-purple-200', ring: 'focus:ring-purple-500' };

    return (
      <div className="max-w-3xl mx-auto">
        <div className={`bg-white p-8 rounded-3xl shadow-lg border ${theme.border}`}>
          <div className="flex items-center gap-4 mb-8">
            <div className={`p-4 rounded-2xl ${theme.bg} ${theme.text}`}>{icon}</div>
            <div>
                <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
                <p className="text-gray-500">{subtitle}</p>
            </div>
          </div>
          
          {!inputImage && !isCameraOpen && (
            <div className="space-y-6">
              <div 
                onClick={() => fileInputRef.current?.click()}
                className={`border-3 border-dashed border-gray-200 rounded-3xl p-12 text-center cursor-pointer hover:border-current hover:bg-gray-50 transition-all group ${theme.text}`}
              >
                <input 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                />
                <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm group-hover:scale-110 transition-transform">
                  <Upload className="text-gray-400 group-hover:text-current transition-colors" size={32} />
                </div>
                <h3 className="text-lg font-bold text-gray-700 group-hover:text-gray-900">Click to upload image</h3>
                <p className="text-sm text-gray-500 mt-2 max-w-xs mx-auto">
                  {isFood ? "Take a clear photo of your meal for the best results." : "Upload a well-lit photo of the affected skin area."}
                </p>
              </div>
              
              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-gray-100" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="bg-white px-4 text-gray-400 font-medium">OR</span>
                </div>
              </div>

              <button 
                onClick={startCamera}
                className="w-full py-4 bg-gray-50 border-2 border-gray-100 text-gray-700 rounded-2xl font-bold hover:bg-white hover:border-gray-300 hover:shadow-md transition-all flex items-center justify-center gap-2"
              >
                <Camera size={20} /> Open Camera
              </button>
            </div>
          )}

          {isCameraOpen && (
            <div className="relative rounded-3xl overflow-hidden bg-black aspect-[4/3] shadow-inner">
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
              
              {/* Camera Overlay UI */}
              <div className="absolute inset-0 flex flex-col justify-between p-6">
                  <div className="flex justify-end">
                      <span className="bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1 animate-pulse">
                          <div className="w-2 h-2 bg-white rounded-full"></div> REC
                      </span>
                  </div>
                  <div className="flex justify-center items-center gap-8">
                    <button 
                    onClick={stopCamera}
                    className="p-4 bg-white/20 backdrop-blur-md rounded-full text-white hover:bg-white/30 transition-colors"
                    >
                    <ArrowLeft size={24} />
                    </button>
                    <button 
                    onClick={capturePhoto}
                    className="w-20 h-20 border-4 border-white rounded-full flex items-center justify-center hover:scale-105 transition-transform"
                    >
                        <div className="w-16 h-16 bg-white rounded-full"></div>
                    </button>
                    <div className="w-14"></div> {/* Spacer for balance */}
                  </div>
              </div>
            </div>
          )}

          {inputImage && (
            <div className="relative rounded-3xl overflow-hidden shadow-md group">
               <img src={inputImage.url} alt="Upload preview" className="w-full h-80 object-cover" />
               <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button 
                        onClick={() => { setInputImage(null); setResult(null); setFoodResult(null); }}
                        className="bg-white text-red-500 px-6 py-3 rounded-full font-bold hover:bg-gray-100 transition-colors flex items-center gap-2"
                    >
                        <Trash2 size={18} /> Remove Image
                    </button>
               </div>
            </div>
          )}

          {inputImage && (
             <button
              onClick={runAnalysis}
              disabled={loading}
              className={`w-full mt-8 py-4 text-white rounded-2xl font-bold text-lg transition-all shadow-lg disabled:opacity-70 flex items-center justify-center gap-3 ${theme.btn}`}
            >
              {loading ? <Loader2 className="animate-spin" /> : <>Analyze Image <Activity size={20} /></>}
            </button>
          )}
        </div>
        
        {isFood && foodResult && <FoodResultDisplay data={foodResult} />}
        {!isFood && <ResultDisplay />}

        {/* Food History */}
        {isFood && foodHistory.length > 0 && (
          <div className="mt-16 animate-fade-in-up">
            <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2"><History className="text-gray-400"/> Recent Scans</h3>
                <button onClick={() => {setFoodHistory([]); localStorage.removeItem('aura_food_history')}} className="text-sm text-red-500 font-bold hover:underline">Clear All</button>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {foodHistory.map(item => (
                <div key={item.id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4 hover:shadow-md transition-shadow">
                   <img src={item.imageUrl} alt="History" className="w-20 h-20 rounded-xl object-cover" />
                   <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-1">
                         <h4 className="font-bold text-gray-800 truncate pr-2">{item.result.foodName}</h4>
                      </div>
                      <p className="text-xs text-gray-400 mb-2 flex items-center gap-1"><Clock size={10}/> {new Date(item.date).toLocaleDateString()}</p>
                      <div className="flex gap-2">
                          <span className={`text-xs px-2 py-1 rounded-full font-bold ${item.result.healthScore >= 8 ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                              Score: {item.result.healthScore}
                          </span>
                      </div>
                   </div>
                   <div className="flex flex-col gap-2">
                       <button 
                          onClick={() => { setFoodResult(item.result); setInputImage({base64: '', mimeType: '', url: item.imageUrl}); window.scrollTo(0, 0); }}
                          className="w-8 h-8 flex items-center justify-center rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                       >
                         <Activity size={14} />
                       </button>
                       <button 
                          onClick={() => deleteFromHistory(item.id)}
                          className="w-8 h-8 flex items-center justify-center rounded-full bg-red-50 text-red-500 hover:bg-red-100 transition-colors"
                       >
                         <Trash2 size={14} />
                       </button>
                   </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const NavPill = ({ label, active, onClick, colorClass }: any) => (
    <button
      onClick={onClick}
      className={`relative px-6 py-3 rounded-full text-sm font-bold transition-all duration-300 ${
        active 
          ? `text-white shadow-lg scale-105 ${colorClass}` 
          : 'bg-white text-gray-500 hover:bg-gray-50'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-50 pt-28 pb-12 px-4">
      {/* Header/Nav */}
      <div className="max-w-6xl mx-auto mb-10">
        <button onClick={onBack} className="flex items-center gap-2 text-gray-500 hover:text-aura-primary mb-6 font-bold transition-colors group">
          <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
             <ArrowLeft size={16} /> 
          </div>
          Back to Services
        </button>
        
        <div className="flex flex-wrap gap-3 justify-center mb-10 p-2 bg-gray-200/50 rounded-full w-fit mx-auto backdrop-blur-sm">
          <NavPill 
            label="Symptom Checker" 
            active={activeTool === ServiceTool.SYMPTOM_CHECKER} 
            onClick={() => resetTool(ServiceTool.SYMPTOM_CHECKER)}
            colorClass="bg-blue-600 shadow-blue-300"
          />
          <NavPill 
            label="Pain Mapper" 
            active={activeTool === ServiceTool.PAIN_MAPPER} 
            onClick={() => resetTool(ServiceTool.PAIN_MAPPER)}
            colorClass="bg-red-600 shadow-red-300"
          />
          <NavPill 
            label="Food Scanner" 
            active={activeTool === ServiceTool.FOOD_SCANNER} 
            onClick={() => resetTool(ServiceTool.FOOD_SCANNER)}
            colorClass="bg-green-600 shadow-green-300"
          />
          <NavPill 
            label="Skin Scanner" 
            active={activeTool === ServiceTool.SKIN_SCANNER} 
            onClick={() => resetTool(ServiceTool.SKIN_SCANNER)}
            colorClass="bg-purple-600 shadow-purple-300"
          />
        </div>
      </div>

      {/* Active Content */}
      <div className="animate-fade-in-up">
        {activeTool === ServiceTool.SYMPTOM_CHECKER && <SymptomCheckerView />}
        {activeTool === ServiceTool.PAIN_MAPPER && <PainMapperView />}
        {activeTool === ServiceTool.FOOD_SCANNER && <ScannerView type="FOOD" />}
        {activeTool === ServiceTool.SKIN_SCANNER && <ScannerView type="SKIN" />}
      </div>
    </div>
  );
};

export default ServicesHub;
