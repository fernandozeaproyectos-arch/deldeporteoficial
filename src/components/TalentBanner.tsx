import { useEffect, useState } from "react";
import { getTalentSettings } from "@/lib/talent.functions";
import { ArrowRight, Mic } from "lucide-react";

export function TalentBanner({ origin = "portada" }: { origin?: string }) {
  const [config, setConfig] = useState<Awaited<ReturnType<typeof getTalentSettings>> | null>(null);
  useEffect(() => { getTalentSettings().then(setConfig).catch(() => setConfig(null)); }, []);
  if (!config?.enabled || !config.placements.some(p => p === origin)) return null;
  return (
    <aside className="my-8 overflow-hidden rounded-lg border border-border bg-card p-5 sm:p-7">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Mic size={28} aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Convocatoria de talento 2027</p>
          <h2 className="mt-2 font-display text-2xl leading-tight sm:text-3xl">{config.headline}</h2>
          <p className="mt-2 text-sm text-muted-foreground">Periodismo, comunicación, fotografía y producción audiovisual. Construye tu portafolio con DelDeporte.</p>
        </div>
        <a href={"/talento?origen=" + encodeURIComponent(origin)} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-4 py-3 text-sm font-bold text-primary-foreground">
          Únete al equipo <ArrowRight size={18} aria-hidden />
        </a>
      </div>
    </aside>
  );
}

export function TalentLink({origin,children,className}:{origin:string;children:import("react").ReactNode;className?:string}){
 const [visible,setVisible]=useState(false);
 useEffect(()=>{getTalentSettings().then(s=>setVisible(s.enabled&&s.placements.some(p=>p===origin))).catch(()=>setVisible(false));},[origin]);
 return visible?<a className={className} href={"/talento?origen="+encodeURIComponent(origin)}>{children}</a>:null;
}
