import { lp } from "@/lib/i18n/paths";
import { countryName, tr } from "@/lib/i18n/core";
import { PortraitImage } from "./PortraitImage";
import { useEffect, useState } from "react";
import { ArrowUpRight, Radio } from "lucide-react";
import { activeLive, social } from "@/lib/dispatch-media";
import type { Directory, Story } from "@/lib/bureau";
export function LiveCard({ story: x, data }: { story: Story; data: Directory }) {
  const [broken, mark] = useState("");
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    tick(Date.now());
    const id = setTimeout(
      () => tick(Date.now()),
      Math.max(0, Date.parse(x.ends_at!) - Date.now() + 20),
    );
    return () => clearTimeout(id);
  }, [x.ends_at]);
  const p = data.people.find((a) => a.slug === x.bureau),
    s = data.projects.find((a) => a.slug === x.series && a.bureau === x.bureau);
  const source = social(x.video_url || ""),
    player = x.simulcast ? social(x.simulcast) : source;
  if (!activeLive(x, now) || !p || !source || ![tr("TikTok LIVE"), "YouTube"].includes(source.name))
    return null;
  const date = new Date(now).toISOString().slice(0, 10);
  const embed = player?.name === "YouTube" && player.embed;
  return (
    <article className="my-5 overflow-hidden rounded-2xl bg-slate-950 text-white shadow-lg">
      <div className={"grid items-center " + (embed ? "md:grid-cols-2" : "")}>
        <div className="p-5 md:p-7">
          <div className="flex flex-wrap gap-3 items-center text-sm font-bold">
            <span className="inline-flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-xs font-black tracking-widest">
              <Radio size={16} />{tr("EN VIVO")}</span>
            {source.name}
            {x.simulcast ? " + YouTube" : ""}
          </div>
          <h2 className="my-4 font-display text-3xl leading-tight break-words md:text-4xl">
            {x.title}
          </h2>
          <div className="flex gap-3 items-center">
            {p.portrait && p.portrait !== broken ? (
              <PortraitImage
                position={p.portrait_y}
                src={p.portrait}
                alt=""
                onError={() => mark(p.portrait)}
                className="size-14"
              />
            ) : (
              <span className="grid place-items-center size-14 rounded-full bg-emerald-300 text-slate-900 font-black">
                {p.name
                  .split(" ")
                  .map((k) => k[0])
                  .join("")
                  .slice(0, 2)}
              </span>
            )}
            <div>
              <a className="font-bold" href={lp("/corresponsales/" + p.slug)}>
                {p.name}
              </a>
              <p className="text-sm text-slate-300">
                {p.city}, {countryName(p.country)}
              </p>
            </div>
          </div>
          <a
            className="mt-5 inline-flex items-center rounded-lg px-4 py-3 gap-2 bg-emerald-300 text-slate-950 font-bold"
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
          >{tr("Ver en {0} ", [source.name])}<ArrowUpRight size={17} />
          </a>
          {x.simulcast && embed && (
            <a
              className="ml-3 inline-block underline"
              href={player.url}
              rel="noopener noreferrer"
              target="_blank"
            >{tr("Abrir YouTube ↗")}</a>
          )}
        </div>
        {embed && (
          <iframe
            className="aspect-video w-full border-0"
            allowFullScreen
            title={x.title}
            src={embed}
            referrerPolicy="strict-origin-when-cross-origin"
            allow="encrypted-media; picture-in-picture; fullscreen"
          />
        )}
      </div>
      {s?.sponsor &&
        s.commercial &&
        (!s.since || s.since <= date) &&
        (!s.until_day || date <= s.until_day) && (
          <footer className="flex items-center gap-2 bg-slate-800 p-3 text-sm text-white">{tr("Con el apoyo de ")}{s.logo && <img className="max-h-9 max-w-28" alt="" src={s.logo} />}{" "}
            {s.destination ? (
              <a href={s.destination} rel="sponsored noopener" className="font-bold">
                {s.sponsor}
              </a>
            ) : (
              s.sponsor
            )}
          </footer>
        )}
    </article>
  );
}
