# Roca Firme a las Naciones

Sitio de la iglesia, publicado en Cloudflare Pages (proyecto `rocafirmealasnaciones`).

- `public/`: la página (textos, estilos y comportamiento).
- `public/_worker.js`: lee YouTube y Facebook, y guarda el resultado en KV. Se renueva con las visitas, como máximo cada 30 minutos. Incluye el contenido de respaldo.

## Videos

Se actualizan solos desde el canal de YouTube. No requieren clave.

## Fotos

La galería toma las fotos de la carpeta `fotos/` de este repositorio, que debe ser público. Para agregar fotos: súbelas a `fotos/` (nombres sin espacios ni acentos, en .jpg o .webp) y anótalas en `fotos/galeria.json`. Aparecen en unos 30 minutos, sin volver a publicar.

Para que la galería lea Facebook sola:

1. En developers.facebook.com, un administrador de la página crea una app y genera un token de acceso **de la página** de larga duración con el permiso `pages_read_engagement` (y `pages_show_list` para elegir la página).
2. En Cloudflare: Workers & Pages > `rocafirmealasnaciones` > Settings > Variables and Secrets. Agregar un secreto llamado `FB_PAGE_TOKEN` en producción y volver a publicar.

El token nunca debe guardarse en este repositorio.

## Publicaciones

El primer cuadro es el muro de Facebook y se actualiza solo. Los demás son publicaciones destacadas: `PUBLICACIONES` en `public/_worker.js`.

## Eventos y notas

Se guardan en la base de datos D1 `roca-firme-agenda` (tablas en `esquema.sql`). En la página: Eventos > Administrar > escribir el código. Con el código se puede agregar, editar y borrar, y también cambiar el código. Tras 8 intentos fallidos se bloquea esa conexión 15 minutos.

## Horarios y dirección

Están en `public/index.html`, sección `visitanos`, y el horario del domingo también en la portada.

## Desarrollo

    npm install
    npm test
    npm run dev
    npm run deploy

## Música

La sección Música incrusta una lista de Spotify; lo que cambie en esa lista cambia solo en la página. Para usar otra, reemplaza el identificador `2HWscRmdtOQ7bUrJDMjESl` (aparece dos veces) en `public/index.html`.
