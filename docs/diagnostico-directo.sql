-- Solo lectura desde Lovable SQL. Horas de Madrid. tt = personal, tt-team = oficial.
-- Duración transcurrida desde el inicio, incluidas posibles pausas administrativas.
-- Elegibilidad actual no prueba impresiones. Para comprobar tarjetas usar scripts/observar-directo.py durante la emisión.
select l.at_time at time zone 'Europe/Madrid' as hora_madrid,
 l.action as evento,
 b.live_source as cuenta,
 b.begins at time zone 'Europe/Madrid' as inicio,
 b.ends_at at time zone 'Europe/Madrid' as limite,
 round(extract(epoch from (least(now(),
 b.ends_at,
 coalesce(c.cierre,now()))-b.begins))/60,1) as minutos,
 c.cierre at time zone 'Europe/Madrid' as fin,c.action as motivo,coalesce(a.status='published' and a.approved_at is not null and a.is_original and a.content_origin='correspondent' and p.visible and p.account=a.author_id and b.confirmed and b.stream='En vivo' and now()>=b.begins and now()<b.ends_at,false) as elegible_ahora,
 s.visible as proyecto_visible
from public.live_log l
left join public.bureau_stories b on b.article=l.item
left join public.articles a on a.id=b.article
left join public.bureaus p on p.slug=l.bureau
left join public.bureau_series s on s.slug=b.series and s.bureau=p.slug
left join lateral (select at_time as cierre,
 action from public.live_log e where e.item=l.item and e.action in ('Finalizada','Vencida','Cancelada','Retirada') order by at_time desc limit 1) c on true
where l.bureau='el-kelbys' and l.at_time>now()-interval '72 hours'
order by l.at_time desc limit 100;
