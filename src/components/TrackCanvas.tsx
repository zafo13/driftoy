import React, { useRef, useEffect, useState } from 'react';
import { TerrainType, WeatherType, GameSettings, WheelConfig, Particle, SkidMark } from '../types';
import { audioManager } from '../utils/audio';

interface Obstacle {
  id: number;
  type: 'cone' | 'barrier';
  offset: number; // relative to center road
  y: number; // scrolled down position
  collided: boolean;
  vx?: number;
  vy?: number;
  rotation?: number;
  rotVel?: number;
  alpha?: number;
}

interface TrackCanvasProps {
  settings: GameSettings;
  isPaused?: boolean;
  onDriftChange: (isDrifting: boolean) => void;
  onOffRoadChange?: (isOffRoad: boolean) => void;
  onCollision?: (type: 'cone' | 'barrier') => void;
  onScoreDelta?: (delta: number) => void;
  onComboChange?: (combo: number) => void;
  onStageFinished?: (finalScore: number) => void;
  currentDistanceOutput?: (dist: number) => void;
}

export default function TrackCanvas({
  settings,
  isPaused = false,
  onDriftChange,
  onOffRoadChange,
  onCollision,
  onScoreDelta,
  onComboChange,
  onStageFinished,
  currentDistanceOutput,
}: TrackCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Reference to tracker state check
  const isPausedRef = useRef(isPaused);
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  // References to track settings and active simulation coordinates
  const settingsRef = useRef(settings);
  const roadScrollYRef = useRef(0);
  const steeringXRef = useRef(0); // target lateral offset driven by finger drag (-300 to 300)
  const animSteeringXRef = useRef(0); // smooth interpolated steering position
  const roadCurveRef = useRef(0); // scrolling curves
  const curveTimerRef = useRef(0);
  const curveSpeedRef = useRef(0);

  // Obstacles states tracking
  const obstaclesRef = useRef<Obstacle[]>([]);
  const lastSpawnScrollRef = useRef(0);
  const obstacleIdCounterRef = useRef(0);

  // Combo and drift speed tracks
  const driftFramesRef = useRef(0);
  const nonDriftFramesRef = useRef(0);
  const currentComboRef = useRef(1);

  // Callbacks state change cache to prevent high frequency React updates
  const lastDriftStateReportedRef = useRef<boolean | null>(null);
  const lastOffRoadStateReportedRef = useRef<boolean | null>(null);
  const accumulatedScoreDeltaRef = useRef<number>(0);
  const stageFinishedFiredRef = useRef(false);

  // Touch drag states
  const isDraggingRef = useRef(false);
  const lastTouchXRef = useRef(0);
  const lastTouchYRef = useRef(0);
  const dragVelocityRef = useRef(0); // tracks speed of sideways finger movement

  // Particle & Skidmark memory buffers
  const particlesRef = useRef<Particle[]>([]);
  const skidmarksRef = useRef<SkidMark[]>([]);

  // Callback references to prevent recreation of simulation loop on every render
  const onDriftChangeRef = useRef(onDriftChange);
  const onOffRoadChangeRef = useRef(onOffRoadChange);
  const onCollisionRef = useRef(onCollision);
  const onScoreDeltaRef = useRef(onScoreDelta);
  const onComboChangeRef = useRef(onComboChange);
  const onStageFinishedRef = useRef(onStageFinished);
  const currentDistanceOutputRef = useRef(currentDistanceOutput);

  useEffect(() => {
    onDriftChangeRef.current = onDriftChange;
    onOffRoadChangeRef.current = onOffRoadChange;
    onCollisionRef.current = onCollision;
    onScoreDeltaRef.current = onScoreDelta;
    onComboChangeRef.current = onComboChange;
    onStageFinishedRef.current = onStageFinished;
    currentDistanceOutputRef.current = currentDistanceOutput;
  }, [
    onDriftChange,
    onOffRoadChange,
    onCollision,
    onScoreDelta,
    onComboChange,
    onStageFinished,
    currentDistanceOutput
  ]);

  // Dynamic Wheel bounds are defined inside the render loop based on GameSettings.guideScale

  useEffect(() => {
    settingsRef.current = settings;
    // Cap velocity flow based on the terrain or base speeds
  }, [settings]);

  useEffect(() => {
    obstaclesRef.current = [];
    lastSpawnScrollRef.current = 0;
    driftFramesRef.current = 0;
    nonDriftFramesRef.current = 0;
    currentComboRef.current = 1;
    lastDriftStateReportedRef.current = null;
    lastOffRoadStateReportedRef.current = null;
    accumulatedScoreDeltaRef.current = 0;
    stageFinishedFiredRef.current = false;
    roadScrollYRef.current = 0;
  }, [settings.gameMode, settings.showPlacementZone, settings.terrain, settings.weather]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    // Resize Handler with high density fallback
    const handleResize = () => {
      if (!canvas || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    // Interaction Gestures on Touch/Mouse (steers the road underneath of the phone screen)
    const handlePointerDown = (clientX: number, clientY: number) => {
      if (isPausedRef.current) return;
      // Unsuspend audio context upon direct physical user finger/mouse touch (critical for tablet browser security flags)
      audioManager.init();
      isDraggingRef.current = true;
      lastTouchXRef.current = clientX;
      lastTouchYRef.current = clientY;
      dragVelocityRef.current = 0;
    };

    const handlePointerMove = (clientX: number, clientY: number) => {
      if (isPausedRef.current) return;
      if (!isDraggingRef.current) return;
      
      const w = canvas.width;
      // Widen the road slightly to give comfortable clearance for obstacles (510 instead of 490, w * 0.86 instead of 0.84)
      const roadWidth = Math.min(Math.max(w * 0.86, 316), 510);
      const maxSteering = roadWidth / 2 - 10;
      
      // Horizontal slide calculation - highly optimized sensitivity for steady, fair steering control
      // Normalize sensitivity dynamically so that drag feels comfortable and perfectly weighted on both phone and tablet
      const sensitivity = w > 600 ? 0.35 : 0.50;
      const dx = (clientX - lastTouchXRef.current) * sensitivity;
      steeringXRef.current = Math.min(Math.max(steeringXRef.current + dx, -maxSteering), maxSteering);
      dragVelocityRef.current = Math.abs(dx);
      
      lastTouchXRef.current = clientX;
      lastTouchYRef.current = clientY;
    };

    const handlePointerUp = () => {
      isDraggingRef.current = false;
    };

    // Attach Mouse Events
    const onMouseDown = (e: MouseEvent) => handlePointerDown(e.clientX, e.clientY);
    const onMouseMove = (e: MouseEvent) => handlePointerMove(e.clientX, e.clientY);
    const onMouseUp = () => handlePointerUp();

    // Attach Touch Events
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchEnd = () => handlePointerUp();

    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('mouseleave', onMouseUp);

    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: true });
    canvas.addEventListener('touchend', onTouchEnd);

    // SIMULATION ENGINE GRAPHICS LOOP
    const renderLoop = () => {
      const activeSettings = settingsRef.current;
      const w = canvas.width;
      const h = canvas.height;

      // Lock game physics update step to a steady 1.0 index, matching freeroam mode perfectly
      const dt = 1.0;

      // Dynamic Wheel bounds calculated from current guide scale setting
      const currentScale = activeSettings.guideScale || 1.0;
      const targetWheelX = 50 * currentScale;
      const targetWheelY = 65 * currentScale;

      // Flow speed rate (moderated speed - not too fast)
      // BaseSpeed scale: 0 to 12. Let's make the pixels/frame scroll speed highly comfortable
      const currentScrollSpeed = activeSettings.baseSpeed * 0.45;

      // Smooth horizontal center scrolling interpolation - damped inertia scaled with delta-time 'dt'
      if (!isPausedRef.current) {
        // Dynamic steering latency / traction slip factor (slippery under wet/loose weather)
        let lerpFactor = 0.095;
        if (activeSettings.terrain === 'asphalt') {
          // Asfalt ve güneşli normal kontrol, yağmurlu kaygan
          lerpFactor = activeSettings.weather === 'rainy' ? 0.06 : 0.095;
        } else if (activeSettings.terrain === 'dirt') {
          // Toprak güneşli de olsa kaygan kontrol, yağmurlu ise daha kaygan
          lerpFactor = activeSettings.weather === 'rainy' ? 0.035 : 0.05;
        } else if (activeSettings.terrain === 'toytrack') {
          // Plastik kaygan ve hızlı kontrol (hız faste sabit), yağmurlu ise daha kaygan
          lerpFactor = activeSettings.weather === 'rainy' ? 0.025 : 0.04;
        }

        animSteeringXRef.current += (steeringXRef.current - animSteeringXRef.current) * Math.min(1.0, lerpFactor * dt);

        // Random road curvature shifts over distance scaled with dt
        curveTimerRef.current += 0.006 * dt;
        if (activeSettings.baseSpeed > 0) {
          roadCurveRef.current = Math.sin(curveTimerRef.current) * 120 * Math.sin(curveTimerRef.current * 0.5);
        }

        // Progress distance scaled with dt
        roadScrollYRef.current += currentScrollSpeed * dt;

        // Dispatch distance progress to parent HUD
        if (currentDistanceOutputRef.current) {
          currentDistanceOutputRef.current(Math.floor(roadScrollYRef.current));
        }

        // Check if finished stage distance goal
        if (activeSettings.gameMode === 'driftscore' && activeSettings.targetDistance && onStageFinishedRef.current) {
          if (roadScrollYRef.current >= activeSettings.targetDistance + 100) {
            if (!stageFinishedFiredRef.current) {
              stageFinishedFiredRef.current = true;
              // Set paused to prevent further frames
              isPausedRef.current = true;
              onStageFinishedRef.current(0);
            }
          }
        }
      }

      // Clean whole canvas
      ctx.clearRect(0, 0, w, h);

      // Define central geometry early (widened road: 510 max, w * 0.86 ratio)
      const roadWidth = Math.min(Math.max(w * 0.86, 316), 510);
      const roadCenterY = h / 2;
      const roadCenterX = w / 2;
      const cx = w / 2;
      const cy = h * 0.58;

      // Complete road geometry coordinates taking curves into consideration
      const getRoadOffsetAtY = (screenY: number) => {
        // Curvatures create neat bending roads
        const depthFactor = (screenY - roadCenterY) / h;
        return animSteeringXRef.current + roadCurveRef.current * Math.sin((screenY + roadScrollYRef.current) * 0.0035);
      };

      // 1. CHOOSE BACKGROUND COLOR ACCORDING TO CURRENT TERRAIN TYPE
      if (activeSettings.terrain === 'dirt') {
        // Vibrant, rich, lively vegetation green background
        ctx.fillStyle = '#1b5e20';
      } else if (activeSettings.terrain === 'toytrack') {
        // Deep warm playroom wood tile background to contrast bright hotwheels orange track
        ctx.fillStyle = '#1c1410';
      } else {
        // Realistic industrial concrete gray
        ctx.fillStyle = '#4b5563';
      }
      ctx.fillRect(0, 0, w, h);

      // Draw sophisticated visual patterns for each environment on the sides of the road
      if (activeSettings.terrain === 'toytrack') {
        // Draw colorful toy bricks (LEGO style) on the floor
        const numToys = 14;
        for (let i = 0; i < numToys; i++) {
          const sx = (Math.sin(i * 45.1) * 0.5 + 0.5) * w;
          const sy = ((Math.sin(i * 22.3) * 0.5 + 0.5) * h + roadScrollYRef.current * 0.65) % h;

          const offset = getRoadOffsetAtY(sy);
          const roadLeft = roadCenterX - roadWidth / 2 + offset;
          const roadRight = roadCenterX + roadWidth / 2 + offset;

          // Scatter bricks only outside the orange toy track
          if (sx < roadLeft - 45 || sx > roadRight + 45) {
            const brickWidth = 26;
            const brickHeight = 16;
            const brickColor = i % 3 === 0 ? '#ef4444' : i % 3 === 1 ? '#3b82f6' : '#eab308'; // Red, Blue, Yellow blocks

            ctx.save();
            ctx.fillStyle = brickColor;
            ctx.strokeStyle = 'rgba(0,0,0,0.15)';
            ctx.lineWidth = 1.5;
            
            // Draw plastic brick block
            ctx.beginPath();
            if (ctx.roundRect) {
              ctx.roundRect(sx - brickWidth/2, sy - brickHeight/2, brickWidth, brickHeight, 3);
            } else {
              ctx.rect(sx - brickWidth/2, sy - brickHeight/2, brickWidth, brickHeight);
            }
            ctx.fill();
            ctx.stroke();

            // Draw lego studs
            ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.beginPath();
            ctx.arc(sx - 6, sy - 3, 2.5, 0, Math.PI * 2);
            ctx.arc(sx + 6, sy - 3, 2.5, 0, Math.PI * 2);
            ctx.arc(sx - 6, sy + 3, 2.5, 0, Math.PI * 2);
            ctx.arc(sx + 6, sy + 3, 2.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
          }
        }
      } else if (activeSettings.terrain === 'dirt') {
        // High contrast energetic and bright natural lawn layout
        const numGrassClumps = 80;
        for (let si = 0; si < numGrassClumps; si++) {
          const sx = (Math.sin(si * 23.45) * 0.5 + 0.5) * w;
          const sy = ((Math.sin(si * 127.65) * 0.5 + 0.5) * h + roadScrollYRef.current) % h;
          
          // Ensure it's safely outside the active dirt track boundaries
          const offset = getRoadOffsetAtY(sy);
          const roadLeft = roadCenterX - roadWidth / 2 + offset;
          const roadRight = roadCenterX + roadWidth / 2 + offset;
          
          if (sx < roadLeft - 20 || sx > roadRight + 20) {
            // Pick bright energetic green coloring
            const isBrightVeg = si % 3 === 0;
            ctx.fillStyle = isBrightVeg ? '#39e75f' : '#10b91e';

            // Draw micro blade/clump shapes for pristine aesthetic depth
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx - 2, sy - 8);
            ctx.lineTo(sx + 1, sy);
            ctx.lineTo(sx + 3, sy - 9);
            ctx.lineTo(sx + 3, sy);
            ctx.fill();

            // Tiny wild colorful blossoms (red, yellow) inside the meadow for a vibrant experience
            if (si % 8 === 0) {
              ctx.fillStyle = si % 16 === 0 ? '#facc15' : '#ef4444';
              ctx.beginPath();
              ctx.arc(sx + 1, sy - 11, 2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      } else {
        // Realistic concrete gray tiling with expansion joints and block segments
        const scrollOffset = Math.floor(roadScrollYRef.current * 0.75) % 150;
        
        ctx.strokeStyle = '#374151'; // darker concrete joint
        ctx.lineWidth = 2.0;

        // Expansion seams horizontally
        for (let cy = scrollOffset; cy < h; cy += 150) {
          ctx.beginPath();
          ctx.moveTo(0, cy);
          ctx.lineTo(w, cy);
          ctx.stroke();

          // Highlight bevel for 3d depth on the concrete joint line
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(0, cy + 1);
          ctx.lineTo(w, cy + 1);
          ctx.stroke();
          ctx.strokeStyle = '#374151';
          ctx.lineWidth = 2.0;
        }

        // Horizontal panel dividers vertical joints
        ctx.lineWidth = 1.5;
        const colWidth = w / 4;
        for (let col = 1; col < 4; col++) {
          const cx = col * colWidth;
          ctx.beginPath();
          ctx.moveTo(cx, 0);
          ctx.lineTo(cx, h);
          ctx.stroke();
        }

        // Concrete grain and speckling for true texture feel
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        for (let d = 0; d < 50; d++) {
          const sx = (Math.sin(d * 14.56) * 0.5 + 0.5) * w;
          const sy = ((Math.sin(d * 87.23) * 0.5 + 0.5) * h + roadScrollYRef.current) % h;
          
          const offset = getRoadOffsetAtY(sy);
          const roadLeft = roadCenterX - roadWidth / 2 + offset;
          const roadRight = roadCenterX + roadWidth / 2 + offset;

          if (sx < roadLeft - 15 || sx > roadRight + 15) {
            ctx.fillRect(sx, sy, 2, 2);
          }
        }
      }

      // 2. DEFINE IMMERSIVE & SCREEN-FILL ROAD MATRICES (Already declared early)

      // Draw standard skid marks from drift physics on top of the road surface
      skidmarksRef.current.forEach((mark) => {
        ctx.beginPath();
        ctx.moveTo(mark.x1, mark.y1);
        ctx.lineTo(mark.x2, mark.y2);
        ctx.strokeStyle = mark.color;
        ctx.lineWidth = mark.width;
        ctx.globalAlpha = mark.opacity * 0.35;
        ctx.stroke();
        ctx.globalAlpha = 1.0;
      });

      // 3. DRAW EXTREMELY THICK ROAD LANE DIVIDER MARKS (YOL ÇİZGİLERİ DAHA KALIN)
      // Draw road shoulders
      const stepY = 15;
      ctx.beginPath();
      // Render the left and right borders of the road
      for (let sy = 0; sy <= h; sy += stepY) {
        const offset = getRoadOffsetAtY(sy);
        const lX = roadCenterX - roadWidth / 2 + offset;
        if (sy === 0) ctx.moveTo(lX, sy);
        else ctx.lineTo(lX, sy);
      }
      for (let sy = h; sy >= 0; sy -= stepY) {
        const offset = getRoadOffsetAtY(sy);
        const rX = roadCenterX + roadWidth / 2 + offset;
        ctx.lineTo(rX, sy);
      }
      ctx.closePath();
      
      // Paint primary inner road surface
      if (activeSettings.terrain === 'dirt') {
        ctx.fillStyle = '#4c351f';
      } else if (activeSettings.terrain === 'toytrack') {
        ctx.fillStyle = '#ff5f00'; // Hot Wheels orange plastic track base
      } else {
        ctx.fillStyle = '#222222';
      }
      ctx.fill();

      // 3.1 DRAW STRIPED RACETRACK KERBS (RUMBLE STRIPS) ON BOTH EDGES
      const kerbWidth = 14;
      const kerbStepY = 24;
      for (let sy = -20; sy <= h + 20; sy += kerbStepY) {
        const offset = getRoadOffsetAtY(sy);
        const lX = roadCenterX - roadWidth / 2 + offset;
        const rX = roadCenterX + roadWidth / 2 + offset;

        // Determine alternate state based on pixel coordinates and road offset
        const segmentIndex = Math.floor((sy + roadScrollYRef.current * 1.5) / 40);
        const isRed = segmentIndex % 2 === 0;

        let leftColor = '';
        let rightColor = '';

        if (activeSettings.terrain === 'toytrack') {
          // Alternate blue guardrail segments with yellow segments
          leftColor = isRed ? '#005dfa' : '#0046b8';
          rightColor = isRed ? '#005dfa' : '#0046b8';
        } else if (activeSettings.terrain === 'dirt') {
          // Yellow and dark red-brown alternating border for dirt road
          leftColor = isRed ? '#e6af2d' : '#322010';
          rightColor = isRed ? '#e6af2d' : '#322010';
        } else {
          // Classic Asphalt - high-contrast Red and White racetracks rumble strips
          leftColor = isRed ? '#ef4444' : '#ffffff';
          rightColor = isRed ? '#ef4444' : '#ffffff';
        }

        // Draw left kerb block
        ctx.fillStyle = leftColor;
        ctx.fillRect(lX - kerbWidth / 2, sy, kerbWidth, kerbStepY + 2);

        // Draw right kerb block
        ctx.fillStyle = rightColor;
        ctx.fillRect(rX - kerbWidth / 2, sy, kerbWidth, kerbStepY + 2);
      }

      // Border bounds details
      ctx.lineWidth = 4;
      if (activeSettings.terrain === 'toytrack') {
        ctx.strokeStyle = '#003eb3'; // Darker blue line representing the clipping slot
        ctx.shadowBlur = 0;
      } else if (activeSettings.terrain === 'dirt') {
        ctx.strokeStyle = '#322010';
        ctx.shadowBlur = 0;
      } else {
        ctx.strokeStyle = '#3d3d3d';
        ctx.shadowBlur = 0;
      }
      ctx.stroke();
      ctx.shadowBlur = 0; // reset

      // Draw center lane markings (THICK AND CLEANLY SPACED)
      ctx.beginPath();
      for (let sy = -100; sy <= h + 100; sy += stepY) {
        const offset = getRoadOffsetAtY(sy);
        const mX = roadCenterX + offset;
        if (sy === -100) ctx.moveTo(mX, sy);
        else ctx.lineTo(mX, sy);
      }
      
      // Styles for lane markings - THICK (14px Wide) and WIDELY DISTRIBUTED DASH (spaced out dashed line)
      ctx.lineWidth = 14; 
      if (activeSettings.terrain === 'asphalt') {
        ctx.strokeStyle = '#ffcc00'; // Pure amber-highway yellow 
        ctx.setLineDash([70, 220]); // 70px line, 220px gap
      } else if (activeSettings.terrain === 'dirt') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'; // faint dust lane dividers
        ctx.setLineDash([50, 260]);
      } else {
        // Toy Track Connection Joints (small plastic purple/black connectors)
        ctx.strokeStyle = '#311b92'; // Dark purple connector plates
        ctx.lineWidth = 18;
        ctx.setLineDash([15, 300]); // Short connection plate lines
      }
      // Apply offset for road flow movement
      ctx.lineDashOffset = -roadScrollYRef.current * 1.5;
      ctx.stroke();
      
      // Clean shadows & dashed overrides
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      ctx.shadowBlur = 0;

      // Draw Checkered Finish Line in driftscore mode
      if (activeSettings.gameMode === 'driftscore' && activeSettings.targetDistance) {
        const finishY = cy - (activeSettings.targetDistance - (roadScrollYRef.current || 0)) * 1.5;
        if (finishY > -150 && finishY < h + 150) {
          ctx.save();
          const offsetAtFinish = getRoadOffsetAtY(finishY);
          const fRoadLeft = roadCenterX - roadWidth / 2 + offsetAtFinish;
          const fRoadRight = roadCenterX + roadWidth / 2 + offsetAtFinish;

          // Checkered background bar (gives structure and boundary lines)
          ctx.fillStyle = '#111827';
          ctx.strokeStyle = '#eab308'; // retro-yellow racing border
          ctx.lineWidth = 5;
          ctx.fillRect(fRoadLeft - 8, finishY - 14, (fRoadRight - fRoadLeft) + 16, 28);
          ctx.strokeRect(fRoadLeft - 8, finishY - 14, (fRoadRight - fRoadLeft) + 16, 28);

          // Alternating Checkers board pattern (pixel rows)
          const sqSize = 14;
          const bandWidth = (fRoadRight - fRoadLeft) + 16;
          const colsCount = Math.ceil(bandWidth / sqSize);
          const rowsCount = 2;

          for (let row = 0; row < rowsCount; row++) {
            for (let col = 0; col < colsCount; col++) {
              const evenSqIndex = (row + col) % 2 === 0;
              ctx.fillStyle = evenSqIndex ? '#ffffff' : '#111827';
              ctx.fillRect(
                (fRoadLeft - 8) + col * sqSize,
                (finishY - 14) + row * sqSize,
                Math.min(sqSize, (fRoadLeft - 8) + bandWidth - ((fRoadLeft - 8) + col * sqSize)),
                sqSize
              );
            }
          }

          // Visual overlay banners
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 3;
          ctx.font = '900 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeText("🏁  F I N I S H  🏁", roadCenterX + offsetAtFinish, finishY - 24);
          ctx.fillText("🏁  F I N I S H  🏁", roadCenterX + offsetAtFinish, finishY - 24);

          ctx.restore();
        }
      }

      // Render Obstacles in driftscore mode
      if (activeSettings.gameMode === 'driftscore') {
        obstaclesRef.current.forEach((o) => {
          // If a barrier has collided, it is fully broken/disintegrated. Skip rendering!
          if (o.type === 'barrier' && o.collided) {
            return;
          }

          const roadOffsetAtObstacleY = getRoadOffsetAtY(o.y);
          const ox = roadCenterX + roadOffsetAtObstacleY + o.offset;
          const oy = o.y;

          // Only draw visible or semi-visible obstacles
          if (oy > -150 && oy < h + 150) {
            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
            ctx.shadowBlur = 4;
            ctx.shadowOffsetY = 3;

            // Apply fading opacity for flying cones
            if (o.alpha !== undefined) {
              ctx.globalAlpha = Math.max(0, o.alpha);
            }

            if (o.type === 'cone') {
              // Draw the cone centered around translate to support perfect rotation mechanics
              ctx.translate(ox, oy);
              if (o.rotation) {
                ctx.rotate(o.rotation);
              }

              // Traffic cone dimensions
              const baseW = 18;
              const baseH = 4;
              const coneH = 22;

              // Dark base plate
              ctx.fillStyle = '#111827';
              ctx.fillRect(-baseW / 2, baseH, baseW, 3);

              // Orange base
              ctx.fillStyle = '#ef4444'; // Red-orange
              ctx.fillRect(-baseW / 2, 0, baseW, baseH);

              // Cone body
              ctx.beginPath();
              ctx.moveTo(0, -coneH);
              ctx.lineTo(-6, 0);
              ctx.lineTo(6, 0);
              ctx.closePath();
              ctx.fillStyle = '#ef4444';
              ctx.fill();

              // Pure White stripes
              ctx.beginPath();
              ctx.moveTo(-2.5, -coneH * 0.6);
              ctx.lineTo(2.5, -coneH * 0.6);
              ctx.lineTo(4.5, -coneH * 0.2);
              ctx.lineTo(-4.5, -coneH * 0.2);
              ctx.closePath();
              ctx.fillStyle = '#ffffff';
              ctx.fill();
            } else if (o.type === 'barrier') {
              const barW = 50;
              const barH = 12;

              // Support stand feet
              ctx.fillStyle = '#374151';
              ctx.fillRect(ox - barW / 2 + 5, oy + barH, 6, 3);
              ctx.fillRect(ox + barW / 2 - 11, oy + barH, 6, 3);

              // Yellow board
              ctx.fillStyle = '#facc15'; // yellow-500
              ctx.fillRect(ox - barW / 2, oy, barW, barH);

              // Black warning diagonal strips
              ctx.save();
              ctx.beginPath();
              ctx.rect(ox - barW / 2, oy, barW, barH);
              ctx.clip();

              ctx.strokeStyle = '#111827';
              ctx.lineWidth = 4.5;
              for (let sx = -barW; sx < barW; sx += 12) {
                ctx.beginPath();
                ctx.moveTo(ox + sx, oy - 2);
                ctx.lineTo(ox + sx + 9, oy + barH + 2);
                ctx.stroke();
              }
              ctx.restore();

              // Light border casing
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
              ctx.lineWidth = 1;
              ctx.strokeRect(ox - barW / 2, oy, barW, barH);
            }
            ctx.restore();
          }
        });
      }

      // 4. DETECT CURRENT ACTIVE DRIFT STATE (PARMAKLA SÜRÜKLEYİNCE DRIFT OLMASI)
      // Sideways drag speeds trigger drifting, generating smoke instantly
      const driftVelocityTolerance = 1.25;
      const baseSpeedThreshold = activeSettings.baseSpeed > 0;
      const isCurrentlyDrifting = !isPausedRef.current && baseSpeedThreshold && (isDraggingRef.current && dragVelocityRef.current > driftVelocityTolerance);

      // Alert parent app only when the state actually changes, preventing 60fps redundant state schedules
      if (lastDriftStateReportedRef.current !== isCurrentlyDrifting) {
        lastDriftStateReportedRef.current = isCurrentlyDrifting;
        if (onDriftChangeRef.current) {
          onDriftChangeRef.current(isCurrentlyDrifting);
        }
      }

      // Calculate absolute screen center positions of virtual car wheels
      // Physical car is static on screen center (cx, cy). Re-positioned to h * 0.58 for perfect thumb interaction ergonomics.

      // Spawning and physics updating for obstacles
      if (!isPausedRef.current && activeSettings.gameMode === 'driftscore') {
        const totalDistance = roadScrollYRef.current;
        
        // Gentle spacing progression scaling: obstacles are spaced out generously (600 to 420 units apart)
        // Spawns start highly spaced out and build up ultra-slowly as index scrolls
        const spawnDistanceThreshold = Math.max(420, 600 - Math.min(180, totalDistance * 0.00018)); 

        if (activeSettings.baseSpeed > 0 && (totalDistance - lastSpawnScrollRef.current >= spawnDistanceThreshold)) {
          lastSpawnScrollRef.current = totalDistance;

          const id = obstacleIdCounterRef.current++;
          const type = Math.random() > 0.35 ? 'cone' : 'barrier';
          
          // Weighted lane selector to provide a clean and extremely comfortable escape path down the center!
          // Left (42.5% chance), Right (42.5% chance), Center (15% chance)
          const roll = Math.random();
          const choice = roll < 0.425 ? -0.65 : roll < 0.85 ? 0.65 : 0;
          const laneOffsetLimit = (roadWidth / 2) * 0.54; // Slightly inside boundaries
          const offsetWithFuzz = choice * laneOffsetLimit + (Math.random() - 0.5) * 8;

          obstaclesRef.current.push({
            id,
            type,
            offset: offsetWithFuzz,
            y: -100,
            collided: false
          });
        }

        // Move active obstacles and process flying physics for cones (all physics updates scaled by dt for perfect consistency across devices)
        obstaclesRef.current.forEach((o) => {
          if (o.collided) {
            if (o.type === 'cone') {
              o.y += currentScrollSpeed * dt; // still moves alongside track scroll speed
              if (o.vx !== undefined && o.vy !== undefined) {
                // Apply free flying offset
                o.offset += o.vx * dt;
                o.vy += 0.45 * dt; // Downward physical gravity index
                o.y += o.vy * dt;
                if (o.rotation !== undefined && o.rotVel !== undefined) {
                  o.rotation += o.rotVel * dt;
                }
                if (o.alpha !== undefined) {
                  o.alpha -= 0.022 * dt; // fade out cone beautifully
                }
              }
            }
          } else {
            o.y += currentScrollSpeed * dt;
          }
        });

        // Collision Checks with Optimized/Fair bounding diameters
        obstaclesRef.current.forEach((o) => {
          if (o.collided) return;

          const roadOffsetAtObstacleY = getRoadOffsetAtY(o.y);
          const ox = roadCenterX + roadOffsetAtObstacleY + o.offset;
          const oy = o.y;

          // Balanced arcade hitboxes: 24% safety margin on the car's visual dimensions
          // This allows very tight near-misses (grazes) while feeling incredibly natural and fair!
          let isColliding = false;
          const distH = Math.abs(ox - cx);
          const distV = Math.abs(oy - cy);

          // Effective collision radius for the car
          const carHitWidth = targetWheelX * 0.76;
          const carHitHeight = targetWheelY * 0.76;

          if (o.type === 'cone') {
            // Cones have narrow 18px base (9px half-width) & 22px height (11px half-height)
            isColliding = distH < (carHitWidth + 8) && distV < (carHitHeight + 9);
          } else {
            // Wooden barriers have wider 50px base (25px half-width) & 8px height (4px half-height)
            isColliding = distH < (carHitWidth + 20) && distV < (carHitHeight + 4);
          }

          if (isColliding) {
            o.collided = true;
            audioManager.playCollisionSound(o.type);
            
            // Instantly break drift combo on crash
            driftFramesRef.current = 0;
            nonDriftFramesRef.current = 0;
            if (currentComboRef.current !== 1) {
              currentComboRef.current = 1;
              onComboChangeRef.current?.(1);
            }

            if (onCollisionRef.current) {
              onCollisionRef.current(o.type);
            }

            if (o.type === 'cone') {
              // High velocity fly-away projectile physics (Döne döne fırlama)
              o.vx = (Math.random() - 0.5) * 6 + (Math.random() > 0.5 ? 6 : -6);
              o.vy = -12 - Math.random() * 8; // upward arched explosion vertical velocity
              o.rotation = 0;
              o.rotVel = (Math.random() > 0.5 ? 1 : -1) * (Math.random() * 0.25 + 0.16);
              o.alpha = 1.0;

              // Scatter some matching impact red/white debris sparks
              for (let i = 0; i < 7; i++) {
                particlesRef.current.push({
                  x: ox,
                  y: oy,
                  vx: (Math.random() - 0.5) * 7,
                  vy: (Math.random() - 0.5) * 5 - 2,
                  color: i % 2 === 0 ? '#ef4444' : '#ffffff',
                  size: Math.random() * 4 + 3,
                  life: 1.0,
                  decay: Math.random() * 0.04 + 0.035,
                  type: 'smoke'
                });
              }
            } else if (o.type === 'barrier') {
              // Crack and scatter into 11-14 physical debris fragments (Kırılıp saçılarak dağılarak yok olma)
              const chunkCount = 13;
              for (let i = 0; i < chunkCount; i++) {
                const angle = (Math.PI * 2 / chunkCount) * i + (Math.random() - 0.5) * 0.3;
                const speed = Math.random() * 6.5 + 4.5;
                const chunkColor = i % 3 === 0 ? '#111827' : '#facc15'; // Alternate black and warning yellow
                
                particlesRef.current.push({
                  x: ox + (Math.random() - 0.5) * 20,
                  y: oy + (Math.random() - 0.5) * 6,
                  vx: Math.cos(angle) * speed,
                  vy: Math.sin(angle) * speed - 3.5, // arched fanning outward velocities
                  color: chunkColor,
                  size: Math.random() * 7 + 5, // substantial debris size
                  life: 1.0,
                  decay: Math.random() * 0.024 + 0.018, // elegant scattering life
                  type: 'debris',
                  angle: Math.random() * Math.PI * 2,
                  spinVel: (Math.random() - 0.5) * 0.25
                });
              }

              // Also add simple dust explosion smoke puff
              for (let i = 0; i < 6; i++) {
                particlesRef.current.push({
                  x: ox,
                  y: oy,
                  vx: (Math.random() - 0.5) * 4,
                  vy: (Math.random() - 0.5) * 4,
                  color: '#fbbf24',
                  size: Math.random() * 5 + 5,
                  life: 0.8,
                  decay: 0.05,
                  type: 'smoke'
                });
              }
            }
          }
        });

        // Score accumulator and combo tracking (Harder combo requirements)
        if (isCurrentlyDrifting) {
          nonDriftFramesRef.current = 0;
          driftFramesRef.current += 1;

          let nextCombo = 1;
          const frames = driftFramesRef.current;
          // Substantially harder combo milestones: require 50% more continuous drift time!
          if (frames >= 300) {
            nextCombo = 5;
          } else if (frames >= 210) {
            nextCombo = 4;
          } else if (frames >= 130) {
            nextCombo = 3;
          } else if (frames >= 60) {
            nextCombo = 2;
          }

          if (currentComboRef.current !== nextCombo) {
            currentComboRef.current = nextCombo;
            onComboChangeRef.current?.(nextCombo);
          }

          // Accumulate score fractional units locally inside a ref
          accumulatedScoreDeltaRef.current += 0.12 * nextCombo;
          
          // Only dispatch integer increments to React, preventing unnecessary 60fps re-renders of the App layout!
          if (accumulatedScoreDeltaRef.current >= 1.0) {
            const integerToDispatch = Math.floor(accumulatedScoreDeltaRef.current);
            accumulatedScoreDeltaRef.current -= integerToDispatch;
            onScoreDeltaRef.current?.(integerToDispatch);
          }
        } else {
          if (driftFramesRef.current > 0) {
            nonDriftFramesRef.current += 1;
            if (nonDriftFramesRef.current > 15) {
              driftFramesRef.current = 0;
              nonDriftFramesRef.current = 0;
              if (currentComboRef.current !== 1) {
                currentComboRef.current = 1;
                onComboChangeRef.current?.(1);
              }
            }
          }
        }

        // Clean up out of view or fully decayed obstacles
        obstaclesRef.current = obstaclesRef.current.filter(o => {
          if (o.collided) {
            if (o.type === 'barrier') return false; // immediately disintegrated
            if (o.alpha !== undefined && o.alpha <= 0) return false; // completely faded away
          }
          return o.y < h + 150 && o.y > -200;
        });
      }

      // Detect off-road behavior based on dynamic road offset at cy coordinate
      if (!isPausedRef.current) {
        const carOffsetAtY = getRoadOffsetAtY(cy);
        // Adjusted boundary limit to match the slightly wider road perfectly and feel highly forgiving/fair
        const isCurrentlyOffRoad = Math.abs(carOffsetAtY) > (roadWidth / 2 - 40);
        
        // Alert parent app only when off-road state actually changes
        if (lastOffRoadStateReportedRef.current !== isCurrentlyOffRoad) {
          lastOffRoadStateReportedRef.current = isCurrentlyOffRoad;
          onOffRoadChangeRef.current?.(isCurrentlyOffRoad);
        }
      }

      // Active alignment boundaries points
      const fl = { x: cx - targetWheelX, y: cy - targetWheelY };
      const fr = { x: cx + targetWheelX, y: cy - targetWheelY };
      const rl = { x: cx - targetWheelX, y: cy + targetWheelY };
      const rr = { x: cx + targetWheelX, y: cy + targetWheelY };

      // 5. GENERATE COLOR-CODED DRIFT PARTICLES (LASTİKLERDEN DUMAN EFEKTİ ÇIKMASI)
      // Choose particle color depending on the terrain requested:
      // dirt/toprak -> yellow (sarı), asphalt/asfalt -> white (beyaz), toytrack -> green/neon (yeşil duman)
      let smokeColor = 'rgba(255, 255, 255, 0.55)'; // default white
      if (activeSettings.terrain === 'dirt') {
         smokeColor = 'rgba(230, 175, 45, 0.7)'; // beautiful sandy yellow
      } else if (activeSettings.terrain === 'toytrack') {
         smokeColor = 'rgba(34, 197, 94, 0.8)'; // electric green smoke on orange plastic track!
      }

      if (isCurrentlyDrifting) {
        const emitters = [rl, rr]; // Rear wheels cast drift smokes primarily
        emitters.forEach((wheel) => {
          // Spawn multiple puff smoke structures per frame
          const particleCount = 2;
          for (let pi = 0; pi < particleCount; pi++) {
            particlesRef.current.push({
              x: wheel.x,
              y: wheel.y,
              vx: (Math.random() - 0.5) * 3 - (steeringXRef.current - animSteeringXRef.current) * 0.18,
              vy: (Math.random() * 2 + 2), // particles disperse backwards
              color: smokeColor,
              size: Math.random() * 12 + 10,
              life: 1.0,
              decay: Math.random() * 0.025 + 0.02,
              type: 'smoke'
            });
          }

          // Add random high speed heat sparks on asphalt/toytrack
          if (activeSettings.terrain !== 'dirt' && Math.random() > 0.4) {
             const sparkColor = activeSettings.terrain === 'toytrack' ? '#00ffff' : '#ff9900';
             particlesRef.current.push({
               x: wheel.x,
               y: wheel.y,
               vx: (Math.random() - 0.5) * 6,
               vy: Math.random() * 3 + 1,
               color: sparkColor,
               size: Math.random() * 2.5 + 1.5,
               life: 1.0,
               decay: 0.06,
               type: 'spark'
             });
          }
        });
      }

      // 6. PROCESS AND DRAW PARTICLES BUFFER
      // Keep a safety bounds of max active particles to prevent any stutters / memory growth on low-end devices
      if (particlesRef.current.length > 150) {
        particlesRef.current = particlesRef.current.slice(-150);
      }

      // Pre-group rain particles so they can be drawn in a SINGLE combined path stroke (HUGE performance boost!)
      const rainParticles: Particle[] = [];

      particlesRef.current.forEach((p) => {
        // Move particle (scaled with dt)
        if (!isPausedRef.current) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= p.decay * dt;

          // Propagate debris spin angle
          if (p.type === 'debris' && p.angle !== undefined && p.spinVel !== undefined) {
            p.angle += p.spinVel * dt;
          }
        }

        if (p.life > 0) {
          if (p.type === 'rain') {
            rainParticles.push(p);
          } else {
            ctx.beginPath();
            if (p.type === 'smoke') {
              ctx.arc(p.x, p.y, p.size * (1 + (1 - p.life) * 1.5), 0, Math.PI * 2);
              ctx.fillStyle = p.color;
              ctx.globalAlpha = p.life * 0.5;
              ctx.fill();
            } else if (p.type === 'spark') {
              ctx.rect(p.x, p.y, p.size, p.size * 2);
              ctx.fillStyle = p.color;
              ctx.globalAlpha = p.life;
              ctx.fill();
            } else if (p.type === 'ripple') {
              ctx.arc(p.x, p.y, p.size * (1.5 - p.life), 0, Math.PI * 2);
              ctx.strokeStyle = 'rgba(173, 216, 230, 0.4)';
              ctx.lineWidth = 1.8;
              ctx.globalAlpha = p.life * 0.6;
              ctx.stroke();
            } else if (p.type === 'debris') {
              ctx.save();
              ctx.translate(p.x, p.y);
              if (p.angle !== undefined) {
                ctx.rotate(p.angle);
              }
              ctx.fillStyle = p.color;
              ctx.globalAlpha = p.life;
              
              // Draw rectangular warning chunks
              ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
              
              // Draw tiny details stripe inside chunks
              ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(-p.size / 2 + 1, p.size / 4);
              ctx.lineTo(p.size / 2 - 1, -p.size / 4);
              ctx.stroke();

              ctx.restore();
            }
            ctx.globalAlpha = 1.0;
          }
        }
      });

      // BATCHED WEATHER RAIN RENDERING IN ONE CONVOLUTION - ZERO LAG
      if (rainParticles.length > 0) {
        ctx.save();
        ctx.beginPath();
        rainParticles.forEach((rp) => {
          ctx.moveTo(rp.x, rp.y);
          ctx.lineTo(rp.x - 2.5, rp.y + rp.size * 0.85);
        });
        ctx.strokeStyle = 'rgba(215, 235, 255, 0.6)';
        ctx.lineWidth = 2.0;
        ctx.globalAlpha = 0.75;
        ctx.stroke();
        ctx.restore();
      }

      // Filter out depleted particles
      particlesRef.current = particlesRef.current.filter(p => p.life > 0);

      // Clean tire marks buffer gradually over optimized limits
      if (skidmarksRef.current.length > 120) {
        skidmarksRef.current.shift();
      }

      // 7. WEATHER EFFECTS LAYER (HAVA KOŞULLARI)
      if (activeSettings.weather === 'rainy') {
        if (!isPausedRef.current) {
          const fallRate = 8; // Double the rain volume
          for (let ri = 0; ri < fallRate; ri++) {
            particlesRef.current.push({
              x: Math.random() * w,
              y: Math.random() * -50, // Start slightly above view
              vx: -3 - Math.random() * 2, // Wind angle
              vy: Math.random() * 10 + 22, // Faster falling speed
              color: 'rgba(215, 235, 255, 0.9)', // Brighter blue-white rain drops
              size: Math.random() * 18 + 14, // Longer rain drops
              life: 1.0,
              decay: 0.015, // Longer lifespan
              type: 'rain'
            });
          }

          // Spawn a random water puddle splash ripple on the ground
          if (Math.random() > 0.3) {
            particlesRef.current.push({
              x: Math.random() * w,
              y: Math.random() * h,
              vx: -0.5,
              vy: activeSettings.baseSpeed * 0.4, // Drifts backwards matching simulation track speed!
              color: 'rgba(255, 255, 255, 0.45)',
              size: Math.random() * 15 + 8,
              life: 1.0,
              decay: 0.035, // Disappear fairly quick
              type: 'ripple'
            });
          }
        }
        
        // Deep gloomy heavy storm overlay grid
        ctx.fillStyle = 'rgba(10, 18, 28, 0.38)'; // Rich dramatic rainy sky ambient tint
        ctx.fillRect(0, 0, w, h);
      } else {
        // Sunny bright flares
        ctx.fillStyle = 'rgba(255, 240, 200, 0.015)';
        ctx.fillRect(0, 0, w, h);
      }

      // 8. COHESIVE TARGET RECTANGLE PLACEMENT GUIDE (HORTALAMA KILAVUZU)
      if (activeSettings.showPlacementZone) {
        ctx.strokeStyle = activeSettings.terrain === 'toytrack' ? '#00e5ff' : 'rgba(34, 197, 94, 0.65)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([12, 10]);
        
        if (activeSettings.terrain === 'toytrack') {
          ctx.shadowColor = '#00e5ff';
          ctx.shadowBlur = 8;
        }

        // Central visual bounds outline for physical toy car target overlay
        const outlineW = targetWheelX * 2 + 30;
        const outlineH = targetWheelY * 2 + 40;
        ctx.strokeRect(cx - outlineW / 2, cy - outlineH / 2, outlineW, outlineH);
        
        // Clean guides
        ctx.setLineDash([]);
        ctx.shadowBlur = 0;

        // Draw minor micro circles at the exactly calculated tire contact locations
        ctx.fillStyle = activeSettings.terrain === 'toytrack' ? '#00e5ff' : 'rgba(34, 197, 94, 0.85)';
        [fl, fr, rl, rr].forEach((wheel) => {
          ctx.beginPath();
          ctx.arc(wheel.x, wheel.y, 6, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Recursive tick
      animId = requestAnimationFrame(renderLoop);
    };

    renderLoop();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      
      if (canvas) {
        canvas.removeEventListener('mousedown', onMouseDown);
        canvas.removeEventListener('mousemove', onMouseMove);
        canvas.removeEventListener('mouseup', onMouseUp);
        canvas.removeEventListener('mouseleave', onMouseUp);

        canvas.removeEventListener('touchstart', onTouchStart);
        canvas.removeEventListener('touchmove', onTouchMove);
        canvas.removeEventListener('touchend', onTouchEnd);
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden select-none">
      
      {/* Absolute canvas drawing environment */}
      <canvas 
        id="road_simulator_canvas"
        ref={canvasRef} 
        className="block w-full h-full cursor-grab active:cursor-grabbing touch-none"
      />

    </div>
  );
}
