// [Atlas] A32 : quotas d'API externes (Etsy Redline, Etsy File Drawer) dans un petit panneau en bas à
// droite, à côté de la saisie, affiché et caché avec le panneau des détails de session. Le serveur lit les
// relevés que les scripts écrivent dans ~/.claude/atlas/api-usage/.
import { formatDuration } from "@t3tools/shared/usageLimitsCopy";
import { useEffect, useState } from "react";

import { Tooltip, TooltipPopup, TooltipTrigger } from "../../components/ui/tooltip";
import { readDesktopPrimaryBearerToken } from "../../environments/primary/desktopAuth";
import { resolvePrimaryEnvironmentHttpUrl } from "../../environments/primary/target";
import { useNowMinute } from "../../hooks/useNowMinute";
import { observeResize } from "../../lib/observeResize";
import { cn } from "../../lib/utils";
import { useAtlasNormalMode } from "../modes/AtlasModes";

interface ApiUsage {
  readonly label: string;
  readonly limit: number;
  readonly remaining: number;
  readonly perSecond: { readonly limit: number; readonly remaining: number } | null;
  readonly updatedAt: string;
  readonly stale: boolean;
}

async function fetchApiUsage(): Promise<ReadonlyArray<ApiUsage> | null> {
  try {
    const token = await readDesktopPrimaryBearerToken();
    const response = await fetch(resolvePrimaryEnvironmentHttpUrl("/api/atlas/api-usage"), {
      headers: token ? { authorization: `Bearer ${token}` } : {},
      // Desktop sends its token without cookies, like environments/primary/httpLayer.ts: its CORS refuses credentials.
      credentials: token ? "omit" : "include",
    });
    return response.ok ? ((await response.json()) as ReadonlyArray<ApiUsage>) : null;
  } catch {
    return null;
  }
}

// Card width (w-70, the thread details card's 280px) plus its right-3 margin and a little air.
const GUTTER_PX = 300;

export function AtlasApiUsagePanel({ open }: { readonly open: boolean }) {
  const [besideComposer, setBesideComposer] = useState(true);
  // A34 : hidden in normal mode, like the hidden projects.
  const hiddenByMode = useAtlasNormalMode();
  const attach = (anchor: HTMLDivElement | null) => {
    const overlay = anchor?.parentElement;
    const stack = overlay?.querySelector('[data-chat-composer-stack="true"]');
    if (!overlay || !stack) return;
    // Beside the composer when the gutter fits the card, or below it on a new thread (composer centred).
    return observeResize([overlay, stack], () => {
      const area = overlay.getBoundingClientRect();
      const composer = stack.getBoundingClientRect();
      setBesideComposer(
        area.right - composer.right >= GUTTER_PX || area.bottom - composer.bottom > 150,
      );
    });
  };
  return (
    // Stays mounted while hidden so it reopens with its numbers; never over the composer.
    <div
      ref={attach}
      className={cn(
        "pointer-events-none absolute right-3 bottom-[calc(env(safe-area-inset-bottom)+1.25rem)]",
        (!open || !besideComposer || hiddenByMode) && "invisible",
      )}
    >
      <ApiUsageCard />
    </div>
  );
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

function ApiUsageCard() {
  const [entries, setEntries] = useState<ReadonlyArray<ApiUsage> | null>(null);
  const now = Date.parse(`${useNowMinute()}:00Z`);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- relit les relevés écrits sur le disque par les scripts
  useEffect(() => {
    let alive = true;
    const load = () => void fetchApiUsage().then((next) => alive && setEntries(next));
    load();
    const timer = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  if (entries === null) return null;
  return (
    <div
      data-atlas="A32"
      className="dropdown-glass pointer-events-auto flex w-70 flex-col gap-1 rounded-2xl p-1.5"
    >
      {entries.length === 0 ? (
        <p className="px-1.5 text-2xs text-muted-foreground">No API calls recorded yet</p>
      ) : (
        entries.map((entry) => {
          const spent = entry.limit - entry.remaining;
          const used = Math.round((spent / entry.limit) * 100);
          return (
            <Tooltip key={entry.label}>
              <TooltipTrigger
                render={
                  <div
                    tabIndex={0}
                    aria-label={`${entry.label}: ${spent} of ${entry.limit} calls used today`}
                    className="flex cursor-default flex-col gap-1 rounded-lg px-1.5 py-1 text-2xs tabular-nums outline-none hover:bg-black/[0.035] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset dark:hover:bg-white/[0.08]"
                  />
                }
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-muted-foreground">{entry.label}</span>
                  <span
                    className={cn(
                      "shrink-0 font-medium",
                      used >= 90
                        ? "text-error-foreground"
                        : used >= 80
                          ? "text-warning-foreground"
                          : "text-foreground/80",
                    )}
                  >
                    {compact.format(spent)} / {compact.format(entry.limit)}
                  </span>
                </span>
                <span className="relative h-[3px] rounded-full bg-muted-foreground/30 dark:bg-muted-foreground/20">
                  {used > 0 ? (
                    <span
                      className={cn(
                        "absolute inset-y-0 left-0 rounded-full",
                        used >= 90 ? "bg-error" : used >= 80 ? "bg-warning" : "bg-foreground/80",
                      )}
                      style={{ width: `max(${used}%, 6px)` }}
                    />
                  ) : null}
                </span>
              </TooltipTrigger>
              <TooltipPopup side="left" sideOffset={12}>
                <div className="flex flex-col gap-0.5">
                  <span className="text-foreground">
                    {entry.label}: {spent.toLocaleString("en-US")} of{" "}
                    {entry.limit.toLocaleString("en-US")} calls used today
                  </span>
                  {entry.perSecond ? (
                    <span className="text-muted-foreground">
                      Up to {entry.perSecond.limit} calls per second
                    </span>
                  ) : null}
                  <span className="text-muted-foreground">
                    Last call {formatDuration(now - Date.parse(entry.updatedAt))} ago
                  </span>
                </div>
              </TooltipPopup>
            </Tooltip>
          );
        })
      )}
    </div>
  );
}
