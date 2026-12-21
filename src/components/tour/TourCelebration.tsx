'use client';

import React, { useEffect, useRef, useState } from 'react';

const COLORS = ['#2563eb', '#38bdf8', '#22c55e', '#facc15', '#f97316', '#ec4899', '#a855f7'];
const PIECES_PER_CANNON = 80;
const DURATION_MS = 4800;
const FADE_MS = 1200;
/** Values are tuned per 60 fps frame and scaled by the real frame time. */
const FRAME_MS = 1000 / 60;
const GRAVITY = 0.3;
const DRAG = 0.985;
/** Paper falls slowly: the fall speed is capped and pieces sway sideways as they flip. */
const MAX_FALL_SPEED = 3.2;
const SWAY = 0.9;

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  color: string;
  round: boolean;
  rotation: number;
  spin: number;
  tilt: number;
  tiltSpeed: number;
}

/**
 * Values in [0, 1) from a small seeded generator (mulberry32). The confetti is decoration: it only needs to look
 * random, not to be unpredictable.
 */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Two cannons in the bottom corners fire confetti up and towards the center of the screen. */
function launchPieces(width: number, height: number): Piece[] {
  const random = seededRandom(Date.now());
  const between = (min: number, max: number) => min + random() * (max - min);
  const pieces: Piece[] = [];
  for (const direction of [1, -1]) {
    for (let i = 0; i < PIECES_PER_CANNON; i++) {
      const angle = between(55, 80) * (Math.PI / 180);
      // The height reached grows with the square of the speed, so scale it by the root of the viewport height.
      const speed = between(22, 33) * Math.sqrt(height / 900);
      pieces.push({
        x: direction === 1 ? between(-10, 30) : width - between(-10, 30),
        y: height + between(0, 20),
        vx: Math.cos(angle) * speed * direction,
        vy: -Math.sin(angle) * speed,
        width: between(6, 11),
        height: between(8, 15),
        color: COLORS[Math.floor(random() * COLORS.length)],
        round: random() < 0.25,
        rotation: between(0, Math.PI * 2),
        spin: between(-0.25, 0.25),
        tilt: between(0, Math.PI * 2),
        tiltSpeed: between(0.08, 0.2),
      });
    }
  }
  return pieces;
}

function drawPiece(context: CanvasRenderingContext2D, piece: Piece) {
  context.save();
  context.translate(piece.x, piece.y);
  context.rotate(piece.rotation);
  context.fillStyle = piece.color;
  // Scaling one axis by the tilt makes the piece look like it flips while it falls.
  const flip = Math.cos(piece.tilt);
  if (piece.round) {
    context.beginPath();
    context.ellipse(0, 0, piece.width / 2, Math.max(0.5, Math.abs(flip) * piece.width / 2), 0, 0, Math.PI * 2);
    context.fill();
  } else {
    context.fillRect(-piece.width / 2, (-piece.height / 2) * flip, piece.width, piece.height * flip);
  }
  context.restore();
}

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Confetti over the whole page when a tour reaches its final step. Mount it with a new `key` to play it again. */
export function TourCelebration() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(prefersReducedMotion);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) {
      setDone(true);
      return;
    }

    const ratio = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.scale(ratio, ratio);

    const pieces = launchPieces(width, height);
    const startedAt = performance.now();
    let last = startedAt;
    let frame = requestAnimationFrame(function tick(now) {
      const elapsed = now - startedAt;
      if (elapsed >= DURATION_MS) {
        setDone(true);
        return;
      }
      const steps = Math.min(3, (now - last) / FRAME_MS);
      last = now;
      context.clearRect(0, 0, width, height);
      context.globalAlpha = Math.min(1, (DURATION_MS - elapsed) / FADE_MS);
      for (const piece of pieces) {
        piece.vx *= DRAG ** steps;
        piece.vy = Math.min(MAX_FALL_SPEED, piece.vy * DRAG ** steps + GRAVITY * steps);
        piece.x += (piece.vx + Math.sin(piece.tilt) * SWAY) * steps;
        piece.y += piece.vy * steps;
        piece.rotation += piece.spin * steps;
        piece.tilt += piece.tiltSpeed * steps;
        if (piece.y < height + 40) drawPiece(context, piece);
      }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  if (done) return null;
  // Between the tour backdrop (z-40) and the step card (z-45): the confetti never covers the text.
  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      data-testid="tour-celebration"
      className="pointer-events-none fixed inset-0 z-[44] h-screen w-screen"
    />
  );
}
