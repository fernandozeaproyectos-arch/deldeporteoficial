import { lp } from "@/lib/i18n/paths";
import { tr } from "@/lib/i18n/core";
import { application, solveProof } from "@/lib/talent";
import { useTalent } from "@/lib/useTalent";
import { useState, type FormEvent } from "react";
import { challengeTalent, submitTalent } from "@/lib/talent.functions";

export function TalentForm() {
  const { data, isPending } = useTalent();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    if (f.get("consent") !== "on") {
      setMessage(tr("Debes aceptar el aviso de privacidad."));
      return;
    }
    const value = (k: string) => String(f.get(k) || "");
    const source = new URLSearchParams(window.location.search).get("origen") || "directo";
    const origin =
      (["portada", "articulo", "quienes-somos", "corresponsales", "footer"] as const).find(
        (v) => v === source,
      ) || "directo";
    setBusy(true);
    setMessage("");
    try {
      const parsed = application.safeParse({
        name: value("name"),
        email: value("email"),
        phone: value("phone"),
        country: value("country"),
        city: value("city"),
        university: value("university"),
        career: value("career"),
        academic: value("academic"),
        area: value("area"),
        sports: value("sports"),
        availability: value("availability"),
        modality: value("modality"),
        portfolio: value("portfolio"),
        motivation: value("motivation"),
        website: value("website") as "",
        origin,
        consent: true,
      });
      if (!parsed.success) {
        setMessage(
          tr("Revisa los campos marcados como obligatorios, el enlace HTTPS y el mínimo de 20 caracteres del mensaje."),
        );
        return;
      }
      const token = await challengeTalent({ data: parsed.data.email });
      const counter = await solveProof(token);
      await submitTalent({ data: { ...parsed.data, token, counter } });
      setDone(true);
      setMessage(
        tr("Recibimos tu interés. Si tu perfil avanza, nuestro equipo se pondrá en contacto."),
      );
    } catch {
      setMessage(tr("No pudimos registrar tu solicitud. Revisa los datos e inténtalo nuevamente."));
    } finally {
      setBusy(false);
    }
  }
  const fields = [
    ["name", tr("Nombre completo"), 120, true],
    ["email", tr("Correo electrónico"), 254, true],
    ["phone", tr("WhatsApp (con código de país)"), 40, false],
    ["country", tr("País"), 100, true],
    ["city", tr("Ciudad"), 100, true],
    ["university", tr("Universidad o institución"), 160, false],
    ["career", tr("Carrera"), 160, false],
    ["academic", tr("Semestre o situación académica"), 100, false],
    ["sports", tr("Deportes de interés"), 200, false],
    ["availability", tr("Disponibilidad semanal"), 100, false],
    ["portfolio", tr("Portafolio o red profesional (HTTPS)"), 500, false],
  ] as const;
  const cls = "mt-1 w-full rounded-md border bg-background p-3";
  if (isPending) return <p>{tr("Cargando convocatoria…")}</p>;
  if (!data?.enabled) return <p>{tr("La convocatoria no está abierta actualmente.")}</p>;
  if (done) return <p role="status">{message}</p>;
  return (
    <form onSubmit={submit} className="mt-5 [overflow-wrap:anywhere] grid gap-4 sm:grid-cols-2">
      {fields.map(([key, label, max, required]) => (
        <label key={key} className="text-sm font-medium">
          {label}
          {required ? " *" : ""}
          <input
            className={cls}
            name={key}
            maxLength={max}
            required={required}
            type={
              key === "email"
                ? "email"
                : key === "portfolio"
                  ? "url"
                  : key === "phone"
                    ? "tel"
                    : "text"
            }
          />
        </label>
      ))}
      <label>{tr("Área de interés")}<select className={cls} name="area" required defaultValue="">
          <option value="" disabled>{tr("Selecciona")}</option>
          {[
            "Periodismo",
            "Comunicación",
            "Fotografía",
            "Audiovisual",
            "Mercadotecnia",
            "Diseño",
            "Gestión deportiva",
            "Corresponsal",
            "Otra",
          ].map((v) => (
            <option key={v} value={v}>{tr(v)}</option>
          ))}
        </select>
      </label>
      <label>{tr("Modalidad")}<select className={cls} name="modality" required>
          <option value="Remota">{tr("Remota")}</option>
          <option value="Presencial">{tr("Presencial")}</option>
          <option value="Híbrida">{tr("Híbrida")}</option>
        </select>
      </label>
      <label className="sm:col-span-2">{tr("¿Por qué quieres formar parte de DelDeporte? (20 a 2000 caracteres)")}<textarea
          className={cls}
          name="motivation"
          required
          minLength={20}
          maxLength={2000}
          rows={5}
        />
      </label>
      <div hidden aria-hidden>
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <label className="sm:col-span-2 flex items-start gap-2">
        <input type="checkbox" required name="consent" />{" "}
        <span>{tr("Confirmo que tengo 18 años o más y acepto que DelDeporte utilice mis datos de contacto, académicos y profesionales exclusivamente para evaluar mi postulación y contactarme sobre el programa. Conservaremos tu solicitud hasta 180 días. Usamos una cookie de seguridad de una hora para prevenir abusos. Para retirar tu consentimiento o solicitar el borrado, escribe a privacidad@deldeporte.com. Consulta la ")}<a
            className="underline"
            target="_blank"
            rel="noopener"
            href={lp("/politica-de-privacidad#talento")}
          >{tr("política de privacidad")}</a>
          .
        </span>
      </label>
      <button
        disabled={busy}
        className="rounded-md bg-primary p-3 font-bold text-primary-foreground sm:col-span-2"
      >
        {busy ? "Enviando…" : tr("Enviar postulación")}
      </button>
      <p role="status" className="sm:col-span-2">
        {message}
      </p>
    </form>
  );
}
