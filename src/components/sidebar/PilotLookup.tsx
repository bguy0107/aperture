'use client';

import { useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { zkillboardCharacterUrl } from '@/lib/integrations/links';
import { lookUpPilotsOnServer } from '@/lib/pilots/client';
import { cn } from '@/lib/utils';
import type { PilotLookupResult } from '@/types';

export function PilotLookup() {
  const [text, setText] = useState('');
  const [result, setResult] = useState<PilotLookupResult | null>(null);
  const [loading, setLoading] = useState(false);
  // Only the newest lookup may write its result; clearing also bumps this.
  const latestLookup = useRef(0);

  async function lookUp(list: string) {
    if (!list.trim()) return;
    const lookup = ++latestLookup.current;
    setLoading(true);
    setResult(null);
    const response = await lookUpPilotsOnServer(list);
    if (lookup !== latestLookup.current) return;
    setLoading(false);
    if (response.ok) setResult(response.data);
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = e.clipboardData.getData('text');
    if (!pasted.trim()) return;
    // A new Local list replaces the last one rather than landing at the caret.
    e.preventDefault();
    setText(pasted);
    // Following a character holds off while a text field has focus.
    e.currentTarget.blur();
    void lookUp(pasted);
  }

  function clear() {
    latestLookup.current++;
    setText('');
    setResult(null);
    setLoading(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <label htmlFor="pilot-lookup" className="text-[10px] uppercase text-muted-foreground">
          Pilot lookup
        </label>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={loading || !text.trim()}
            onClick={() => void lookUp(text)}
          >
            {loading ? 'Looking up…' : 'Look up'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={!text && !result}
            onClick={clear}
          >
            Clear
          </Button>
        </div>
      </div>
      <textarea
        id="pilot-lookup"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={handlePaste}
        placeholder="Paste the Local member list"
        className={cn(
          'w-full resize-none rounded-md border border-border bg-background px-2 py-1.5 text-xs outline-none focus:h-20 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40',
          result ? 'h-8' : 'h-20',
        )}
        spellCheck={false}
      />
      {result ? <PilotResults result={result} /> : null}
    </div>
  );
}

function PilotResults({ result }: { result: PilotLookupResult }) {
  const { pilots, notFound } = result;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-muted-foreground">
        {pilots.length === 1 ? '1 pilot' : `${pilots.length} pilots`}
      </span>
      {pilots.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {pilots.map((pilot) => (
            <li key={pilot.characterId} className="flex items-center justify-between gap-2">
              <span className="truncate" title={pilot.name}>
                {pilot.name}
              </span>
              <a
                href={zkillboardCharacterUrl(pilot.characterId)}
                target="_blank"
                rel="noreferrer"
                aria-label={`${pilot.name} on zKillboard`}
                className="inline-flex shrink-0 items-center gap-1 rounded border border-border px-1.5 py-0.5 hover:bg-accent"
              >
                zKill
                <ExternalLink className="size-3" />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {notFound.length > 0 ? (
        <p className="break-words text-muted-foreground">
          Not found: {notFound.join(', ')}
        </p>
      ) : null}
    </div>
  );
}
