import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../primitives/Button';
import { IconPen } from '../primitives/Icons';

interface RoughSheetProps {
  challengeKey: string;
}

/**
 * PRD §4A.5: In-memory Rough Sheet drawing pad.
 * Supports pen, eraser, undo, clear with stylus/mouse/touch.
 * Cleared automatically when the challenge changes; never saved or sent anywhere.
 */
export const RoughSheet: React.FC<RoughSheetProps> = ({ challengeKey }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [history, setHistory] = useState<ImageData[]>([]);
  const drawingRef = useRef(false);

  const clearPad = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#FBF7EE';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHistory([]);
  };

  useEffect(() => {
    clearPad();
  }, [challengeKey]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setHistory((prev) => [...prev.slice(-15), snap]);
    drawingRef.current = true;
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = tool === 'eraser' ? '#FBF7EE' : '#1F1A2E';
    ctx.lineWidth = tool === 'eraser' ? 16 : 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleUp = () => {
    drawingRef.current = false;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const last = history[history.length - 1];
    if (!canvas || !ctx || !last) return;
    ctx.putImageData(last, 0, 0);
    setHistory((prev) => prev.slice(0, -1));
  };

  return (
    <div className="bq-panel" style={{ padding: '0.85rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
          marginBottom: '0.6rem',
        }}
      >
        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <IconPen size={16} /> Rough Sheet (in-memory only)
        </strong>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <Button
            variant={tool === 'pen' ? 'primary' : 'secondary'}
            onClick={() => setTool('pen')}
          >
            Pen
          </Button>
          <Button
            variant={tool === 'eraser' ? 'primary' : 'secondary'}
            onClick={() => setTool('eraser')}
          >
            Eraser
          </Button>
          <Button variant="secondary" disabled={history.length === 0} onClick={handleUndo}>
            Undo
          </Button>
          <Button variant="ghost" onClick={clearPad}>
            Clear
          </Button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={600}
        height={320}
        className="bq-rough-canvas"
        aria-label="Rough work drawing canvas"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerLeave={handleUp}
      />
    </div>
  );
};
