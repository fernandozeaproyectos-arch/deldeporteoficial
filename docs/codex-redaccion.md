# Redacción de DelDeporte desde Codex

El servicio MCP editorial está disponible en `https://deldeporte.com/mcp`. Usa la autenticación OAuth y las funciones editoriales existentes; no necesita el agente de Lovable, un modelo de IA adicional, ni una clave service-role en Codex. La configuración de proyecto `.codex/config.toml` declara el servidor. Sólo funciona una vez desplegada la versión del servidor.

## Activar la conexión

Con el proyecto abierto y de confianza, abre Codex, comprueba `codex mcp list` y ejecuta `codex mcp login deldeporte`. Si tu instalación no carga la configuración del proyecto, usa `codex mcp add deldeporte --url https://deldeporte.com/mcp` y luego completa la autenticación. Inicia sesión con tu cuenta autorizada de DelDeporte. En el flujo de consentimiento editorial exclusivamente, usa correo y contraseña o solicita un acceso de correo para una cuenta existente, sin el proveedor social de Lovable. El acceso por correo depende de que Supabase permita este método para tu cuenta y de su configuración de SMTP y URLs permitidas; debe autorizar el retorno a `/auth` con el parámetro `redirect`. El servicio de producción debe desplegar esta versión antes de probar la conexión. La pantalla de consentimiento vuelve a verificar los permisos editoriales y conserva `authorization_id` al iniciar sesión. No pegues contraseñas, tokens ni claves privadas en los prompts ni en Git.

## Flujo editorial

1. `get_brand_guidelines`: consultar las reglas editoriales.
2. `list_editorial_authors`: mostrar al usuario las firmas disponibles; **preguntar quién escribió el reportaje**. Nunca elegir automáticamente a un corresponsal. Redacción es una opción. El administrador puede seleccionar otros colaboradores o corresponsales visibles; el editor puede elegir su propia firma o Redacción; el redactor sólo Redacción, conforme a los permisos del sistema.
3. `create_editorial_draft`: enviar el titular, entradilla, contenido, género, categoría y clave de firma elegida. Confirmar atribución al elegir una persona; la delegación a corresponsal exige un UUID estable para reintentos. El resultado es siempre un borrador privado, no una publicación.
4. `upload_editorial_image`: únicamente imágenes listas para publicarse, propias o autorizadas, sin matrículas ni identificadores privados cuando no sean necesarios. La URL del archivo de imagen es de acceso público; **no subir material confidencial o evidencia sin censurar**. Máximo 4 MiB, JPEG/PNG/WebP.
5. `edit_editorial_article`: añadir la portada y su crédito y pie, las imágenes de respaldo con crédito y pie individual, fuentes, SEO y los cambios al cuerpo. La firma no se altera. Cuando la nota sea una cobertura propia de un corresponsal seleccionado, no inventar una URL de una fuente externa. Las demás notas siguen el control de fuente vigente.
6. Una vez revisada la nota y confirmados los derechos visuales, pedir autorización explícita para usar `status: "published"` y, si procede, destacar (`featured: true`). Si falla un control editorial, el borrador queda en revisión o se rechaza el cambio; nunca confirmar una publicación que el servicio no devolvió como publicada.
7. `list_recent_articles`: verificar el estado y, si se publicó, comprobar su URL. No publicar automáticamente en redes.

La elección de autor usa las firmas registradas, no nombres libres. La atribución a otro integrante de redacción se registra con el RPC auditado de reasignación; los corresponsales conservan el circuito de delegación administrativa, su perfil y su registro de autoría. Ninguna herramienta desactiva RLS ni usa la clave de servicio para mutaciones editoriales. No implica cambios de estructura de la base de datos.

Las fotografías complementarias aparecen dentro de la nota, antes de los contenidos relacionados. La imagen estelar conserva el campo de portada. El reportaje se compone en texto plano: los créditos no se escriben en el cuerpo.
