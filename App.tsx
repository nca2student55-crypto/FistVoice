
import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { HandState } from './types';
import { getHandState, GestureStateManager } from './services/handTrackingService';

// Declare global variables from CDN scripts for TypeScript
declare const Tone: any;
declare const Hands: any;
declare const drawConnectors: any;
declare const drawLandmarks: any;
declare const HAND_CONNECTIONS: any;

// --- Helper Components (defined outside main component to prevent re-renders) ---

const LoadingSpinner: React.FC = () => (
    <div className="flex flex-col items-center justify-center gap-4">
        <div className="w-16 h-16 border-4 border-t-cyan-400 border-gray-600 rounded-full animate-spin"></div>
        <p className="text-lg text-gray-300">Initializing system...</p>
    </div>
);

const StatusIndicator: React.FC<{ label: string; value: string; active: boolean }> = ({ label, value, active }) => (
    <div className="flex items-center gap-3 bg-gray-800/50 backdrop-blur-sm px-4 py-2 rounded-lg">
        <span className="text-sm font-medium text-gray-400">{label}</span>
        <span className={`text-sm font-bold uppercase transition-colors ${active ? 'text-cyan-400' : 'text-gray-200'}`}>
            {value}
        </span>
    </div>
);

const MicrophoneIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"></path>
        <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
        <line x1="12" x2="12" y1="19" y2="22"></line>
    </svg>
);

const HandIcon: React.FC<{ className?: string }> = ({ className }) => (
     <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"></path>
        <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2"></path>
        <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"></path>
        <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h2.3"></path>
    </svg>
);

// --- Main Application Component ---

export default function App() {
    type AppStatus = 'idle' | 'loading' | 'running' | 'error';
    const [status, setStatus] = useState<AppStatus>('idle');
    const [handState, setHandState] = useState<HandState>('UNKNOWN');
    const [isAutotuneActive, setIsAutotuneActive] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const handsRef = useRef<any>(null);
    const audioFxRef = useRef<any>(null);
    const gestureStateManagerRef = useRef<GestureStateManager>(new GestureStateManager(5));
    // FIX: The `useRef<number>()` call requires an initial value. Provide `null` and update the type to `number | null`.
    const animationFrameIdRef = useRef<number | null>(null);

    const onResults = useCallback((results: any) => {
        const canvasCtx = canvasRef.current?.getContext('2d');
        if (!canvasCtx || !canvasRef.current) return;

        canvasCtx.save();
        canvasCtx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

        if (results.multiHandLandmarks && results.multiHandLandmarks[0]) {
            const landmarks = results.multiHandLandmarks[0];
            drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, { color: '#FFFFFF', lineWidth: 2 });
            drawLandmarks(canvasCtx, landmarks, { color: '#06b6d4', lineWidth: 1, radius: 4 });

            const currentGesture = getHandState(landmarks);
            const { changed, state } = gestureStateManagerRef.current.update(currentGesture);
            setHandState(state);

            if (changed) {
                const isAutotuneNow = state === 'FIST';
                setIsAutotuneActive(isAutotuneNow);
                if (audioFxRef.current?.pitchShift) {
                    audioFxRef.current.pitchShift.wet.rampTo(isAutotuneNow ? 1 : 0, 0.2);
                    if(isAutotuneNow) audioFxRef.current.autoFilter.start(); else audioFxRef.current.autoFilter.stop();
                }
            }
        } else {
            const { changed, state } = gestureStateManagerRef.current.update('UNKNOWN');
            if (state !== 'UNKNOWN' && changed) {
                setHandState('UNKNOWN');
                setIsAutotuneActive(false);
                if (audioFxRef.current?.pitchShift) {
                    audioFxRef.current.pitchShift.wet.rampTo(0, 0.2);
                    audioFxRef.current.autoFilter.stop();
                }
            }
        }
        canvasCtx.restore();
    }, []);

    const animate = useCallback(async () => {
        if (videoRef.current && handsRef.current && videoRef.current.readyState >= 3) {
            await handsRef.current.send({ image: videoRef.current });
        }
        animationFrameIdRef.current = requestAnimationFrame(animate);
    }, []);

    const startSession = async () => {
        setStatus('loading');
        setError(null);

        try {
            // 1. Initialize Tone.js
            await Tone.start();
            Tone.context.lookAhead = 0.01;

            const mic = new Tone.UserMedia();
            const pitchShift = new Tone.PitchShift({ pitch: 5, windowSize: 0.08 });
            const autoFilter = new Tone.AutoFilter({ frequency: 4, depth: 0.6, baseFrequency: 200, octaves: 2.6 });
            const reverb = new Tone.Reverb({ decay: 1.5, wet: 0.2 });

            pitchShift.wet.value = 0; // Start with effect off
            mic.chain(pitchShift, autoFilter, reverb, Tone.Destination);
            
            await mic.open();
            mic.volume.value = -Infinity; // Mute direct monitoring
            
            audioFxRef.current = { mic, pitchShift, autoFilter, reverb };
            
            // 2. Initialize MediaPipe Hands
            const hands = new Hands({
                locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/${file}`,
            });
            hands.setOptions({
                maxNumHands: 1,
                modelComplexity: 0,
                minDetectionConfidence: 0.7,
                minTrackingConfidence: 0.5,
            });
            hands.onResults(onResults);
            await hands.initialize();
            handsRef.current = hands;

            // 3. Setup Webcam Stream
            if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { width: 640, height: 480 },
                    audio: { echoCancellation: true, noiseSuppression: true }
                });
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current.onloadedmetadata = () => {
                        if (canvasRef.current && videoRef.current) {
                           canvasRef.current.width = videoRef.current.videoWidth;
                           canvasRef.current.height = videoRef.current.videoHeight;
                        }
                        // Start animation loop
                        animationFrameIdRef.current = requestAnimationFrame(animate);
                        setStatus('running');
                    };
                }
            } else {
                throw new Error("getUserMedia is not supported by your browser.");
            }
        } catch (err) {
            console.error("Initialization failed:", err);
            setError(err instanceof Error ? err.message : "An unknown error occurred.");
            setStatus('error');
        }
    };

    useEffect(() => {
        return () => {
            // Cleanup function
            if (animationFrameIdRef.current) {
                cancelAnimationFrame(animationFrameIdRef.current);
            }
            if (videoRef.current?.srcObject) {
                const stream = videoRef.current.srcObject as MediaStream;
                stream.getTracks().forEach(track => track.stop());
            }
            if (audioFxRef.current?.mic) {
                audioFxRef.current.mic.close();
            }
            if (handsRef.current) {
                handsRef.current.close();
            }
            // Don't close Tone.context in cleanup - it causes issues with React StrictMode
            // The browser will clean it up when the page is closed
        };
    }, []);

    return (
        <main className="min-h-screen w-full flex flex-col items-center justify-center p-4">
            <div className="w-full max-w-2xl mx-auto relative flex flex-col items-center">
                <h1 className="text-3xl font-bold text-center mb-1 bg-gradient-to-r from-cyan-400 to-blue-500 text-transparent bg-clip-text">
                    Gesture Autotune
                </h1>
                <p className="text-gray-400 text-center mb-4">Control your voice with a simple hand gesture.</p>

                <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden shadow-2xl shadow-cyan-500/10 bg-gray-800 flex items-center justify-center">
                    {status === 'idle' && (
                        <div className="z-20 text-center">
                            <button
                                onClick={startSession}
                                className="bg-cyan-500 hover:bg-cyan-400 text-white font-bold py-3 px-6 rounded-lg transition-transform transform hover:scale-105 shadow-lg shadow-cyan-500/30"
                            >
                                Start Session
                            </button>
                             <p className="text-xs text-gray-400 mt-4 max-w-xs">
                                This will request access to your webcam and microphone. Make sure you are in a well-lit room.
                            </p>
                        </div>
                    )}
                    {status === 'loading' && <LoadingSpinner />}
                    {status === 'error' && (
                        <div className="z-20 text-center p-4 bg-red-900/50 rounded-lg">
                           <h3 className="text-red-400 font-semibold mb-2">An Error Occurred</h3>
                           <p className="text-red-200 text-sm">{error}</p>
                           <button onClick={() => setStatus('idle')} className="mt-4 bg-gray-600 px-4 py-2 rounded-md text-sm hover:bg-gray-500">Try Again</button>
                        </div>
                    )}
                    {(status === 'running' || status === 'loading') && (
                        <>
                            <video
                                ref={videoRef}
                                autoPlay
                                playsInline
                                className="absolute top-0 left-0 w-full h-full object-cover transform -scale-x-100"
                            ></video>
                            <canvas
                                ref={canvasRef}
                                className="absolute top-0 left-0 w-full h-full object-cover transform -scale-x-100"
                            ></canvas>
                        </>
                    )}
                </div>

                {status === 'running' && (
                    <div className="mt-4 w-full flex justify-center items-center gap-4 flex-wrap">
                        <div className={`flex items-center gap-2 p-2 rounded-full transition-all ${isAutotuneActive ? 'bg-cyan-500/20' : 'bg-gray-800/50'}`}>
                           <div className={`p-2 rounded-full transition-colors ${isAutotuneActive ? 'bg-cyan-500 text-white' : 'bg-gray-700 text-gray-300'}`}>
                                <MicrophoneIcon className="w-5 h-5"/>
                            </div>
                            <span className={`pr-3 font-semibold transition-colors ${isAutotuneActive ? 'text-cyan-300' : 'text-gray-200'}`}>
                                AUTOTUNE: {isAutotuneActive ? 'ON' : 'OFF'}
                            </span>
                        </div>
                        <div className="flex items-center gap-2 p-2 rounded-full bg-gray-800/50">
                           <div className="p-2 rounded-full bg-gray-700 text-gray-300">
                                <HandIcon className="w-5 h-5"/>
                           </div>
                            <span className="pr-3 font-semibold text-gray-200">
                                GESTURE: {handState === 'UNKNOWN' ? '...' : handState}
                            </span>
                        </div>
                    </div>
                )}
            </div>
            <footer className="text-center text-gray-600 text-xs mt-8">
                <p>Powered by Google MediaPipe and Tone.js</p>
            </footer>
        </main>
    );
}