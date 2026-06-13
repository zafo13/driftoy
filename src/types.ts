export type TerrainType = 'asphalt' | 'dirt' | 'toytrack';

export type WeatherType = 'sunny' | 'rainy';

export interface GameSettings {
  terrain: TerrainType;
  weather: WeatherType;
  baseSpeed: number; // 0 to 12
  showPlacementZone: boolean;
  guideScale: number; // Multiplier, e.g. 0.5 to 2.5
  gameMode?: 'freeroam' | 'driftscore';
  targetScore?: number;
  targetDistance?: number;
}

export interface WheelConfig {
  frontLeft: { x: number; y: number };
  frontRight: { x: number; y: number };
  rearLeft: { x: number; y: number };
  rearRight: { x: number; y: number };
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number; // 1 down to 0
  decay: number;
  type: 'smoke' | 'spark' | 'rain' | 'ripple' | 'debris';
  angle?: number;
  spinVel?: number;
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  opacity: number;
  life: number;
  color: string;
  width: number;
}
