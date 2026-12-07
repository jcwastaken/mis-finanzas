# Mis Finanzas

App personal para controlar gastos, ingresos, la tarjeta de crédito y los pagos fijos, en lempiras.
Es una **app web instalable (PWA)**: funciona en el iPhone como una app normal, sin pasar por la App Store, y abre sin internet.

No usa librerías ni pasos de compilación: son archivos HTML, CSS y JavaScript que puedes editar directamente.

## Probarla en la computadora

```powershell
powershell -ExecutionPolicy Bypass -File servidor.ps1
```

Luego abre <http://localhost:5173>.

## Ponerla en el iPhone

El iPhone necesita abrirla desde una dirección `https://`. La forma gratis más simple es **GitHub Pages**:

1. Crea un repositorio en GitHub y sube esta carpeta.
2. En el repositorio: *Settings → Pages → Deploy from a branch → main / root*.
3. En el iPhone, abre la dirección que te da GitHub en **Safari** → *Compartir* → **Agregar a pantalla de inicio**.

> Importante: por ahora los datos viven **solo en el dispositivo** donde los registras. Usa *Más → Ajustes → Descargar respaldo* de vez en cuando.

## Qué hay en cada archivo

| Archivo | Qué hace |
|---|---|
| `index.html` | Estructura de la página y barra inferior |
| `css/app.css` | Todo el diseño. Los colores están al inicio en `:root` |
| `js/app.js` | Arranque y navegación entre pantallas |
| `js/store.js` | Datos en memoria, guardado, respaldo y **datos iniciales** (categorías, cuentas) |
| `js/calc.js` | Cálculos: saldos, totales del mes, ciclo de la tarjeta, pagos fijos |
| `js/views/quickadd.js` | Pantalla de registro rápido (teclado numérico) |
| `js/views/home.js` | Inicio |
| `js/views/movements.js` | Lista de movimientos |
| `js/views/analysis.js` | Análisis y "pistas para mejorar" |
| `js/views/*.js` | Cuentas, categorías, pagos fijos, compras, ajustes |
| `sw.js` | Funcionamiento sin internet. **Sube `CACHE = 'finanzas-vN'` cada vez que publiques cambios** |

## Cómo funciona la tarjeta de crédito

- Las compras con tarjeta se registran como **gasto** eligiendo la cuenta *Tarjeta de crédito* (aumentan la deuda).
- El pago de la tarjeta se registra como **Transferir** de *Débito* → *Tarjeta* (no cuenta como gasto otra vez).
- El inicio te dice cuánto pagar y en qué fecha para que el corte (día 18) reporte 0% de uso.

## Ideas para siguientes versiones

- **Sincronizar teléfono ↔ computadora** (por ejemplo con Supabase o Google Sheets).
- **Leer los correos del banco** con cada transacción y crear el movimiento automáticamente; tú solo confirmas la categoría.
- Metas de ahorro y fondo de emergencia.
