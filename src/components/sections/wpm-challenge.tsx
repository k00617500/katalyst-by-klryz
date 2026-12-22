"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ChangeEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Keyboard, RotateCcw, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useSound } from "@/components/providers/sound-provider";
import { cn } from "@/lib/utils";
import { MIN_WPM, NAME_MAX, TEST_SECONDS, randomWords, scoreOf, wpmFor, type WpmBoard } from "@/lib/typing-test";

const NAME_KEY = "katalyst-wpm-name";
const BEST_KEY = "katalyst-wpm-best";
const noop = () => () => {};
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

const stored = (key: string) => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } };
/** The test still works without it; only the score to beat and leaderboard are missing. */
async function fetchBoard(): Promise<WpmBoard | null> {
  try {
    const response = await fetch("/api/wpm", { cache: "no-store" });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
const store = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* Keep it for this visit only. */ } };

interface Result {
  wpm: number;
  accuracy: number;
  saved: "saving" | "saved" | "failed";
}

/** Floating tip that opens the typing test; Ctrl+K (⌘K on Mac) does the same. */
export function WpmChallenge() {
  const [open, setOpen] = useState(false);
  const mac = useSyncExternalStore(noop, isMac, () => false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "KeyK" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      // Takes the shortcut over from the browser's address-bar search.
      event.preventDefault();
      if (!event.repeat) setOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <button type="button" className="wpm-tip" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Keyboard aria-hidden />
        <span>Test your keyboard skills</span>
        <kbd className="wpm-tip-keys">{mac ? "⌘ K" : "Ctrl K"}</kbd>
        <kbd className="wpm-tip-tap">Tap</kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto p-5 sm:max-w-2xl sm:p-7">
          <TypingTest />
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * Mounted only while the dialog is open, so every opening starts fresh.
 * With `onSetTarget` (admin) the run isn't recorded: its score can be saved as the one to beat.
 */
export function TypingTest({ onSetTarget }: { onSetTarget?: (wpm: number) => void }) {
  const admin = Boolean(onSetTarget);
  // Silent when the site is muted.
  const { playKey } = useSound();
  const [words, setWords] = useState(() => randomWords(120));
  const [done, setDone] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [left, setLeft] = useState(TEST_SECONDS);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [board, setBoard] = useState<WpmBoard | null>(null);
  const [name, setName] = useState(() => stored(NAME_KEY));
  const [best, setBest] = useState(() => Number(stored(BEST_KEY)) || 0);
  const input = useRef<HTMLInputElement>(null);
  const flow = useRef<HTMLDivElement>(null);
  // The latest progress, readable by the timer without restarting it.
  const progress = useRef({ words, done, typed, name });

  useLayoutEffect(() => { progress.current = { words, done, typed, name }; });

  const loadBoard = useCallback(() => fetchBoard().then((next) => { if (next) setBoard(next); }), []);

  useEffect(() => {
    if (!admin) void fetchBoard().then((next) => { if (next) setBoard(next); });
  }, [admin]);

  const finish = useCallback(async () => {
    const { words, done, typed, name } = progress.current;
    const { chars, accuracy } = scoreOf(words, done, typed);
    const wpm = wpmFor(chars, TEST_SECONDS);
    setRunning(false);
    setResult({ wpm, accuracy, saved: "saving" });
    if (admin || wpm === 0) return;
    setBest((previous) => {
      if (wpm <= previous) return previous;
      store(BEST_KEY, String(wpm));
      return wpm;
    });
    let saved: Result["saved"] = "failed";
    try {
      const response = await fetch("/api/wpm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, wpm, accuracy }) });
      if (response.ok) saved = "saved";
    } catch { /* Reported below as not saved. */ }
    setResult({ wpm, accuracy, saved });
    void loadBoard();
  }, [admin, loadBoard]);

  useEffect(() => {
    if (!running) return;
    const end = Date.now() + TEST_SECONDS * 1000;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) { window.clearInterval(timer); void finish(); }
    }, 100);
    return () => window.clearInterval(timer);
  }, [running, finish]);

  // Keep the line being typed at the top of the three visible lines.
  useLayoutEffect(() => {
    const box = flow.current;
    const active = box?.querySelector<HTMLElement>("[data-active]");
    if (box && active) box.style.transform = `translateY(-${active.offsetTop}px)`;
  }, [done.length, words, result]);

  const restart = () => {
    setWords(randomWords(120));
    setDone([]);
    setTyped("");
    setLeft(TEST_SECONDS);
    setRunning(false);
    setResult(null);
    window.setTimeout(() => input.current?.focus());
  };

  const onType = (event: ChangeEvent<HTMLInputElement>) => {
    if (result) return;
    const value = event.target.value;
    // Every change clacks like the mechanical board; space and erasing get the deeper key.
    const erased = value.length < typed.length;
    const last = value.charCodeAt(value.length - 1) || 0;
    playKey(last, 1, erased || value.endsWith(" "));
    if (!running && value.trim()) setRunning(true);
    // Autocorrect and swipe typing can drop several words in at once, so every finished one is taken.
    const parts = value.split(" ");
    const rest = parts.pop() ?? "";
    setTyped(rest);
    // Case never counts against you (Caps Lock, phone auto-capitals): words are stored in lower case.
    const entries = parts.filter(Boolean).map((entry) => entry.toLowerCase());
    if (!entries.length) return;
    setDone((list) => [...list, ...entries]);
    if (words.length - done.length < 40) setWords((list) => [...list, ...randomWords(60)]);
  };

  // Backspace on an empty box goes back to the previous word; with Ctrl (or ⌥) it also clears that word.
  const onBackspace = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Backspace" || typed || !done.length || result) return;
    event.preventDefault();
    playKey(0, 1, true);
    setDone(done.slice(0, -1));
    setTyped(event.ctrlKey || event.altKey || event.metaKey ? "" : done[done.length - 1]);
  };

  // Clicking elsewhere in the dialog mustn't swallow keystrokes: typing jumps back to the box.
  useEffect(() => {
    const refocus = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.key === " " || (event.key.length > 1 && event.key !== "Backspace")) return;
      if (!(event.target instanceof HTMLInputElement)) input.current?.focus();
    };
    window.addEventListener("keydown", refocus, true);
    return () => window.removeEventListener("keydown", refocus, true);
  }, []);

  const target = board?.target;
  const beat = result && target !== undefined && result.wpm > target;
  const live = scoreOf(words, done, typed);
  const elapsed = TEST_SECONDS - left;

  return (
    <>
      <div className="space-y-1.5 pr-8">
        <DialogTitle className="text-xl">{admin ? "Set your WPM" : "Can you beat my WPM?"}</DialogTitle>
        <DialogDescription>
          {admin
            ? `Type for ${TEST_SECONDS} seconds, then save your score as the one to beat.`
            : target === undefined ? "Loading the score to beat…" : <>Score to beat: <strong className="text-foreground">{target} WPM</strong>. You get {TEST_SECONDS} seconds.</>}
        </DialogDescription>
      </div>

      {result ? (
        <div className="space-y-4 rounded-xl border border-border bg-muted/40 p-5 text-center" role="status">
          {result.wpm === 0 ? (
            <>
              <p className="text-base font-medium">No words counted.</p>
              <p className="text-muted-foreground">Nothing matched the words shown, so this run has no score. Check your keyboard language and try again.</p>
              <Button type="button" onClick={restart} autoFocus><RotateCcw /> Try again</Button>
            </>
          ) : (
          <>
          <p className="font-heading text-6xl tabular-nums text-brand-ink">{result.wpm}<span className="ml-2 text-base text-muted-foreground">WPM</span></p>
          {onSetTarget ? (
            <>
              <p className="text-muted-foreground">{result.accuracy}% accuracy{result.wpm < MIN_WPM && ` · at least ${MIN_WPM} WPM is needed to set it`}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" onClick={() => onSetTarget(result.wpm)} disabled={result.wpm < MIN_WPM} autoFocus>Set {result.wpm} WPM to beat</Button>
                <Button type="button" variant="outline" onClick={restart}><RotateCcw /> Try again</Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-base font-medium">
                {target === undefined ? "Nice run." : beat ? "You beat me! 🎉" : result.wpm === target ? "A tie. One more?" : `${target - result.wpm} WPM short. Go again?`}
              </p>
              <p className="text-muted-foreground">
                {result.accuracy}% accuracy · your best {best} WPM · {result.saved === "saving" ? "saving…" : result.saved === "saved" ? "score recorded" : "score not saved"}
              </p>
              <Button type="button" onClick={restart} autoFocus><RotateCcw /> Try again</Button>
            </>
          )}
          </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex justify-between text-muted-foreground tabular-nums">
            <span>{left}s</span>
            {running && <span>{live.accuracy}% accuracy</span>}
            <span>{elapsed > 0 ? wpmFor(live.chars, elapsed) : 0} WPM</span>
          </div>
          <div className="h-[6rem] overflow-hidden font-mono text-lg leading-8 text-muted-foreground" onClick={() => input.current?.focus()} aria-hidden>
            <div ref={flow} className="relative flex flex-wrap gap-x-3 transition-transform duration-150 motion-reduce:transition-none">
              {words.map((word, i) => (
                <span
                  key={i}
                  data-active={i === done.length || undefined}
                  className={cn(
                    i < done.length && (done[i] === word ? "text-brand-ink" : "text-destructive line-through"),
                    i === done.length && "rounded bg-secondary text-foreground",
                  )}
                >
                  {i === done.length
                    ? word.split("").map((letter, j) => (
                        <span key={j} className={cn(j < typed.length && (typed[j].toLowerCase() === letter ? "text-brand-ink" : "text-destructive underline"))}>{letter}</span>
                      ))
                    : word}
                </span>
              ))}
            </div>
          </div>
          <p className="sr-only" aria-live="polite">Next word: {words[done.length]}</p>
          <div className="flex gap-2">
            <Input
              ref={input}
              autoFocus
              value={typed}
              onChange={onType}
              onKeyDown={onBackspace}
              onPaste={(event) => event.preventDefault()}
              onDrop={(event) => event.preventDefault()}
              placeholder="Start typing…"
              aria-label="Type the highlighted word, then space"
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="h-11 font-mono text-base"
            />
            <Button type="button" variant="outline" size="icon" className="size-11" onClick={restart} aria-label="New words"><RotateCcw /></Button>
          </div>
          {!admin && (
            <label className="flex items-center gap-2 text-muted-foreground">
              <span className="shrink-0">Your name</span>
              <Input
                value={name}
                maxLength={NAME_MAX}
                placeholder="Guest"
                disabled={running}
                onChange={(event) => { setName(event.target.value); store(NAME_KEY, event.target.value); }}
              />
            </label>
          )}
        </div>
      )}

      {board?.stats && (
        <div className="space-y-2 border-t border-border pt-4">
          <p className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-medium"><Trophy className="size-4" aria-hidden /> Leaderboard</span>
            <span className="text-muted-foreground">{board.stats.beaten} of {board.stats.attempts} attempts beat me</span>
          </p>
          {board.stats.top.length ? (
            <ol className="space-y-1">
              {board.stats.top.map((entry, i) => (
                <li key={entry.id} className="flex items-center gap-3 tabular-nums">
                  <span className="w-4 text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                  <span className="text-muted-foreground">{entry.accuracy}%</span>
                  <span className={cn("w-20 text-right font-medium", target !== undefined && entry.wpm > target && "text-brand-ink")}>{entry.wpm} WPM</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-muted-foreground">No attempts yet. Be the first.</p>}
        </div>
      )}
    </>
  );
}
