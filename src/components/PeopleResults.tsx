import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";
import { PortraitImage } from "@/components/PortraitImage";
import type { SearchPerson } from "@/lib/articles.functions";

/** Correspondents named in the search, with the way into their profile. */
export function PeopleResults({ people, onPick, className = "" }: { people: SearchPerson[]; onPick?: () => void; className?: string }) {
  if (!people.length) return null;
  return (
    <div data-people-results className={className}>
      <p className="px-2 pb-1 pt-2 text-xs font-bold text-muted-foreground">{tr("Corresponsales")}</p>
      {people.map((person) => (
        <Link
          key={person.slug}
          to="/corresponsales/$slug"
          params={{ slug: person.slug }}
          onClick={onPick}
          className="flex min-h-12 min-w-0 items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          {person.portrait && (
            <PortraitImage src={person.portrait} className="size-10" alt="" position={person.portrait_y} onError={() => {}} />
          )}
          <span className="min-w-0">
            <strong className="block break-words">{person.name}</strong>
            <span className="text-xs text-muted-foreground">{tr("Corresponsal · ver su perfil")}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
