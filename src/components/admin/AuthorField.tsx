import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listArticleAuthors } from "@/lib/admin.functions";
import { authorChoices, DEFAULT_AUTHOR, sameAuthor } from "@/lib/article-authors";

const OTHER = "__other__";
const box = "w-full rounded-md border bg-background px-2 py-1.5 text-sm";

export function AuthorField({ value, onChange, isEditor, original }: {
  value: string; onChange: (author: string) => void; isEditor: boolean; original: boolean;
}) {
  const fetchAuthors = useServerFn(listArticleAuthors);
  const { data } = useQuery({ queryKey: ["article-authors"], queryFn: () => fetchAuthors(), enabled: isEditor && !original, staleTime: 300_000 });
  const [writing, setWriting] = useState(false);
  if (!isEditor || original) return (
    <div>
      <p className="text-sm font-medium">{value || DEFAULT_AUTHOR}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {original ? "Contenido original del corresponsal: su firma está protegida." : "Un editor puede cambiar la firma."}
      </p>
    </div>
  );
  const choices = data ?? authorChoices([]);
  const known = choices.find((name) => sameAuthor(name, value));
  // A signature outside the list stays selectable: opening a story never changes its author.
  const options = known || writing || !value.trim() ? choices : [...choices, value];
  return (
    <div className="space-y-2">
      <select aria-label="Autor" className={box} value={writing ? OTHER : known ?? (value.trim() ? value : DEFAULT_AUTHOR)}
        onChange={(e) => {
          const other = e.target.value === OTHER;
          setWriting(other);
          onChange(other ? "" : e.target.value);
        }}>
        {options.map((name) => <option key={name} value={name}>{name}</option>)}
        <option value={OTHER}>Otra persona…</option>
      </select>
      {writing && <input aria-label="Nombre del autor" autoFocus maxLength={120} className={box} value={value}
        placeholder="Nombre y apellido" onChange={(e) => onChange(e.target.value)} />}
      <p className="text-[11px] text-muted-foreground">Si no eliges a nadie, firma {DEFAULT_AUTHOR}.</p>
    </div>
  );
}
