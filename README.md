# Roca Firme a las Naciones

Sitio de la iglesia, publicado como Worker de Cloudflare.

- `public/`: la página (textos, estilos y comportamiento).
- `src/index.js`: cada 30 minutos lee YouTube y Facebook, y guarda el resultado en KV.
- `src/inicial.js`: contenido de respaldo.

## Videos

Se actualizan solos desde el canal de YouTube. No requieren clave.

## Fotos

Sin token, la página muestra insertos oficiales de Facebook: tres publicaciones fijas (`src/inicial.js`) y el muro, que se actualiza solo.

Para que cada publicación nueva con fotos cree su propia sección en la galería:

1. En developers.facebook.com, un administrador de la página crea una app y genera un token de acceso **de la página** de larga duración con el permiso `pages_read_engagement` (y `pages_show_list` para elegir la página).
2. En Cloudflare: Workers > `roca-firme-a-las-naciones` > Settings > Variables and Secrets. Agregar un secreto llamado `FB_PAGE_TOKEN`.

El token nunca debe guardarse en este repositorio.

## Horarios y dirección

Están en `public/index.html`, sección `visitanos`, y el horario del domingo también en la portada.

## Desarrollo

    npm install
    npm test
    npm run dev
    npm run deploy
