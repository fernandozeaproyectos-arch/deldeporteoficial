import { tr } from "@/lib/i18n/core";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { TeamCrest } from "@/components/analytics/Club";
import { newsLink } from "@/lib/analytics/news-link";
import type { FootballRegion } from "@/lib/football-region";
import { Link } from "@tanstack/react-router";
import { CLUBS } from "@/lib/profiles/clubs";
import { storyPlayers } from "@/lib/profiles/profiles.functions";
import { PlayerTile } from "./Discover";

type Story = { title: string; excerpt?: string | null };
const storyText = (article: Story) => `${article.title}. ${article.excerpt ?? ""}`.slice(0, 900);
/** Shared with the article loader, so the links are already in the page Google reads. */
export const storyPlayersQuery = (article: Story) =>
  queryOptions({ queryKey: ["story-players", storyText(article)], queryFn: () => storyPlayers({ data: storyText(article) }), staleTime: Infinity, retry: false });

/** Clubs and players named in a story: only the ones recognised without doubt. */
export function StoryPeople({ article, region }: { article: { title: string; excerpt?: string | null }; region: FootballRegion | null }) {
  const { data: players = [] } = useQuery(storyPlayersQuery(article));
  const clubs = (newsLink(article, region)?.clubs ?? []).flatMap((n) => CLUBS.filter((c) => c.name === n.name));
  if (!clubs.length && !players.length) return null;
  return (
    <section data-story-people aria-labelledby="story-people" className="mt-8">
      <h2 id="story-people" className="font-display text-2xl tracking-wide">{tr("En esta nota")}</h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {clubs.map((c) => (
          <li key={c.slug} className="min-w-0">
            <Link to="/clubes/$slug" params={{ slug: c.slug }} data-club-links className="flex h-full min-h-16 min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-2.5 text-foreground no-underline hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
              <TeamCrest name={c.name} className="size-12" /><span className="min-w-0"><strong className="block break-words text-sm">{c.name}</strong><span className="text-xs text-muted-foreground">{tr("Forma, plantilla y próximos partidos")}</span></span>
            </Link>
          </li>
        ))}
        {players.map((p) => <li key={p.slug} className="min-w-0"><PlayerTile p={p} /></li>)}
      </ul>
    </section>
  );
}
