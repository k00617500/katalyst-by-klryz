"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Keyboard, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { TypingTest } from "@/components/sections/wpm-challenge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setWpmTargetAction } from "@/app/admin/(dashboard)/settings/actions";
import { MAX_WPM, MIN_WPM, TEST_SECONDS } from "@/lib/typing-test";

export function WpmTargetControl({ initialTarget }: { initialTarget: number }) {
  const [value, setValue] = useState(String(initialTarget));
  const [message, setMessage] = useState<{ error?: string; success?: boolean }>({});
  const [pending, startTransition] = useTransition();
  const [testing, setTesting] = useState(false);

  const saveTarget = (wpm: number) => {
    setMessage({});
    startTransition(async () => {
      const result = await setWpmTargetAction(wpm);
      setMessage(result.error ? { error: result.error } : { success: true });
    });
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    saveTarget(Number(value));
  };

  const saveFromTest = (wpm: number) => {
    setTesting(false);
    setValue(String(wpm));
    saveTarget(wpm);
  };

  return (
    <form onSubmit={save} className="space-y-3">
      <p className="text-sm text-muted-foreground">Visitors press Ctrl+K on the About page and try to beat this score in a {TEST_SECONDS}-second test.</p>
      <Button type="button" variant="outline" onClick={() => setTesting(true)}>
        <Keyboard /> Type to set it
      </Button>
      <div className="space-y-1.5">
        <Label htmlFor="wpm-target">WPM to beat</Label>
        <div className="flex gap-2">
          <Input id="wpm-target" type="number" min={MIN_WPM} max={MAX_WPM} step={1} required value={value} onChange={(event) => setValue(event.target.value)} className="w-28" />
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="size-3.5 animate-spin" />}
            Save
          </Button>
        </div>
      </div>
      <p className="text-sm" aria-live="polite">
        {message.success && <span className="text-brand-ink">Saved.</span>}
        {message.error && <span className="text-destructive">{message.error}</span>}
      </p>
      <Dialog open={testing} onOpenChange={setTesting}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto p-5 sm:max-w-2xl sm:p-7">
          <TypingTest onSetTarget={saveFromTest} />
        </DialogContent>
      </Dialog>
    </form>
  );
}
