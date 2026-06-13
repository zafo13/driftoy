import React, { useState, useEffect } from 'react';
import { GameSettings, TerrainType, WeatherType } from './types';
import TrackCanvas from './components/TrackCanvas';
import { audioManager } from './utils/audio';
import { 
  Car, Play, RotateCcw, HelpCircle, Sparkles, 
  Volume2, VolumeX, Eye, Flame, Compass, Cloudy, Gauge
} from 'lucide-react';

const translations = {
  en: {
    welcomeSubtitle: "toy car drift simulator",
    welcomeDesc: "-place your toy car on the screen and start burning the road!-",
    startBtn: "START",
    backBtn: "BACK",
    settingsTitle: "ROAD & EFFECT SETTINGS",
    settingsSubtitle: "DRIFTOY CONFIG",
    tableWarningTitle: "PLACE SCREEN FLAT ON A SURFACE!",
    tableWarningDesc: "Place your physical toy car on the guideline guide, then swipe the road!",
    terrainSec: "1. ROAD (TERRAIN) SELECTION",
    weatherSec: "2. WEATHER CONDITIONS",
    speedSec: "3. SPEED GEAR SETTING",
    guidesToggle: "Show Toy Placement Guidelines",
    startDriving: "START SIMULATION (ACCELERATE!)",
    guideBtn: "How to Play? (Help)",
    asphalt: "Asphalt",
    whiteSmoke: "White Smoke",
    dirt: "Dirt",
    yellowSmoke: "Yellow Smoke",
    toytrack: "Plastic",
    greenSmoke: "Green Smoke",
    sunny: "Sunny",
    rainy: "Rainy",
    slow: "SLOW",
    mid: "MID",
    fast: "FAST!",
    menuBtn: "MENU",
    backToRoad: "RETURN TO ROAD!",
    swipeManual: "🖐️ Swipe the road with your finger to drift!",
    guideModalTitle: "How to Play DRIFTOY?",
    guideStep1Title: "📐 1. Dynamic Wheel Alignment",
    guideStep1Desc: "Place your phone/tablet flat. On simulation start, use the slider to resize the active green guidelines until they match your toy car's wheel distance.",
    guideStep2Title: "🏎️ 2. Ready, GO!",
    guideStep2Desc: "Once calibrated, tap the green 'READY, GO!' button to hide alignment overlays and launch. This keeps your gameplay screen totally clean!",
    guideStep3Title: "🖐️ 3. Swipe to Drift & Turn",
    guideStep3Desc: "Drag your finger horizontally. Colored drift smoke and sparks shoot out exactly from your calibrated wheel positions as the track flows!",
    modalDismiss: "Got it, LET'S DRIFT!",
    dirtDrift: "DIRT DRIFT!",
    asphaltDrift: "BURNING ASPHALT!",
    toyTrackDrift: "PLASTIC DRIFT!",
    speedLabel: "SPEED",
    gearText: "SPEED: ",
    guideScaleSec: "4. PLACEMENT GUIDE SCALE",
    scaleDesc: "Freely scale the alignment dots to match your physical toy car's wheels.",
    guideStep4Title: "💨 4. Terrain Smoke Shaders",
    guideStep4Desc: "Drift smoke colors match your chosen surface: Burning White for Asphalt, Desert Yellow for Dirt, and Glow Neon Green on Plastic!",
    freeRoamBtn: "FREE ROAM 📍",
    driftScoreBtn: "DRIFT SCORE 🏆",
    freeRoamSub: "Open track, no goals",
    driftScoreSub: "Dodge obstacles, set highscore",
    scoreLabel: "SCORE",
    highScoreLabel: "BEST",
    comboLabel: "COMBO",
    burningRoadAlert: "BURNING THE ROAD! 🔥",
    guideStep5Title: "🏆 5. Drift Score & Combos",
    guideStep5Desc: "Avoid red-white cones (-5 pts) and yellow-black barriers (-15 pts). Drift continuously to build multipliers & make the road burn!",
    pauseTitle: "SIMULATION PAUSED",
    pauseResume: "CONTINUE",
    pauseExit: "EXIT TO MAIN MENU"
  },
  tr: {
    welcomeSubtitle: "oyuncak araba drift simülatörü",
    welcomeDesc: "-oyuncak arabanı ekran üzerine koy ve yolu yakmaya başla!-",
    startBtn: "BAŞLA",
    backBtn: "GERİ",
    settingsTitle: "YOL & EFEKT AYARLARI",
    settingsSubtitle: "DRIFTOY AYARLARI",
    tableWarningTitle: "EKRANI DÜZ BİR ZEMİNE KOYUN!",
    tableWarningDesc: "Fiziksel oyuncak arabanızı kılavuz hedefinin üstüne koyun, yolu parmağınızla sürükleyin!",
    terrainSec: "1. YOL (ZEMİN) SEÇİMİ",
    weatherSec: "2. HAVA KOŞULLARI",
    speedSec: "3. HIZ AYARI",
    guidesToggle: "Araç Kılavuz Çizgilerini Göster",
    startDriving: "SİMÜLASYONU BAŞLAT (GAZLA!)",
    guideBtn: "Uygulama Nasıl Kullanılır? (Yardım)",
    asphalt: "Asfalt",
    whiteSmoke: "Beyaz Duman",
    dirt: "Toprak",
    yellowSmoke: "Sarı Duman",
    toytrack: "Plastik",
    greenSmoke: "Yeşil Duman",
    sunny: "Güneşli",
    rainy: "Yağmurlu",
    slow: "YAVAŞ",
    mid: "ORTA",
    fast: "HIZLI!",
    menuBtn: "MENÜ",
    backToRoad: "YOLA DÖN!",
    swipeManual: "🖐️ Parmağınızla yolu kaydırıp drift yapın!",
    guideModalTitle: "DRIFTOY Nasıl Oynanır?",
    guideStep1Title: "📐 1. Dinamik Tekerlek Hizalama",
    guideStep1Desc: "Telefonunuzu/tabletinizi düz koyun. Simülasyonu başlatınca, kaydırıcıyı kullanarak yeşil kılavuz çizgilerini oyuncak arabanızın tekerlek mesafesine göre ayarlayın.",
    guideStep2Title: "🏎️ 2. Hazır, Başla!",
    guideStep2Desc: "Hizalamayı tamamladıktan sonra 'HAZIR, BAŞLA!' butonuna dokunun. Kılavuz paneli otomatik olarak kaybolacak ve oyun alanını tertemiz bırakacaktır!",
    guideStep3Title: "🖐️ 3. Parmağınla Yolu Sürükle",
    guideStep3Desc: "Parmağınızı ekranda sağa/sola sürükleyin. Yol hareket ettikçe, kalibre ettiğiniz tekerlek konumlarından duman ve kıvılcımlar fışkıracaktır!",
    modalDismiss: "Anladım, GAZLA!",
    dirtDrift: "TOPRAK DRIFT!",
    asphaltDrift: "ASFALTI YAKIYOR!",
    toyTrackDrift: "PLASTİK DRIFT!",
    speedLabel: "HIZ",
    gearText: "HIZ: ",
    guideScaleSec: "4. KILAVUZ HİZALAMA ÖLÇEĞİ",
    scaleDesc: "Kılavuz duman noktalarını oyuncağınızın boyutuna göre serbestçe büyütüp küçültün.",
    guideStep4Title: "💨 4. Zemine Göre Değişen Efektler",
    guideStep4Desc: "Seçtiğiniz yola göre duman rengi değişir: Asfatta Beyaz lastik yanığı, Toprakta Sarı çöl dumanı ve plastik yolda Neon Yeşil duman!",
    freeRoamBtn: "SERBEST SÜRÜŞ 📍",
    driftScoreBtn: "SKOR MODU 🏆",
    freeRoamSub: "Sonsuz yol, serbest drift",
    driftScoreSub: "Engellerden kaç, zirve skoru yakala",
    scoreLabel: "SKOR",
    highScoreLabel: "EN YÜKSEK",
    comboLabel: "KOMBO",
    burningRoadAlert: "YOLLARI YAKIYORSUN! 🔥",
    guideStep5Title: "🏆 5. Drift Skor & Kombo",
    guideStep5Desc: "Kırmızı-beyaz konilerden (-5 Puan) ve sarı-siyah bariyerlerden (-15 Puan) kaç. Çarpmadan uzun driftler yaparak yüksek kombolar ve zirve skorlar yap!",
    pauseTitle: "SİMÜLASYON DURDURULDU",
    pauseResume: "DEVAM ET",
    pauseExit: "ANA MENÜYE DÖN"
  }
};

export default function App() {
  const [lang, setLang] = useState<'en' | 'tr'>('en');
  const t = translations[lang];

  const [isDriving, setIsDriving] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isMenuSettingsVisible, setIsMenuSettingsVisible] = useState(false);
  const [showHowToUse, setShowHowToUse] = useState(false);
  const [isDrifting, setIsDrifting] = useState(false);
  const [isOffRoad, setIsOffRoad] = useState(false);
  const [isCalibrating, setIsCalibrating] = useState(true);

  // Scoring in Drift Score mode
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('driftoy_highscore');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [combo, setCombo] = useState(1);
  const [penaltyText, setPenaltyText] = useState<string | null>(null);
  const penaltyTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const triggerPenalty = (amount: number) => {
    setPenaltyText(`-${amount}`);
    if (penaltyTimeoutRef.current) clearTimeout(penaltyTimeoutRef.current);
    penaltyTimeoutRef.current = setTimeout(() => {
      setPenaltyText(null);
    }, 1200);
  };

  useEffect(() => {
    if (score > highScore) {
      setHighScore(Math.floor(score));
      localStorage.setItem('driftoy_highscore', Math.floor(score).toString());
    }
  }, [score, highScore]);

  // Simple, elegant configuration settings
  const [settings, setSettings] = useState<GameSettings>({
    terrain: 'asphalt',
    weather: 'sunny',
    baseSpeed: 6, // Slower default flowing speed (no stop)
    showPlacementZone: true,
    guideScale: 1.0,
    gameMode: 'freeroam',
  });

  // Share mute status locally
  const [isMuted, setIsMuted] = useState(() => audioManager.getMuted());

  const toggleMuteFeedback = () => {
    const nextMuted = !audioManager.getMuted();
    audioManager.setMuted(nextMuted);
    setIsMuted(nextMuted);
  };

  const handleStartDrifting = () => {
    // Synchronously initialize/resume audio context inside a real click event stack
    audioManager.init();
    audioManager.setEngineActive(true, settings.baseSpeed);

    setIsCalibrating(false);
    // Auto-hide guidelines so they are hidden on start to keep simulation clean
    setSettings(prev => ({ ...prev, showPlacementZone: false }));
    // Reset score state
    setScore(0);
    setCombo(1);
    setPenaltyText(null);
  };

  // Synchronize synthesizer audio with real-time driving status and gear adjustments
  useEffect(() => {
    if (isDriving && !isCalibrating && !isPaused) {
      audioManager.setEngineActive(true, settings.baseSpeed);
    } else {
      audioManager.setEngineActive(false);
    }
  }, [isDriving, isCalibrating, isPaused, settings.baseSpeed]);

  // Synchronize screeching tires audio whenever drift starts/ends
  useEffect(() => {
    if (isPaused) {
      audioManager.setDriftActive(false);
    } else {
      audioManager.setDriftActive(isDrifting);
    }
  }, [isDrifting, isDriving, isPaused]);

  // Periodic off-road score penalty in driftscore mode
  useEffect(() => {
    if (!isDriving || isCalibrating || isPaused || settings.gameMode !== 'driftscore' || !isOffRoad) {
      return;
    }

    // Immediate penalty when you first go off-road
    const immediatePenalty = 8;
    setScore(prev => Math.max(0, Math.floor(prev - immediatePenalty)));
    triggerPenalty(immediatePenalty);
    audioManager.playCollisionSound('cone');

    // Periodic penalty for remaining off-road
    const interval = setInterval(() => {
      const stayPenalty = 4;
      setScore(prev => Math.max(0, Math.floor(prev - stayPenalty)));
      triggerPenalty(stayPenalty);
      audioManager.playCollisionSound('cone');
    }, 1200);

    return () => clearInterval(interval);
  }, [isOffRoad, isDriving, isCalibrating, settings.gameMode]);

  return (
    <div className="h-screen h-[100dvh] w-full select-none overflow-hidden bg-neutral-950 text-neutral-100 font-sans flex flex-col antialiased selection:bg-yellow-500 selection:text-black">
      
      {/* 1. COMPACT ARCADE MAIN MENU */}
      {!isDriving ? (
        <div 
          className="flex-1 overflow-y-auto flex flex-col justify-between max-w-md mx-auto w-full px-5"
          style={{
            paddingTop: 'calc(1.5rem + env(safe-area-inset-top))',
            paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))',
            paddingLeft: 'calc(1.25rem + env(safe-area-inset-left))',
            paddingRight: 'calc(1.25rem + env(safe-area-inset-right))',
          }}
        >
          
          {/* Header row with Logo mark and ENG / TUR buttons */}
          <div className="flex justify-between items-center w-full mb-4 px-1 shrink-0">
            <div className="flex items-center gap-1.5 text-[10px] text-neutral-500 font-mono">
              <Sparkles size={11} className="text-yellow-500" />
              <span>DRIFTOY vBETA</span>
            </div>
            <div className="flex bg-white/5 p-0.5 rounded-lg border border-white/5 select-none shrink-0">
              <button
                onClick={() => setLang('en')}
                className={`px-2 py-0.5 text-[9px] font-black font-mono rounded transition-all cursor-pointer ${
                  lang === 'en' 
                    ? 'bg-yellow-500 text-neutral-950 font-extrabold' 
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                ENG
              </button>
              <button
                onClick={() => setLang('tr')}
                className={`px-2 py-0.5 text-[9px] font-black font-mono rounded transition-all cursor-pointer ${
                  lang === 'tr' 
                    ? 'bg-yellow-500 text-neutral-950 font-extrabold' 
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                TUR
              </button>
            </div>
          </div>

          {!isMenuSettingsVisible ? (
            /* STAGE 1: BRANDING SPLASH / WELCOME SCREEN */
            <div className="flex-1 flex flex-col justify-around py-2 text-center animate-fade-in my-auto">
              
              {/* Static Sized Game Logo with NO border/frame or interactive pulsing */}
              <div className="flex flex-col items-center justify-center gap-2">
                <div className="relative w-full max-w-[390px] mx-auto flex items-center justify-center py-2">
                  <img 
                    src="/logo/driftoy_logo.png" 
                    alt="DRIFTOY Logo"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="max-h-80 w-full object-contain relative z-10 drop-shadow-[0_8px_30px_rgba(0,0,0,0.65)]"
                    referrerPolicy="no-referrer"
                  />
                  {/* Visual backup silhouette if file is empty */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5">
                    <Car size={180} className="text-yellow-500 stroke-[1.5]" />
                  </div>
                </div>

                {/* Subtitle direct under logo */}
                <div className="mt-2 text-center">
                  <p className="text-[11px] text-yellow-500/90 font-mono font-bold tracking-[0.25em] uppercase">
                    {t.welcomeSubtitle}
                  </p>
                </div>
              </div>

              {/* Minimal Warm & Casual Desc */}
              <div className="my-6 px-4 text-center">
                <p className="text-sm font-semibold tracking-wide text-neutral-200">
                  {t.welcomeDesc}
                </p>
              </div>

              {/* Simple Side-by-Side Game Modes Selection */}
              <div className="grid grid-cols-2 gap-3 px-1">
                {/* 1. Free Roam Mode Button */}
                <button
                  id="free_roam_game_mode_btn"
                  onClick={() => {
                    setSettings(prev => ({ ...prev, gameMode: 'freeroam' }));
                    setIsMenuSettingsVisible(true);
                  }}
                  className="py-4 px-2 bg-neutral-900 hover:bg-neutral-800 text-white border border-white/10 rounded-xl transition-all duration-150 flex flex-col items-center justify-center cursor-pointer text-center text-[11px] font-mono font-black tracking-wider uppercase"
                >
                  <span>FREE ROAM</span>
                </button>

                {/* 2. Drift Score Mode Button */}
                <button
                  id="drift_score_game_mode_btn"
                  onClick={() => {
                    setSettings(prev => ({ ...prev, gameMode: 'driftscore' }));
                    setIsMenuSettingsVisible(true);
                  }}
                  className="py-4 px-2 bg-yellow-500 hover:bg-yellow-400 text-neutral-950 border border-yellow-500 rounded-xl transition-all duration-150 flex flex-col items-center justify-center cursor-pointer text-center text-[11px] font-mono font-black tracking-wider uppercase"
                >
                  <span>DRIFT SCORE</span>
                </button>
              </div>

            </div>
          ) : (
            /* STAGE 2: ADAPTIVE GAME CONFIGURATION CONTROL HUB */
            <div className="flex-1 flex flex-col justify-between animate-fade-in">
              
              {/* Mini Header bar with back option */}
              <div className="relative text-center pb-2 mb-2">
                <button 
                  onClick={() => setIsMenuSettingsVisible(false)}
                  className="absolute left-0 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-white/5 hover:bg-white/10 text-[9px] font-bold font-mono text-neutral-400 hover:text-white rounded-lg transition-all flex items-center gap-1 border border-white/5 active:scale-95 cursor-pointer"
                >
                  ← {t.backBtn}
                </button>

                <h1 className="text-3xl font-black tracking-tighter text-yellow-500 uppercase select-none font-sans">
                  DRIFTOY
                </h1>
                <p className="text-[9px] text-neutral-400 font-mono tracking-widest uppercase mt-0.5">{t.settingsTitle}</p>
                <div className="mt-1.5 inline-block px-3.5 py-1 rounded-full text-[10px] font-black font-mono border tracking-wider uppercase shadow bg-neutral-900 border-yellow-500/30 text-yellow-400">
                  {settings.gameMode === 'driftscore' ? `🏆 ${t.driftScoreBtn}` : `📍 ${t.freeRoamBtn}`}
                </div>
              </div>


              {/* Core Settings Menu Card Options */}
              <div className="space-y-3.5">

                {/* A. ROAD / TERRAIN SELECTION */}
                <div className="bg-neutral-900 rounded-2xl p-4 border border-white/10 shadow-lg">
                  <div className="flex items-center gap-2 mb-3">
                    <Compass size={16} className="text-yellow-400" />
                    <span className="text-xs font-black tracking-widest font-mono text-white uppercase">{t.terrainSec}</span>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { 
                        id: 'asphalt', 
                        label: t.asphalt, 
                        desc: t.whiteSmoke, 
                        activeColor: 'bg-gradient-to-br from-neutral-700 to-neutral-800 border-neutral-500 text-white font-extrabold ring-2 ring-yellow-500/50 shadow-[0_4px_15px_rgba(255,255,255,0.1)]' 
                      },
                      { 
                        id: 'dirt', 
                        label: t.dirt, 
                        desc: t.yellowSmoke, 
                        activeColor: 'bg-gradient-to-br from-amber-700 to-amber-900 border-amber-600 text-amber-100 font-extrabold ring-2 ring-yellow-500/50 shadow-[0_4px_15px_rgba(245,158,11,0.2)]' 
                      },
                      { 
                        id: 'toytrack', 
                        label: t.toytrack, 
                        desc: t.greenSmoke, 
                        activeColor: 'bg-gradient-to-br from-orange-500 to-red-600 border-orange-500 text-white font-extrabold ring-2 ring-yellow-500/50 shadow-[0_4px_15px_rgba(249,115,22,0.3)]' 
                      },
                    ].map((track) => (
                      <button
                        key={track.id}
                        onClick={() => setSettings(prev => ({ ...prev, terrain: track.id as TerrainType }))}
                        className={`relative overflow-hidden py-3 px-2 rounded-xl border text-center transition-all duration-200 cursor-pointer ${
                          settings.terrain === track.id 
                            ? `${track.activeColor} scale-[1.03] z-10` 
                            : 'bg-neutral-950 border-white/5 text-neutral-400 hover:bg-neutral-800 hover:text-white'
                        }`}
                      >
                        <div className="text-sm font-black tracking-tight">{track.label}</div>
                        <div className="text-[9px] opacity-80 font-mono mt-0.5">{track.desc}</div>
                        
                        {settings.terrain === track.id && (
                          <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* B. WEATHER / ATMOSPHERE SELECTION */}
                <div className="bg-neutral-900 rounded-2xl p-4 border border-white/10 shadow-lg">
                  <div className="flex items-center gap-2 mb-3">
                    <Cloudy size={16} className="text-cyan-400" />
                    <span className="text-xs font-black tracking-widest font-mono text-white uppercase">{t.weatherSec}</span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { 
                        id: 'sunny', 
                        label: t.sunny,
                        activeClass: 'bg-gradient-to-r from-amber-500 to-yellow-500 border-yellow-400 text-neutral-950 font-black shadow-[0_4px_15px_rgba(234,179,8,0.25)]'
                      },
                      { 
                        id: 'rainy', 
                        label: t.rainy,
                        activeClass: 'bg-gradient-to-r from-sky-700 to-blue-800 border-sky-400 text-white font-black shadow-[0_4px_15px_rgba(14,165,233,0.25)]'
                      },
                    ].map((weather) => (
                      <button
                        key={weather.id}
                        onClick={() => setSettings(prev => ({ ...prev, weather: weather.id as WeatherType }))}
                        className={`relative py-3 text-xs font-bold rounded-xl border transition-all duration-200 cursor-pointer ${
                          settings.weather === weather.id 
                            ? `${weather.activeClass} scale-[1.02] z-10` 
                            : 'bg-neutral-950 border-white/5 text-neutral-400 hover:bg-neutral-800 hover:text-white'
                        }`}
                      >
                        {weather.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* C. SPEED GEAR SETTING */}
                <div className="bg-neutral-900 rounded-2xl p-4 border border-white/10 shadow-lg">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Gauge size={16} className="text-emerald-400" />
                      <span className="text-xs font-black tracking-widest font-mono text-white uppercase">{t.speedSec}</span>
                    </div>
                    <span className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono px-2 py-0.5 rounded">
                      {settings.baseSpeed} KM
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { speed: 3, text: t.slow },
                      { speed: 6, text: t.mid },
                      { speed: 10, text: t.fast },
                    ].map((gear) => (
                      <button
                        key={gear.speed}
                        onClick={() => setSettings(prev => ({ ...prev, baseSpeed: gear.speed }))}
                        className={`py-2.5 text-[10px] sm:text-xs font-mono font-bold rounded-xl border transition-all cursor-pointer ${
                          settings.baseSpeed === gear.speed 
                            ? 'bg-yellow-500 border-yellow-500 text-neutral-950 font-black scale-105 shadow-md' 
                            : 'bg-neutral-950 border-white/5 text-neutral-400 hover:bg-neutral-800'
                        }`}
                      >
                        {gear.text}
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              {/* SIMULATION ACTIVE TRIGGER BUTTON */}
              <div className="pt-5">
                <button
                  id="start_driving_main_action"
                  onClick={() => {
                    audioManager.init();
                    setIsDriving(true);
                    setIsCalibrating(true);
                  }}
                  className="w-full py-4 bg-gradient-to-r from-yellow-500 to-yellow-400 hover:from-yellow-400 hover:to-yellow-300 text-neutral-950 text-xs font-black font-mono tracking-widest rounded-2xl transition-all shadow-[0_6px_25px_rgba(234,179,8,0.25)] flex items-center justify-center gap-2 uppercase active:scale-[0.98] outline-none cursor-pointer"
                >
                  <span>🏁 {t.startDriving}</span>
                  <Play size={14} fill="currentColor" />
                </button>
              </div>

              {/* Mini Info Guides trigger */}
              <div className="text-center mt-3">
                <button
                  onClick={() => setShowHowToUse(true)}
                  className="text-[10px] text-neutral-500 hover:text-white font-mono transition-all underline decoration-dotted cursor-pointer"
                >
                  {t.guideBtn}
                </button>
              </div>

            </div>
          )}

        </div>
      ) : (
        
        // 2. FULLSCREEN ARCADE DRIVING SIMULATION
        <div className="flex-1 w-full h-full relative bg-black flex flex-col overflow-hidden">
          
          {/* Broad interactive rolling road drawing module */}
          <div className="absolute inset-0 z-0">
            <TrackCanvas
              isPaused={isPaused}
              settings={{
                ...settings,
                baseSpeed: isCalibrating ? 0 : settings.baseSpeed,
                showPlacementZone: isCalibrating ? true : settings.showPlacementZone
              }}
              onDriftChange={setIsDrifting}
              onOffRoadChange={setIsOffRoad}
              onScoreDelta={(delta) => {
                if (settings.gameMode === 'driftscore') {
                  setScore(prev => prev + delta);
                }
              }}
              onComboChange={(newCombo) => {
                if (settings.gameMode === 'driftscore') {
                  setCombo(newCombo);
                }
              }}
              onCollision={(type) => {
                if (settings.gameMode === 'driftscore') {
                  const amt = type === 'cone' ? 5 : 15;
                  setScore(prev => Math.max(0, Math.floor(prev - amt)));
                  triggerPenalty(amt);
                }
              }}
            />
          </div>

          {/* Top floating minimalist control elements */}
          <div 
            className="absolute left-0 right-0 z-40 flex justify-between items-center pointer-events-none px-2 sm:px-4"
            style={{
              top: 'calc(0.5rem + env(safe-area-inset-top))',
              paddingLeft: 'calc(0.5rem + env(safe-area-inset-left))',
              paddingRight: 'calc(0.5rem + env(safe-area-inset-right))',
            }}
          >
            
            {/* Return to Setup Main Hub Menu & Sound Toggle Control Group */}
            <div className="flex items-center gap-1 sm:gap-2 pointer-events-auto shrink-0">
              <button
                id="hud_return_menu_button"
                onClick={() => {
                  setIsPaused(true);
                }}
                className="p-2 sm:px-4 sm:py-3 bg-yellow-600 hover:bg-yellow-500 text-neutral-950 font-black rounded-xl sm:rounded-2xl shadow-[0_4px_16px_rgba(0,0,0,0.5)] font-mono text-[9px] sm:text-xs tracking-wider transition-all flex items-center justify-center gap-1 uppercase active:scale-95 border border-yellow-500/20 cursor-pointer"
                title="Pause Menu"
              >
                <div className="flex gap-0.5 items-center justify-center mr-0.5">
                  <div className="w-1 h-3 bg-neutral-950 rounded-sm" />
                  <div className="w-1 h-3 bg-neutral-950 rounded-sm" />
                </div>
                <span>{t.menuBtn}</span>
              </button>

              <button
                id="hud_mute_toggle_button"
                onClick={toggleMuteFeedback}
                className="p-2 sm:p-3 bg-neutral-950/90 hover:bg-neutral-900 border border-white/10 rounded-xl sm:rounded-2xl transition-all shadow-[0_4px_16px_rgba(0,0,0,0.6)] text-white flex items-center justify-center active:scale-95 duration-150 cursor-pointer"
                title="Sound Mute/Unmute"
              >
                {isMuted ? (
                  <VolumeX size={13} className="text-red-400 font-bold" />
                ) : (
                  <Volume2 size={13} className="text-yellow-400 font-bold animate-pulse" />
                )}
              </button>
            </div>

            {/* Real-time DRIFT SCORE ARCADE HUD - Fit perfectly between controls with neat spacing */}
            {settings.gameMode === 'driftscore' && !isCalibrating ? (
              <div className="flex flex-col items-center pointer-events-auto select-none scale-[0.74] xs:scale-[0.85] sm:scale-100 transition-all mx-1 shrink min-w-0">
                {/* Scoring Panel Card */}
                <div className="bg-neutral-950/95 border border-yellow-500/25 px-2 sm:px-4 py-1.5 rounded-xl sm:rounded-2xl flex items-center gap-1.5 sm:gap-4 shadow-[0_8px_24px_rgba(0,0,0,0.85),0_0_15px_rgba(234,179,8,0.1)] backdrop-blur-md">
                  {/* Dynamic Score value */}
                  <div className="flex flex-col items-center min-w-[36px] sm:min-w-[65px]">
                    <span className="text-[7px] sm:text-[9px] font-black font-mono text-neutral-400 tracking-wider uppercase leading-none mb-0.5 sm:mb-1">{t.scoreLabel}</span>
                    <span className="text-xs sm:text-lg font-black font-mono text-white tracking-tighter tabular-nums leading-none">
                      {Math.floor(score).toLocaleString()}
                    </span>
                  </div>

                  {/* Divider line */}
                  <div className="h-4 sm:h-5 w-px bg-white/10 mt-1" />

                  {/* Multiplier / Combo factor */}
                  <div className="flex flex-col items-center min-w-[28px] sm:min-w-[45px]">
                    <span className="text-[7px] sm:text-[9px] font-black font-mono text-yellow-500/85 tracking-wider uppercase leading-none mb-0.5 sm:mb-1">{t.comboLabel}</span>
                    <div className="flex items-center gap-0.5">
                      {combo > 1 && <Flame size={8} className="text-orange-500 fill-orange-500 animate-pulse shrink-0" />}
                      <span className={`text-xs sm:text-lg font-black font-mono tracking-tighter leading-none ${combo > 1 ? 'text-orange-500 scale-105' : 'text-neutral-300'}`}>
                        x{combo}
                      </span>
                    </div>
                  </div>

                  {/* Divider line */}
                  <div className="h-4 sm:h-5 w-px bg-white/10 mt-1" />

                  {/* Saved High Score */}
                  <div className="flex flex-col items-center min-w-[36px] sm:min-w-[55px]">
                    <span className="text-[7px] sm:text-[9px] font-black font-mono text-neutral-400 tracking-wider uppercase leading-none mb-0.5 sm:mb-1">{t.highScoreLabel}</span>
                    <span className="text-[9px] sm:text-xs font-black font-mono text-yellow-500 tracking-tighter leading-none">
                      {highScore.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Floating Transient Negative Score Penalty Popups */}
                {penaltyText && (
                  <div className="absolute top-10 text-[8.5px] sm:text-[10px] font-black font-mono text-red-500 bg-red-950/95 border border-red-500/30 px-1.5 py-0.5 rounded-full shadow-md animate-bounce select-none">
                    {penaltyText}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 pointer-events-none" />
            )}

            {/* Right side controls group - Always shows the Guideline Eye toggle */}
            <div className="flex items-center gap-1 sm:gap-2 pointer-events-auto shrink-0">
              {/* Quick Speed Modifiers HUD (Hidden during calibration for complete focus) */}
              {!isCalibrating && (
                <div className="px-1.5 py-1 sm:px-3 sm:py-1.5 bg-neutral-950/95 border border-white/10 rounded-xl sm:rounded-2xl flex items-center gap-1 sm:gap-2.5 shadow-[0_4px_16px_rgba(0,0,0,0.6)] text-[9px] sm:text-xs font-mono font-bold text-white shrink-0">
                  <div className="hidden lg:inline text-neutral-500">{t.gearText}</div>
                  <div className="flex bg-neutral-950 border border-white/5 rounded-lg p-0.5">
                    {[
                      { speed: 3, t: lang === 'tr' ? 'YVŞ' : 'SLW' },
                      { speed: 6, t: lang === 'tr' ? 'ORT' : 'MID' },
                      { speed: 10, t: lang === 'tr' ? 'HIZ' : 'FST' }
                    ].map((g) => (
                      <button
                        key={g.speed}
                        onClick={() => setSettings(p => ({ ...p, baseSpeed: g.speed }))}
                        className={`px-1 py-0.5 sm:px-2 sm:py-1 rounded text-[8px] sm:text-[9px] font-black transition-all cursor-pointer ${
                          settings.baseSpeed === g.speed ? 'bg-yellow-500 text-neutral-950' : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        {g.t}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Standalone Guideline toggle eye icon button is ALWAYS visible */}
              <button
                id="hud_eye_toggle_button"
                onClick={() => setSettings(p => ({ ...p, showPlacementZone: !p.showPlacementZone }))}
                className={`p-2 sm:p-3 rounded-xl sm:rounded-2xl border transition-all shadow-[0_4px_16px_rgba(0,0,0,0.6)] cursor-pointer shrink-0 ${
                  settings.showPlacementZone 
                    ? 'border-emerald-500/85 text-emerald-400 bg-neutral-950/95 hover:bg-neutral-900 shadow-[0_0_12px_rgba(16,185,129,0.2)]' 
                    : 'border-white/10 text-neutral-400 bg-neutral-950/95 hover:text-white'
                }`}
                title={t.guidesToggle}
              >
                <Eye size={13} />
              </button>
            </div>

          </div>

          {/* 1. TOP COMPACT CALIBRATION CONTROLLER PANEL */}
          {isCalibrating && (
            <div className="absolute top-22 left-1/2 -translate-x-1/2 z-40 bg-neutral-950/95 backdrop-blur-md border border-neutral-800 rounded-2xl p-3 w-[92%] max-w-sm shadow-[0_10px_35px_rgba(0,0,0,0.85)] text-white pointer-events-auto flex flex-col gap-2 select-none animate-fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-yellow-400 font-black tracking-widest font-mono text-[9px] uppercase">
                  <Sparkles size={11} className="animate-pulse" />
                  <span>{lang === 'tr' ? 'KILAVUZ ÖLÇEĞİ' : 'GUIDELINE SCALE'}</span>
                </div>
                <span className="text-[10px] font-mono font-black text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 px-2 py-0.5 rounded-lg">
                  %{Math.round(settings.guideScale * 100)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSettings(prev => ({ ...prev, guideScale: Math.max(0.5, Math.round((prev.guideScale - 0.1) * 10) / 10) }))}
                  className="w-10 h-10 flex items-center justify-center bg-neutral-900 border border-white/15 hover:border-yellow-400 text-white rounded-xl transition-all cursor-pointer font-black text-sm active:scale-90"
                >
                  -
                </button>
                <input
                  type="range"
                  min="0.5"
                  max="2.5"
                  step="0.05"
                  value={settings.guideScale}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setSettings(prev => ({ ...prev, guideScale: val }));
                  }}
                  className="flex-1 accent-yellow-400 h-1.5 bg-neutral-900 rounded-lg appearance-none cursor-pointer"
                />
                <button
                  onClick={() => setSettings(prev => ({ ...prev, guideScale: Math.min(2.5, Math.round((prev.guideScale + 0.1) * 10) / 10) }))}
                  className="w-10 h-10 flex items-center justify-center bg-neutral-900 border border-white/15 hover:border-yellow-400 text-white rounded-xl transition-all cursor-pointer font-black text-sm active:scale-90"
                >
                  +
                </button>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() => setSettings(prev => ({ ...prev, guideScale: 1.0 }))}
                  className="text-[9px] text-neutral-500 hover:text-yellow-400 font-mono transition-all underline cursor-pointer"
                >
                  {lang === 'tr' ? 'Varsayılana Sıfırla (%100)' : 'Reset to Default (100%)'}
                </button>
              </div>
            </div>
          )}

          {/* 2. BOTTOM COMPACT "READY, GO!" CALIBRATION LAUNCHER */}
          {isCalibrating && (
            <div className="absolute bottom-12 sm:bottom-16 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-sm pointer-events-auto flex flex-col items-center gap-2 select-none animate-fade-in">
              <button
                onClick={handleStartDrifting}
                className="w-full py-4 bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-400 hover:to-green-400 text-neutral-950 text-xs font-black font-mono tracking-widest rounded-2xl transition-all shadow-[0_8px_30px_rgba(16,185,129,0.4)] flex items-center justify-center gap-2.5 uppercase active:scale-[0.97] outline-none cursor-pointer border border-emerald-300/20 duration-150"
              >
                <span>🏎️ {lang === 'tr' ? 'HAZIR, BAŞLA! 🏁' : 'READY, GO! 🏁'}</span>
              </button>
              <p className="text-[9px] text-neutral-400 text-center font-mono tracking-wide px-4 drop-shadow-lg">
                {lang === 'tr' 
                  ? 'Fiziksel oyuncağını ekrandaki yeşil noktalara yerleştir ve BAŞLA!' 
                  : 'Place your physical toy over the green alignment dots & click GO!'}
              </p>
            </div>
          )}

          {/* combo >= 3 "YOLLARI YAKIYORSUN! 🔥" Big Floating Alert */}
          {settings.gameMode === 'driftscore' && !isCalibrating && combo >= 3 && (
            <div className="absolute top-36 left-1/2 -translate-x-1/2 z-30 pointer-events-none select-none text-center">
              <div className="bg-gradient-to-r from-orange-600 to-yellow-500 text-white font-extrabold text-[10px] sm:text-xs tracking-widest uppercase px-4 py-2 rounded-2xl shadow-[0_0_25px_rgba(249,115,22,0.65)] border border-orange-400/30 flex items-center gap-1.5 animate-pulse">
                <Flame size={13} className="text-yellow-300 fill-yellow-300 animate-bounce" />
                <span>{t.burningRoadAlert}</span>
                <Flame size={13} className="text-yellow-300 fill-yellow-300 animate-bounce" />
              </div>
            </div>
          )}

          {/* Off-Road Warning Indicator */}
          {isOffRoad && !isCalibrating && (
            <div className="absolute top-36 left-1/2 -translate-x-1/2 z-30 pointer-events-none animate-bounce bg-red-600 border border-red-500 text-white px-4 py-2.5 rounded-2xl font-mono font-black text-xs shadow-[0_0_25px_rgba(220,38,38,0.75)] tracking-widest flex items-center gap-2 uppercase">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white"></span>
              </span>
              <span>⚠️ {t.backToRoad}</span>
            </div>
          )}

          {/* Compactized elegant action labels (Hidden during calibration) */}
          {!isCalibrating && (
            <div 
              className="absolute left-1/2 -translate-x-1/2 z-30 pointer-events-none text-center bg-black/65 backdrop-blur-md border border-white/5 py-1.5 px-3 rounded-xl max-w-[260px] w-[90%] shadow-[0_4px_12px_rgba(0,0,0,0.5)] animate-fade-in"
              style={{
                bottom: 'calc(1rem + env(safe-area-inset-bottom))'
              }}
            >
              <span className="text-[9px] text-neutral-400 font-mono tracking-widest uppercase block">
                {t.swipeManual}
              </span>
            </div>
          )}

        </div>
      )}

      {/* 4. IMMERSIVE ARCADE PAUSE MODAL OVERLAY */}
      {isPaused && (
        <div className="fixed inset-0 bg-neutral-950/80 backdrop-blur-md flex items-center justify-center p-5 z-[50] select-none animate-fade-in">
          <div className="bg-neutral-900 border-2 border-yellow-500/30 rounded-3xl max-w-sm w-full p-6 text-white text-center shadow-[0_16px_40px_rgba(0,0,0,0.85),0_0_20px_rgba(234,179,8,0.1)]">
            {/* Animated or pulsing play/pause icon */}
            <div className="mx-auto w-16 h-16 bg-yellow-500/10 rounded-full flex items-center justify-center border border-yellow-500/20 mb-4 animate-pulse">
              <div className="flex gap-1 items-center justify-center">
                <div className="w-2 h-6 bg-yellow-500 rounded-sm" />
                <div className="w-2 h-6 bg-yellow-500 rounded-sm" />
              </div>
            </div>

            <h3 className="text-lg font-black tracking-tight text-yellow-500 uppercase mb-2">
              {t.pauseTitle}
            </h3>
            
            <p className="text-xs text-neutral-400 mb-6 px-2">
              {lang === 'tr' 
                ? 'Simülasyon donduruldu. Kaldığın yerden devam edebilir veya ana menüye dönebilirsin.' 
                : 'The simulation has been frozen. You can resume your run or return to the setup hub.'}
            </p>

            <div className="space-y-3">
              <button
                id="pause_modal_resume_button"
                onClick={() => {
                  setIsPaused(false);
                }}
                className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-400 hover:to-green-400 text-neutral-950 text-xs font-black font-mono tracking-widest rounded-xl transition-all shadow-md flex items-center justify-center gap-2 uppercase active:scale-[0.97] cursor-pointer border border-emerald-300/15"
              >
                <span>{t.pauseResume}</span>
              </button>

              <button
                id="pause_modal_exit_button"
                onClick={() => {
                  setIsDriving(false);
                  setIsPaused(false);
                  setIsDrifting(false);
                  setIsOffRoad(false);
                  setIsCalibrating(true);
                }}
                className="w-full py-3 bg-neutral-950 hover:bg-neutral-900 border border-red-500/30 text-red-500 hover:text-red-400 text-xs font-black font-mono tracking-widest rounded-xl transition-all flex items-center justify-center gap-2 uppercase active:scale-[0.97] cursor-pointer"
              >
                <span>{t.pauseExit}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HOW TO USE GUIDE INFORMATIVE POPUP */}
      {showHowToUse && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-5 z-[99]">
          <div className="bg-[#121212] border-2 border-yellow-500/40 rounded-3xl max-w-xs w-full p-5 text-white relative shadow-[0_0_40px_rgba(234,179,8,0.2)] animate-fade-in">
            <h3 className="text-base font-black flex items-center gap-2 mb-3 tracking-tight text-yellow-500 uppercase">
              <Sparkles size={16} className="text-yellow-400 animate-pulse" />
              <span>{t.guideModalTitle}</span>
            </h3>
            
            <div className="space-y-4 mb-5 text-[10.5px] leading-relaxed text-neutral-300 overflow-y-auto max-h-[60vh] pr-1.5">
              <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                <h4 className="font-extrabold text-neutral-100 uppercase mb-0.5">{t.guideStep1Title}</h4>
                <p>{t.guideStep1Desc}</p>
              </div>

              <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                <h4 className="font-extrabold text-neutral-100 uppercase mb-0.5">{t.guideStep2Title}</h4>
                <p>{t.guideStep2Desc}</p>
              </div>

              <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                <h4 className="font-extrabold text-neutral-100 uppercase mb-0.5">{t.guideStep3Title}</h4>
                <p>{t.guideStep3Desc}</p>
              </div>

              <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                <h4 className="font-extrabold text-neutral-100 uppercase mb-0.5">🎨 4. {t.guideScaleSec}</h4>
                <p>{t.scaleDesc}</p>
              </div>

              <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                <h4 className="font-extrabold text-neutral-100 uppercase mb-0.5">{t.guideStep4Title}</h4>
                <p>{t.guideStep4Desc}</p>
              </div>

              <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                <h4 className="font-extrabold text-neutral-100 uppercase mb-0.5">{t.guideStep5Title}</h4>
                <p>{t.guideStep5Desc}</p>
              </div>
            </div>

            <button
              onClick={() => setShowHowToUse(false)}
              className="w-full py-2 px-4 bg-yellow-500 hover:bg-yellow-400 text-neutral-950 font-black text-[10px] tracking-wider rounded-xl transition-all cursor-pointer select-none"
            >
              {t.modalDismiss}
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
