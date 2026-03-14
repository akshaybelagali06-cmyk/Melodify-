import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Howl } from 'howler';

import {
  Heart, Search, Upload, Play, Pause, SkipBack, SkipForward,
  Shuffle, Repeat, Volume2, VolumeX, Volume1, X, Music
} from 'lucide-react';
import { toast, Toaster } from 'react-hot-toast';

// --- STYLES ---
const ANIMATIONS = `
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .5; } }
@keyframes float { 
  0%, 100% { transform: translateY(0) rotate(0deg); } 
  50% { transform: translateY(-20px) rotate(10deg); } 
}
@keyframes fadeInUp { 
  from { opacity: 0; transform: translateY(20px); } 
  to { opacity: 1; transform: translateY(0); } 
}
@keyframes equalizer1 { 0%, 100% { height: 8px; } 50% { height: 20px; } }
@keyframes equalizer2 { 0%, 100% { height: 14px; } 50% { height: 6px; } }
@keyframes equalizer3 { 0%, 100% { height: 10px; } 50% { height: 22px; } }
@keyframes glow { 
  0%, 100% { box-shadow: 0 0 10px #7c3aed; } 
  50% { box-shadow: 0 0 25px #ec4899, 0 0 40px #7c3aed; } 
}
@keyframes pulse-border { 
  0%, 100% { border-color: #7c3aed; } 
  50% { border-color: #ec4899; } 
}

.animate-pulse { animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }

.stagger-fade-in {
  animation: fadeInUp 0.5s ease forwards;
}

.glass {
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.gradient-text {
  background: linear-gradient(to right, #7c3aed, #ec4899);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.gradient-bg {
  background: linear-gradient(to right, #7c3aed, #ec4899);
}

.hero-gradient {
  background: linear-gradient(to right, #7c3aed, #ec4899, #f97316);
}
`;

// --- YOUTUBE CONFIG ---
const YT_KEY = "your_youtube_api_key_here";
const YT_BASE = "https://www.googleapis.com/youtube/v3";

function mapYouTubeTrack(item) {
  const snippet = item.snippet;
  const videoId = item.id?.videoId || item.id;

  const thumb = snippet.thumbnails?.maxres?.url
    || snippet.thumbnails?.high?.url
    || snippet.thumbnails?.medium?.url
    || `https://picsum.photos/seed/${videoId}/200/200`;

  return {
    id: videoId,
    name: snippet.title
      .replace(/\(Official.*?\)/gi, '')
      .replace(/\[.*?\]/g, '')
      .replace(/- Official.*$/gi, '')
      .trim(),
    artist: snippet.channelTitle
      .replace(/ - Topic$/i, '')
      .replace(/VEVO$/i, '')
      .trim(),
    album: "",
    duration: 0,
    audio: videoId,        // videoId for YouTube player
    image: thumb,
    language: "",
    year: snippet.publishedAt?.slice(0,4) || "",
    isYouTube: true,
    isLocal: false
  };
}

async function ytSearch(query) {
  try {
    const res = await fetch(
      `${YT_BASE}/search?part=snippet&q=${encodeURIComponent(query + " official audio")}&type=video&videoCategoryId=10&maxResults=50&key=${YT_KEY}`
    );
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    return (data.items || []).map(mapYouTubeTrack);
  } catch(e) {
    console.error("YT Search error:", e);
    return [];
  }
}

async function ytTrending() {
  try {
    const res = await fetch(
      `${YT_BASE}/videos?part=snippet&chart=mostPopular&videoCategoryId=10&regionCode=IN&maxResults=50&key=${YT_KEY}`
    );
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    return (data.items || []).map(item => mapYouTubeTrack({
      ...item,
      id: { videoId: item.id }
    }));
  } catch(e) {
    console.error("YT Trending error:", e);
    return [];
  }
}

async function ytByMood(mood) {
  return ytSearch(mood + " music");
}

const MOODS = [
  { label: "All 🎵",       query: null },
  { label: "Chill 🌙",     query: "lofi chill relaxing" },
  { label: "Happy ☀️",     query: "happy feel good pop" },
  { label: "Focus 🎯",     query: "focus study lo-fi beats" },
  { label: "Energetic ⚡", query: "workout gym energy pump" },
  { label: "Bollywood 🎬", query: "bollywood hit songs 2024 2025" },
  { label: "Sad 🌧️",       query: "sad emotional hindi songs" },
  { label: "Party 🎉",     query: "party dance club hits" },
  { label: "Sleep 😴",     query: "sleep calm ambient music" },
  { label: "Punjabi 🔥",   query: "punjabi hits 2025" },
  { label: "Rock 🎸",      query: "rock classic hits" },
  { label: "Jazz 🎷",      query: "jazz smooth cafe" }
];

const FALLBACK = [
  { id: "T94PHkuyd8c", name: "Tum Hi Ho", artist: "Arijit Singh", album: "Aashiqui 2", duration: 261, audio: "T94PHkuyd8c", image: "https://i.ytimg.com/vi/T94PHkuyd8c/maxresdefault.jpg", language: "hindi", year: "2013", isYouTube: true, isLocal: false },
  { id: "BddP6PYo2gs", name: "Kesariya", artist: "Arijit Singh", album: "Brahmastra", duration: 271, audio: "BddP6PYo2gs", image: "https://i.ytimg.com/vi/BddP6PYo2gs/maxresdefault.jpg", language: "hindi", year: "2022", isYouTube: true, isLocal: false },
  { id: "fHI8X4OXluQ", name: "Blinding Lights", artist: "The Weeknd", album: "After Hours", duration: 200, audio: "fHI8X4OXluQ", image: "https://i.ytimg.com/vi/fHI8X4OXluQ/maxresdefault.jpg", language: "english", year: "2020", isYouTube: true, isLocal: false },
  { id: "TUVcZfQe-Kw", name: "Levitating", artist: "Dua Lipa", album: "Future Nostalgia", duration: 203, audio: "TUVcZfQe-Kw", image: "https://i.ytimg.com/vi/TUVcZfQe-Kw/maxresdefault.jpg", language: "english", year: "2020", isYouTube: true, isLocal: false },
  { id: "gvyUuxdRdW4", name: "Raataan Lambiyan", artist: "Jubin Nautiyal", album: "Shershaah", duration: 237, audio: "gvyUuxdRdW4", image: "https://i.ytimg.com/vi/gvyUuxdRdW4/maxresdefault.jpg", language: "hindi", year: "2021", isYouTube: true, isLocal: false },
  { id: "5Eqb_-j3FDA", name: "Pasoori", artist: "Ali Sethi x Shae Gill", album: "Coke Studio", duration: 224, audio: "5Eqb_-j3FDA", image: "https://i.ytimg.com/vi/5Eqb_-j3FDA/maxresdefault.jpg", language: "punjabi", year: "2022", isYouTube: true, isLocal: false },
  { id: "vRXZj0DzXIA", name: "Peaches", artist: "Justin Bieber", album: "Justice", duration: 200, audio: "vRXZj0DzXIA", image: "https://i.ytimg.com/vi/vRXZj0DzXIA/maxresdefault.jpg", language: "english", year: "2021", isYouTube: true, isLocal: false },
  { id: "JGwWNGJdvx8", name: "Shape of You", artist: "Ed Sheeran", album: "Divide", duration: 233, audio: "JGwWNGJdvx8", image: "https://i.ytimg.com/vi/JGwWNGJdvx8/maxresdefault.jpg", language: "english", year: "2017", isYouTube: true, isLocal: false }
];


const AUDIO_FALLBACK = "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3";

// --- UTILS ---
const formatTime = (secs) => {
  const mins = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${mins}:${s.toString().padStart(2, '0')}`;
};

// --- SUB-COMPONENTS ---
const SkeletonCard = () => (
  <div className="flex flex-col p-3 rounded-2xl glass animate-pulse">
    <div className="aspect-square rounded-xl bg-white/10 mb-3"></div>
    <div className="h-4 w-3/4 bg-white/10 rounded mb-2"></div>
    <div className="h-3 w-1/2 bg-white/10 rounded"></div>
  </div>
);

const TrackCard = React.memo(({ track, index, isCurrent, isPlaying, onPlay, onToggleFavorite, isFavorite }) => {
  return (
    <div
      className="group relative flex flex-col p-3 rounded-2xl glass hover:scale-105 transition-all duration-300 stagger-fade-in cursor-pointer"
      style={{ animationDelay: `${index * 50}ms` }}
      onClick={() => onPlay(track)}
    >
      <div className={`relative aspect-square rounded-xl overflow-hidden mb-3 border-2 transition-colors ${isCurrent ? 'animate-[pulse-border_2s_infinite]' : 'border-transparent'}`}>
        <img
          src={track.image || `https://picsum.photos/seed/${track.id}/200/200`}
          alt={track.name}
          className="w-full h-full object-cover"
        />
        {track.isLocal ? (
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-purple-600/80 text-[10px] font-bold uppercase tracking-wider">
            📁 Local
          </div>
        ) : (
          <div className={`absolute top-2 left-2 text-xs px-1.5 py-0.5 rounded-full font-medium ${
            track.language === 'hindi' ? 'bg-orange-500/20 text-orange-400' :
            track.language === 'english' ? 'bg-blue-500/20 text-blue-400' :
            track.language === 'punjabi' ? 'bg-green-500/20 text-green-400' :
            'bg-zinc-500/20 text-zinc-400'
          }`}>
            {track.language ? track.language.substring(0, 2).toUpperCase() : 'SO'}
          </div>
        )}

        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <div className="w-12 h-12 rounded-full gradient-bg flex items-center justify-center shadow-xl">
            {isCurrent && isPlaying ? <Pause fill="white" /> : <Play fill="white" className="ml-1" />}
          </div>
        </div>
        {isCurrent && isPlaying && (
          <div className="absolute bottom-2 right-2 flex items-end gap-0.5 h-6">
            <div className="w-1 bg-white animate-[equalizer1_0.8s_infinite] rounded-full"></div>
            <div className="w-1 bg-white animate-[equalizer2_1.2s_infinite] rounded-full"></div>
            <div className="w-1 bg-white animate-[equalizer3_1s_infinite] rounded-full"></div>
          </div>
        )}
      </div>
      <div className="flex justify-between items-start">
        <div className="flex-1 min-w-0 pr-2">
          <h3 className="font-bold text-white truncate text-sm">{track.name}</h3>
          <p className="text-zinc-400 text-[11px] truncate">{track.artist}</p>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onToggleFavorite(track.id); }}
          className="text-zinc-500 hover:text-pink-500 transition-colors pt-1"
        >
          <Heart size={16} fill={isFavorite ? "#ec4899" : "none"} color={isFavorite ? "#ec4899" : "currentColor"} />
        </button>
      </div>
      <div className="flex justify-between items-center mt-2">
        <span className="text-zinc-500 text-[10px] uppercase font-bold tracking-tighter">{track.year || ''}</span>
        <span className="text-zinc-500 text-[10px]">{formatTime(track.duration || 0)}</span>
      </div>
    </div>
  );
});







export default function App() {
  // --- STATE ---
  const [tracks, setTracks] = useState([]);
  const [localTracks, setLocalTracks] = useState([]);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [seek, setSeek] = useState(0);
  const [duration, setDuration] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeMood, setActiveMood] = useState("All 🎵");
  const [favorites, setFavorites] = useState([]);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState([]);

  const [isLoading, setIsLoading] = useState(false);

  const howlRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const ytReadyRef = useRef(false);
  const searchTimeoutRef = useRef(null);

  // --- YOUTUBE SETUP ---
  useEffect(() => {
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }

    window.onYouTubeIframeAPIReady = () => {
      ytPlayerRef.current = new window.YT.Player('yt-player', {
        height: '1',
        width: '1',
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          enablejsapi: 1,
          modestbranding: 1
        },
        events: {
          onReady: () => { ytReadyRef.current = true; },
          onStateChange: (e) => {
            if (e.data === 0) nextTrack(); // YT.PlayerState.ENDED
            if (e.data === 1) setIsPlaying(true); // YT.PlayerState.PLAYING
            if (e.data === 2) setIsPlaying(false); // YT.PlayerState.PAUSED
          }
        }
      });
    };
  }, []);

  // Update seek/duration for YouTube
  useEffect(() => {
    const interval = setInterval(() => {
      if (ytPlayerRef.current && isPlaying && currentTrack?.isYouTube) {
        const current = ytPlayerRef.current.getCurrentTime?.() || 0;
        const total = ytPlayerRef.current.getDuration?.() || 0;
        setSeek(Math.floor(current));
        setDuration(Math.floor(total));
      }
    }, 500);
    return () => clearInterval(interval);
  }, [isPlaying, currentTrack]);

  // --- API LOGIC (YOUTUBE) ---
  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const result = await ytTrending();
        setTracks(result.length > 0 ? result : FALLBACK);
      } catch {
        setTracks(FALLBACK);
        toast.error("Could not reach YouTube. Using offline tracks.");
      }
      setIsLoading(false);
    }
    load();
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setIsLoading(true);
      ytTrending().then(r => { 
        setTracks(r.length > 0 ? r : FALLBACK);
        setIsLoading(false); 
      }).catch(() => {
        setTracks(FALLBACK);
        setIsLoading(false);
      });
      return;
    }

    setIsLoading(true);
    const timer = setTimeout(async () => {
      try {
        const result = await ytSearch(searchQuery);
        setTracks(result);
      } catch {
        toast.error("Search failed. Check your connection.");
      }
      setIsLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleMoodClick = useCallback(async (mood) => {
    setActiveMood(mood.label);
    setSearchQuery("");
    setIsLoading(true);
    try {
      if (!mood.query) {
        const r = await ytTrending();
        setTracks(r);
      } else {
        const r = await ytByMood(mood.query);
        setTracks(r);
      }
    } catch {
      toast.error("Could not reach YouTube. Check your connection.");
    }
    setIsLoading(false);
  }, []);



  async function debugAPI() {
    console.log("Testing YouTube API directly...");
    try {
      const r = await fetch(`${YT_BASE}/search?part=snippet&q=arijit&type=video&key=${YT_KEY}`);
      const d = await r.json();
      console.log("YouTube response:", d);
      if (d.error) toast.error("API error: " + d.error.message);
      else toast.success("API working! Check console.");
    } catch(e) {
      console.log("YouTube failed:", e.message);
      toast.error("API failed: " + e.message);
    }
  }





  // --- COMBINED TRACK LIST ---
  // Always show local uploads at top, API tracks below
  const displayTracks = useMemo(() => {
    return [...localTracks, ...tracks];
  }, [localTracks, tracks]);


  // --- AUDIO LOGIC ---
  const playTrack = useCallback((track) => {
    console.log("🎵 Playing:", track.name, "| Source:", track.isYouTube ? "YouTube" : "Local");
    
    // Stop previous YouTube
    if (ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.stopVideo();
    }
    // Stop previous Howler
    if (howlRef.current) {
      howlRef.current.unload();
    }

    if (track.isYouTube) {
      if (!ytPlayerRef.current || !ytReadyRef.current) {
        toast.error("Player not ready yet...");
        return;
      }
      ytPlayerRef.current.loadVideoById(track.audio);
      ytPlayerRef.current.playVideo();
      setCurrentTrack(track);
      setIsPlaying(true);
    } else {
      const sound = new Howl({
        src: [track.audio || track.url || AUDIO_FALLBACK],
        html5: true,
        format: ['mp3'],
        volume: isMuted ? 0 : volume,
        onplay: () => {
          setIsPlaying(true);
          setDuration(sound.duration());
          startSeekInterval();
        },
        onpause: () => {
          setIsPlaying(false);
          stopSeekInterval();
        },
        onend: () => {
          if (repeat) sound.play();
          else nextTrack();
        }
      });

      howlRef.current = sound;
      setCurrentTrack(track);
      sound.play();
    }
  }, [isMuted, volume, repeat, displayTracks]); // displayTracks needed for nextTrack call


  const togglePlay = useCallback(() => {
    if (!currentTrack) {
      if (displayTracks.length > 0) playTrack(displayTracks[0]);
      return;
    }

    if (currentTrack.isYouTube) {
      if (isPlaying) ytPlayerRef.current.pauseVideo();
      else ytPlayerRef.current.playVideo();
      setIsPlaying(!isPlaying);
    } else {
      if (isPlaying) howlRef.current.pause();
      else howlRef.current.play();
    }
  }, [currentTrack, displayTracks, playTrack, isPlaying]);



  const nextTrack = useCallback(() => {
    if (displayTracks.length === 0) return;
    let nextIndex;
    if (shuffle) {
      nextIndex = Math.floor(Math.random() * displayTracks.length);
    } else {
      const currentIndex = displayTracks.findIndex(t => t.id === currentTrack?.id);
      nextIndex = (currentIndex + 1) % displayTracks.length;
    }
    playTrack(displayTracks[nextIndex]);
  }, [displayTracks, shuffle, currentTrack, playTrack]);

  const prevTrack = useCallback(() => {
    if (displayTracks.length === 0) return;
    const currentIndex = displayTracks.findIndex(t => t.id === currentTrack?.id);
    const prevIndex = (currentIndex - 1 + displayTracks.length) % displayTracks.length;
    playTrack(displayTracks[prevIndex]);
  }, [displayTracks, currentTrack, playTrack]);




  const handleSeekChange = (e) => {
    const val = parseFloat(e.target.value);
    setSeek(val);
    if (currentTrack?.isYouTube) {
      if (ytPlayerRef.current) ytPlayerRef.current.seekTo(val, true);
    } else if (howlRef.current) {
      howlRef.current.seek(val);
    }
  };

  const handleVolumeChange = (e) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    setIsMuted(val === 0);
    if (currentTrack?.isYouTube) {
      if (ytPlayerRef.current) ytPlayerRef.current.setVolume(val * 100);
    } else if (howlRef.current) {
      howlRef.current.volume(val);
    }
  };

  const toggleMute = () => {
    const newMute = !isMuted;
    setIsMuted(newMute);
    const vol = newMute ? 0 : volume;
    if (currentTrack?.isYouTube) {
      if (ytPlayerRef.current) ytPlayerRef.current.setVolume(vol * 100);
    } else if (howlRef.current) {
      howlRef.current.volume(vol);
    }
  };


  const startSeekInterval = () => {
    stopSeekInterval();
    seekIntervalRef.current = setInterval(() => {
      if (howlRef.current && isPlaying) {
        setSeek(howlRef.current.seek());
      }
    }, 500);
  };

  const stopSeekInterval = () => {
    if (seekIntervalRef.current) clearInterval(seekIntervalRef.current);
  };

  const toggleFavorite = useCallback((id) => {
    setFavorites(prev => {
      if (prev.includes(id)) {
        return prev.filter(fid => fid !== id);
      } else {
        toast.success("Added to favorites ❤️");
        return [...prev, id];
      }
    });
  }, []);




  // --- UPLOAD LOGIC ---
  const handleFileUpload = useCallback((e) => {
    const files = Array.from(e.target.files);
    const newTracks = files.map(file => ({
      id: Date.now() + Math.random(),
      name: file.name.replace(/\.[^/.]+$/, ""),
      artist: "Local Artist",
      duration: 0,
      genre: "local",
      url: URL.createObjectURL(file),
      isLocal: true
    }));
    setLocalTracks(prev => [...prev, ...newTracks]);
    setUploadedFiles(prev => [...prev, ...files.map(f => f.name)]);
    toast.success(`${files.length} tracks uploaded!`);
  }, []);


  return (
    <div className="min-h-screen pb-32">
      <style>{ANIMATIONS}</style>
      <Toaster position="top-right" />

      {/* NAVBAR */}
      <nav className="fixed top-0 w-full z-50 glass px-6 h-20 flex items-center justify-between">
        <div className="text-2xl font-bold gradient-text flex items-center gap-2">
          <Music size={28} className="text-purple-500" />
          Melodify
        </div>

        <div className="relative max-w-md w-full mx-8">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={18} />
          <input
            type="text"
            placeholder="Search songs, artists..."
            className="w-full bg-white/5 border border-white/10 rounded-full py-2.5 pl-12 pr-6 text-sm focus:outline-none focus:border-purple-500/50 transition-colors"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {isLoading && (
            <div className="absolute top-11 left-6 flex items-center gap-2 text-xs text-zinc-500 animate-pulse">
              <span className="w-1 h-1 rounded-full bg-red-500"></span>
              Searching YouTube...
            </div>
          )}

        </div>




        <div className="flex items-center gap-4">
          <button
            onClick={debugAPI}
            className="text-zinc-500 hover:text-white px-3 py-1.5 rounded-full border border-white/10 text-xs font-bold transition-colors"
          >
            🔧 Test API
          </button>

          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="gradient-bg hover:scale-105 active:scale-95 transition-all px-6 py-2.5 rounded-full font-medium flex items-center gap-2 shadow-lg shadow-purple-500/20"
          >
            <Upload size={18} />
            <span>Upload</span>
          </button>
        </div>

      </nav>

      <main className="pt-24 px-6 max-w-[1400px] mx-auto">
        {/* HERO */}
        <div className="relative w-full h-48 rounded-3xl hero-gradient overflow-hidden flex items-center px-12 mb-8 shadow-2xl">
          <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-20">
            <span className="absolute text-4xl animate-[float_4s_infinite]" style={{ top: '20%', left: '10%' }}>♪</span>
            <span className="absolute text-5xl animate-[float_6s_infinite_reverse]" style={{ top: '60%', left: '40%' }}>♫</span>
            <span className="absolute text-3xl animate-[float_5s_infinite]" style={{ top: '10%', left: '80%' }}>♬</span>
            <span className="absolute text-4xl animate-[float_7s_infinite_reverse]" style={{ top: '70%', left: '90%' }}>♩</span>
          </div>
          <div className="relative z-10">
            <h1 className="text-5xl font-black mb-2 drop-shadow-lg">Discover Your Sound</h1>
            <p className="text-white/80 font-medium mb-4">80 Million Songs · Full Quality · Zero Ads · Forever Free</p>
            <div className="flex gap-4">
              <button
                className="bg-white text-black px-8 py-2.5 rounded-full font-bold hover:bg-zinc-200 transition-colors flex items-center gap-2 shadow-xl"
                onClick={() => {
                  if (displayTracks.length > 0) {
                    const randomIdx = Math.floor(Math.random() * displayTracks.length);
                    setShuffle(true);
                    playTrack(displayTracks[randomIdx]);
                  }
                }}
              >
                <Shuffle size={18} fill="black" />
                Play All
              </button>
            </div>
          </div>
        </div>

        {/* SECTION HEADING */}
        <h2 className="text-white font-bold text-xl mb-4">
          {isLoading ? "⏳ Loading..." :
           searchQuery ? `🔍 Results for '${searchQuery}'` :
           activeMood !== "All 🎵" ? `🎵 ${activeMood} Hits` :
           "🔥 Trending Now"}
        </h2>


        {/* MOOD PILLS */}

        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-6">
          {MOODS.map(mood => (
            <button
              key={mood.label}
              onClick={() => handleMoodClick(mood)}
              className={`whitespace-nowrap px-6 py-2 rounded-full font-medium transition-all duration-300 ${activeMood === mood.label
                  ? 'gradient-bg text-white shadow-lg shadow-purple-500/30'
                  : 'glass text-zinc-400 hover:text-white hover:bg-white/10'
                }`}
            >
              {mood.label}
            </button>
          ))}
        </div>


        {/* TRACK GRID */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-6">
          {isLoading ? (
            <>
              {Array(10).fill(0).map((_, i) => <SkeletonCard key={i} />)}
              <div className="col-span-full pt-4 text-center opacity-50">
                <p className="text-zinc-500 text-xs font-medium">Loading from YouTube...</p>
              </div>
            </>

          ) : (
            displayTracks.map((track, idx) => (
              <TrackCard 
                key={track.id} 
                track={track} 
                index={idx} 
                isCurrent={currentTrack?.id === track.id}
                isPlaying={isPlaying}
                onPlay={playTrack}
                onToggleFavorite={toggleFavorite}
                isFavorite={favorites.includes(track.id)}
              />
            ))

          )}
          {!isLoading && displayTracks.length === 0 && (
            <div className="col-span-full py-20 text-center">
              <Search className="mx-auto text-zinc-700 mb-4" size={48} />
              <p className="text-zinc-500 text-lg">No tracks found matching "{searchQuery}"</p>
            </div>
          )}
        </div>

      </main>

      {/* PLAYER BAR */}
      <div className="fixed bottom-0 w-full glass bg-black/80 backdrop-blur-3xl border-t border-white/10 h-28 z-50 px-10 grid grid-cols-[30%_40%_30%] items-center">
        {/* Left: Track Info */}
        <div className="flex items-center min-w-0">


          {currentTrack ? (
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative group shrink-0">
                <img
                  src={currentTrack.image}
                  className="w-16 h-16 rounded-2xl object-cover border border-white/10 shadow-lg group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl flex items-center justify-center">
                  <Music size={20} className="text-white animate-pulse" />
                </div>
              </div>

              <div className="min-w-0 mr-4">
                <h4 className="text-white font-bold truncate text-base leading-tight mb-1">{currentTrack.name}</h4>
                <div className="flex items-center gap-2">
                  <p className="text-zinc-400 text-xs truncate font-medium">{currentTrack.artist}</p>
                  {currentTrack.isLocal && <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/10 text-zinc-400 font-bold uppercase tracking-tighter">Local</span>}
                </div>
              </div>
              <button 
                onClick={() => toggleFavorite(currentTrack.id)} 
                className="transition-all hover:scale-110 active:scale-90 p-2 rounded-full hover:bg-white/5 shrink-0"
              >
                <Heart size={22} fill={favorites.includes(currentTrack?.id) ? "#f43f5e" : "none"} color={favorites.includes(currentTrack?.id) ? "#f43f5e" : "#71717a"} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-4 text-zinc-600 grayscale opacity-50">
              <div className="w-16 h-16 rounded-2xl bg-white/5 border-2 border-dashed border-white/20 flex items-center justify-center">
                <Music size={28} />
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-bold uppercase tracking-widest">No Track</p>
                <p className="text-xs font-medium">Select to play</p>
              </div>
            </div>
          )}
        </div>

        {/* Center: Controls (Grid Item 2) */}
        <div className="flex flex-col items-center px-4">


          <div className="flex items-center gap-8 mb-3">
            <button
              onClick={() => setShuffle(!shuffle)}
              className={`transition-colors ${shuffle ? 'text-purple-500 drop-shadow-[0_0_8px_rgba(124,58,237,0.5)]' : 'text-zinc-500 hover:text-white'}`}
            >
              <Shuffle size={18} />
            </button>
            <button onClick={prevTrack} className="text-zinc-400 hover:text-white transition-colors">
              <SkipBack fill="currentColor" size={24} />
            </button>
            <button
              onClick={togglePlay}
              className="w-12 h-12 rounded-full gradient-bg flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-all"
            >
              {isPlaying ? <Pause fill="white" size={24} /> : <Play fill="white" size={24} className="ml-1" />}
            </button>
            <button onClick={nextTrack} className="text-zinc-400 hover:text-white transition-colors">
              <SkipForward fill="currentColor" size={24} />
            </button>
            <button
              onClick={() => setRepeat(!repeat)}
              className={`transition-colors ${repeat ? 'text-purple-500 drop-shadow-[0_0_8px_rgba(124,58,237,0.5)]' : 'text-zinc-500 hover:text-white'}`}
            >
              <Repeat size={18} />
            </button>
          </div>
          <div className="w-full flex items-center gap-3">
            <span className="text-zinc-500 text-[10px] w-10 text-right">{formatTime(seek)}</span>
            <div className="flex-1 relative h-6 flex items-center group">
              <input
                type="range"
                min="0"
                max={duration || 100}
                value={seek}
                onChange={handleSeekChange}
                className="w-full h-1.5 rounded-full bg-white/10 appearance-none cursor-pointer overflow-hidden"
                style={{
                  background: `linear-gradient(to right, #7c3aed 0%, #ec4899 ${(seek / (duration || 100)) * 100}%, rgba(255,255,255,0.1) ${(seek / (duration || 100)) * 100}%, rgba(255,255,255,0.1) 100%)`
                }}
              />
            </div>
            <span className="text-zinc-500 text-[10px] w-10">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Right: Volume & Equ (Grid Item 3) */}
        <div className="flex items-center justify-end gap-8">

          {isPlaying && (
            <div className="flex items-end gap-1 h-8 opacity-60">
              {[0.7, 1, 0.8, 0.9].map((s, i) => (
                <div 
                  key={i}
                  className="w-1.5 bg-gradient-to-t from-purple-500 to-pink-500 rounded-full"
                  style={{ 
                    height: `${s * 100}%`,
                    animation: `equalizer${(i % 3) + 1} ${0.6 + i * 0.1}s infinite ease-in-out` 
                  }}
                />
              ))}
            </div>
          )}
          <div className="flex items-center gap-4 bg-white/5 px-5 py-3 rounded-2xl border border-white/5">
            <button onClick={toggleMute} className="text-zinc-400 hover:text-white transition-colors">
              {isMuted || volume === 0 ? <VolumeX size={22} /> : volume < 0.5 ? <Volume1 size={22} /> : <Volume2 size={22} />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={handleVolumeChange}
              className="w-28 h-1.5 rounded-full bg-white/10 appearance-none cursor-pointer accent-purple-500"
              style={{
                background: `linear-gradient(to right, #7c3aed 0%, #ec4899 ${volume * 100}%, rgba(255,255,255,0.1) ${volume * 100}%, rgba(255,255,255,0.1) 100%)`
              }}
            />
          </div>
        </div>
      </div>


      {/* UPLOAD MODAL */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-6">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
            onClick={() => setIsUploadModalOpen(false)}
          ></div>
          <div className="relative glass rounded-[2.5rem] p-10 w-full max-w-md shadow-2xl animate-[fadeInUp_0.4s_ease-out]">
            <button
              onClick={() => setIsUploadModalOpen(false)}
              className="absolute top-6 right-6 text-zinc-500 hover:text-white p-2 rounded-full hover:bg-white/5 transition-colors"
            >
              <X size={24} />
            </button>

            <div className="text-center mb-10">
              <h2 className="text-3xl font-black mb-2">Upload Music</h2>
              <p className="text-zinc-400">Share your local tracks with Melodify</p>
            </div>

            <label className="group flex flex-col items-center justify-center w-full p-12 rounded-[2rem] border-2 border-dashed border-white/10 hover:border-purple-500/50 hover:bg-white/5 transition-all duration-300 cursor-pointer mb-8">
              <div className="w-16 h-16 rounded-2xl bg-purple-500/10 flex items-center justify-center text-purple-500 group-hover:scale-110 transition-transform mb-4">
                <Upload size={32} />
              </div>
              <p className="text-lg font-bold text-white mb-1">Drop MP3s here</p>
              <p className="text-sm text-zinc-500 font-medium">or click to browse</p>
              <input
                type="file"
                className="hidden"
                accept=".mp3,.wav,.ogg,.flac"
                multiple
                onChange={handleFileUpload}
              />
            </label>

            {uploadedFiles.length > 0 && (
              <div className="max-h-40 overflow-y-auto pr-2 no-scrollbar mb-8">
                <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3">Recently Added</p>
                <div className="space-y-2">
                  {uploadedFiles.map((name, i) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-white/5 text-sm">
                      <div className="flex items-center gap-3">
                        <Music size={16} className="text-purple-400" />
                        <span className="truncate w-48 font-medium">{name}</span>
                      </div>
                      <X size={14} className="text-zinc-600 hover:text-red-400 cursor-pointer" onClick={() => setUploadedFiles(uploadedFiles.filter((_, idx) => idx !== i))} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={() => setIsUploadModalOpen(false)}
              className="w-full gradient-bg py-4 rounded-2xl font-black text-lg shadow-xl shadow-purple-500/20 active:scale-95 transition-transform"
            >
              Done
            </button>
          </div>
        </div>
      )}
      <div 
        id="yt-player" 
        style={{position:'fixed', bottom:-300, left:-300, width:1, height:1, opacity:0, pointerEvents:'none'}}
      />
    </div>
  );
}
