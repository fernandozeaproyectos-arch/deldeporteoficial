# Acceso editorial desde Codex (rama work)

La integración MCP está registrada en `.codex/config.toml`. Para conectar Codex, usa `codex mcp login deldeporte` y una cuenta editorial existente; la pantalla de autorización y el panel /admin utilizan correo y contraseña o acceso por correo cuando Supabase lo permite. La autorización conserva el identificador OAuth y exige el rol editorial vigente. No compartas tokens ni contraseñas en chats.

Mientras se adapte el flujo MCP de publicación a las reglas actuales de work, usa el panel CMS autenticado para reportajes con firma seleccionable (Redacción, editor o corresponsal), acreditación de imágenes y vídeos en el cuerpo. El selector de firma y los controles de fuente, portada y edición auditada ya existen en work. No modifiques autoría sin confirmación de quien realizó la nota ni inventes fuente o hechos. La firma editorial y el crédito de cobertura son campos/atribuciones distintos. No uses SQL privilegiado para saltar la revisión.

La autenticación por correo depende de las reglas de Supabase y URLs de retorno. Un despliegue directo de hosting no activa al agente de Lovable.
