import { bestMove } from "./chess-engine";

/** The computer thinks off the main thread, so the 3D scene stays smooth. */
self.onmessage = (event: MessageEvent<{ id: number; fen: string; seen: string[] }>) => {
  const { id, fen, seen } = event.data;
  self.postMessage({ id, move: bestMove(fen, seen) });
};
