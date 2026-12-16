# patagonia_app_datos

Datos públicos de **Recorre Carretera Austral**, la audioguía por GPS de la Carretera Austral (Chile). La app los descarga al abrirse con conexión y los guarda para usarlos sin señal.

| Archivo | Qué contiene |
|---|---|
| `data/events.json` | Calendario de fiestas costumbristas de los pueblos de la ruta, con fechas, descripción y fuentes, en español, inglés y portugués. |
| `data/services.json` | Servicios clave por categoría (combustible, hospitales, CESFAM y postas, farmacias, Carabineros, cajeros, talleres y barcazas), con coordenadas, teléfono y fuentes. |
| `data/howto.json` | «¿Cómo llego a la Carretera Austral?»: rutas desde Puerto Montt, tramos con horarios y reservas, consejos y videos de YouTube. |
| `data/fishing.json` | Pesca: ríos y lagos con especies, temporada, acceso y reglas; especies, moscas y señuelos, reglas de Sernapesca y videos. Las fotos (`photos`) son archivos que ya trae la app en `img/`. |
| `data/trekking.json` | Trekking: senderos con distancia, duración, dificultad, horarios y cuidados según CONAF; equipamiento, reglas y videos. Las fotos también vienen en la app. |
| `data/hunting.json` | Caza: animales cazables, dañinos y protegidos, temporadas y cuotas de la Zona Austral, armas y métodos permitidos, permiso del SAG y áreas donde no se caza, según el Reglamento de la Ley de Caza. |
| `tools/` | Actualizador de fiestas y revisor de fuentes y videos (Node, sin dependencias) y sus pruebas. |

## Cómo se mantienen al día

Cada lunes a las 8:00 (hora de Chile), la GitHub Action «Actualizar datos»:

1. actualiza las fechas de las fiestas con el calendario público de [aysenpatagonia.cl/eventos](https://aysenpatagonia.cl/eventos);
2. revisa que las fuentes respondan y que los videos sigan disponibles; quita los videos borrados y deja en el resumen de la ejecución los enlaces caídos, para revisarlos a mano;
3. si algo cambió, guarda el cambio con un commit.

También se puede lanzar a mano en la pestaña **Actions**. No usa inteligencia artificial. Las fiestas de la región de Los Lagos (Chaitén, Futaleufú, Palena, Hornopirén) no están en el calendario regional y se revisan a mano.

Probar las herramientas:

```sh
node --test tools/*.test.mjs
node tools/fiestas.mjs --dry
```

## Editar los datos

- Cada archivo tiene un campo `updated` (fecha y hora en UTC). La app solo reemplaza sus datos por una versión con `updated` más reciente, así que **al editar a mano hay que actualizar ese campo**.
- La app valida el formato antes de usar un archivo (por ejemplo, que cada fiesta tenga mes y localidad, y cada servicio coordenadas). Si un archivo no pasa la validación, la app sigue usando los datos que ya tenía.

## Fuentes

Prensa regional, municipios, MINSAL, Servicio de Salud Aysén, navieras, bancos, el calendario regional de turismo y OpenStreetMap (© colaboradores de OpenStreetMap). La fuente de cada dato está junto al dato. Fechas y horarios cambian: confírmalos antes de viajar.
