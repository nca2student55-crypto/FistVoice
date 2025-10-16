
export type HandState = "FIST" | "OPEN" | "PARTIAL" | "UNKNOWN";

export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}
