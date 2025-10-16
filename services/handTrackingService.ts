
import type { HandState, Landmark } from '../types';

// --- Gesture Recognition Logic ---

function isFingerCurled(landmarks: Landmark[], fingerIndex: number): boolean {
    const tipIndex = fingerIndex * 4 + 4;
    const pipIndex = fingerIndex * 4 + 2;

    const tipY = landmarks[tipIndex].y;
    const pipY = landmarks[pipIndex].y;

    return tipY > pipY;
}

function isThumbCurled(landmarks: Landmark[]): boolean {
    const thumbTip = landmarks[4];
    const thumbIp = landmarks[3];
    const indexMcp = landmarks[5];

    const distance = Math.abs(thumbTip.x - indexMcp.x);
    return distance < 0.05 && thumbTip.y > thumbIp.y;
}

export function getHandState(landmarks: Landmark[]): HandState {
    if (!landmarks || landmarks.length !== 21) {
        return "UNKNOWN";
    }

    const fingersCurled = [
        isThumbCurled(landmarks),
        isFingerCurled(landmarks, 1), // Index
        isFingerCurled(landmarks, 2), // Middle
        isFingerCurled(landmarks, 3), // Ring
        isFingerCurled(landmarks, 4)  // Pinky
    ];

    const curledCount = fingersCurled.filter(c => c).length;

    if (curledCount >= 4) return "FIST";
    if (curledCount <= 1) return "OPEN";
    return "PARTIAL";
}


// --- Gesture State Management (Debouncing) ---

export class GestureStateManager {
    public currentState: HandState = "UNKNOWN";
    private stateBuffer: HandState[] = [];
    private stabilityFrames: number;

    constructor(stabilityFrames: number = 5) {
        this.stabilityFrames = stabilityFrames;
    }

    update(newState: HandState): { changed: boolean; state: HandState } {
        if (newState === "PARTIAL" || (newState === "UNKNOWN" && this.currentState !== "UNKNOWN")) {
            // Ignore partial states or transient UNKNOWNs to avoid flicker
            return { changed: false, state: this.currentState };
        }

        this.stateBuffer.push(newState);
        if (this.stateBuffer.length > this.stabilityFrames) {
            this.stateBuffer.shift();
        }

        if (this.stateBuffer.length < this.stabilityFrames) {
            return { changed: false, state: this.currentState };
        }

        const stateCounts: Record<string, number> = {};
        this.stateBuffer.forEach(s => {
            stateCounts[s] = (stateCounts[s] || 0) + 1;
        });

        const dominantState = Object.keys(stateCounts).reduce((a, b) => 
            stateCounts[a] > stateCounts[b] ? a : b
        ) as HandState;
        
        const isDominantEnough = stateCounts[dominantState] >= this.stabilityFrames -1;

        if (isDominantEnough && this.currentState !== dominantState) {
            this.currentState = dominantState;
            return { changed: true, state: dominantState };
        }
        
        return { changed: false, state: this.currentState };
    }
    
    reset() {
        this.currentState = "UNKNOWN";
        this.stateBuffer = [];
    }
}
