import { useEffect, useState, type FormEvent } from "react";
import { getTalentSettings, submitTalent } from "@/lib/talent.functions";

export function TalentForm(){
 const [enabled,setEnabled]=useState(false);
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [done,setDone]=useState(false);
 useEffect(()=>{getTalentSettings().then(s=>setEnabled(s.enabled)).catch(()=>setEnabled(false)).finally(()=>setReady(true));},[]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault(); if(busy)return;
  const f=new FormData(e.currentTarget);
  if(f.get("consent")!=="on"){setMessage("Debes aceptar el aviso de privacidad.");return;}
  const value=(k:string)=>String(f.get(k)||"");
  const source=new URLSearchParams(window.location.search).get("origen")||"directo";
  const origin=(["portada","articulo","quienes-somos","corresponsales","footer"] as const).find(v=>v===source)||"directo";
  setBusy(true);setMessage("");
  try{
   await submitTalent({data:{name:value("name"),email:value("email"),phone:value("phone"),country:value("country"),city:value("city"),university:value("university"),career:value("career"),academic:value("academic"),area:value("area"),sports:value("sports"),availability:value("availability"),modality:value("modality"),portfolio:value("portfolio"),motivation:value("motivation"),website:value("website") as "",origin,consent:true}});
   setDone(true);setMessage("Recibimos tu interés. Si tu perfil avanza, nuestro equipo se pondrá en contacto.");
  }catch{setMessage("No pudimos registrar tu solicitud. Revisa los datos e inténtalo nuevamente.");}finally{setBusy(false);}
 }
 const fields=[["name","Nombre completo",120,true],["email","Correo electrónico",254,true],["phone","WhatsApp (con código de país)",40,false],["country","País",100,true],["city","Ciudad",100,true],["university","Universidad o institución",160,false],["career","Carrera",160,false],["academic","Semestre o situación académica",100,false],["sports","Deportes de interés",200,false],["availability","Disponibilidad semanal",100,false],["portfolio","Portafolio o red profesional (HTTPS)",500,false]] as const;
 const cls="mt-1 w-full rounded-md border bg-background p-3";
 if(!ready)return <p>Cargando convocatoria…</p>;
 if(!enabled)return <p>La convocatoria no está abierta actualmente.</p>;
 if(done)return <p role="status">{message}</p>;
 return <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
 {fields.map(([key,label,max,required])=><label key={key} className="text-sm font-medium">{label}<input className={cls} name={key} maxLength={max} required={required} type={key==="email"?"email":key==="portfolio"?"url":key==="phone"?"tel":"text"}/></label>)}
 <label>Área de interés<select className={cls} name="area" required defaultValue=""><option value="" disabled>Selecciona</option>{["Periodismo","Comunicación","Fotografía","Audiovisual","Mercadotecnia","Diseño","Gestión deportiva","Corresponsal","Otra"].map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Modalidad<select className={cls} name="modality" required><option>Remota</option><option>Presencial</option><option>Híbrida</option></select></label>
 <label className="sm:col-span-2">¿Por qué quieres formar parte de DelDeporte?<textarea className={cls} name="motivation" required minLength={20} maxLength={2000} rows={5}/></label>
 <div hidden aria-hidden><input name="website" tabIndex={-1} autoComplete="off"/></div>
 <label className="sm:col-span-2 flex items-start gap-2"><input type="checkbox" required name="consent"/> <span>Confirmo que tengo 18 años o más y acepto que DelDeporte utilice mis datos de contacto, académicos y profesionales exclusivamente para evaluar mi postulación y contactarme sobre el programa. Consulta la <a className="underline" href="/politica-de-privacidad">política de privacidad</a>.</span></label>
 <button disabled={busy} className="rounded-md bg-primary p-3 font-bold text-primary-foreground sm:col-span-2">{busy?"Enviando…":"Enviar postulación"}</button>
 <p role="status" className="sm:col-span-2">{message}</p>
 </form>;
}
