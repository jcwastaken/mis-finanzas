# Conectar las alertas de BAC con Mis Finanzas

Este script vive **dentro de tu cuenta de Google**. Lee los correos de alerta de BAC (**solo lectura**: no puede enviar, borrar ni cambiar correos), saca el monto, el comercio, la tarjeta y la fecha, y los guarda en una hoja de Google en tu Drive.
La app los consulta con una clave secreta y te los muestra en **Por confirmar**.

Toma unos 10 minutos y se hace una sola vez. Mejor hacerlo **en la computadora**.

## 1. Crear el proyecto

1. Entra a **<https://script.google.com>** con la cuenta de Gmail donde te llegan las alertas de BAC.
2. Toca **Nuevo proyecto**. Arriba a la izquierda cámbiale el nombre a `Mis Finanzas BAC`.

## 2. Pegar el código

1. En el menú de la izquierda toca el engrane **⚙️ Configuración del proyecto** y activa
   **"Mostrar el archivo de manifiesto «appsscript.json» en el editor"**.
2. Vuelve al editor (ícono **< >**). Ahora verás dos archivos:
   - Abre **`appsscript.json`**, borra todo y pega el contenido de [`appsscript.json`](appsscript.json) (en GitHub usa el botón *Copy raw file*).
   - Abre **`Código.gs`**, borra todo y pega el contenido de [`Code.gs`](Code.gs).
3. Guarda con **Ctrl + S**.

## 3. Ejecutar la configuración

1. Arriba, en la lista de funciones, elige **`configurar`** y toca **▶ Ejecutar**.
2. Google pedirá permisos:
   - **Revisar permisos** → elige tu cuenta.
   - Saldrá *"Google no ha verificado esta app"*. Es normal: la app eres tú mismo. Toca **Configuración avanzada → Ir a Mis Finanzas BAC (no seguro)**.
   - Verás que pide **ver tus correos** (solo leer), **hojas de cálculo** y **ejecutarse en segundo plano**. Toca **Permitir**.
3. Abajo, en el **Registro de ejecución**, aparecerá:
   `🔑 Tu CLAVE secreta …: xxxxxxxx` → **cópiala**.

## 4. Publicarlo como aplicación web

1. Arriba a la derecha: **Implementar → Nueva implementación**.
2. En el engrane de "Seleccionar tipo" elige **Aplicación web**.
3. Configura:
   - **Ejecutar como:** Yo
   - **Quién tiene acceso:** Cualquier persona
4. **Implementar** y copia la **URL de la aplicación web**. Debe verse así: `https://script.google.com/macros/s/AKfy…/exec`.

> ⚠️ **No** es la dirección que ves arriba en el navegador mientras editas (`…/home/projects/…/edit`): esa es la del editor.
> Si la perdiste: **Implementar → Gestionar implementaciones** y cópiala de ahí.

> "Cualquier persona" es necesario para que la app del iPhone pueda consultarlo sin pedirte iniciar sesión.
> Aun así, sin tu **clave secreta** el script no entrega ningún dato.

## 5. Conectar la app

En la app: **Más → Ajustes → Conexión con BAC** → pega la **URL** y la **clave** → **Guardar y probar**.

Listo. Desde ese momento, cada alerta nueva de BAC aparecerá en el inicio como *"📬 movimientos por confirmar"*.

- Solo se leen las alertas que lleguen **después** de instalar, para no duplicar lo que ya está en tus saldos.
- La primera vez que aparezca cada tarjeta, la app te pregunta de qué cuenta es; luego lo recuerda.
- Cuando eliges la categoría de un comercio, la próxima vez ya viene sugerida y puedes confirmar de un toque.

## Opcional: traer las alertas desde el 1 de diciembre

1. Pega en el editor la versión más reciente de [`Code.gs`](Code.gs) y guarda (**Ctrl + S**). No hace falta volver a implementar.
2. Elige la función **`importarDesdeDiciembre`** → **▶ Ejecutar**. El registro dirá cuántos movimientos importó.
3. En la app, toca **↻ Revisar** en *Por confirmar* y confírmalos o descártalos.
4. Importante: al final ve a **Más → Cuentas** y vuelve a escribir el **saldo real** de tu débito y la **deuda real** de la tarjeta (los que ves en la app de BAC). La app recalcula todo para que cuadre.

## Opcional: sincronizar teléfono y computadora

El mismo script guarda una copia de tus datos en la hoja (pestaña **Datos**) y la comparte entre tus dispositivos.

1. **Actualiza el script:** pega la versión más reciente de [`Code.gs`](Code.gs), guarda (**Ctrl + S**) y ve a
   **Implementar → Gestionar implementaciones → ✏️ Editar → Versión: Nueva versión → Implementar**.
   (Este paso sí hace falta: la sincronización usa una parte nueva de la aplicación web. La URL no cambia.)
2. **En el iPhone primero** (el que tiene tus datos): **Más → Ajustes → Sincronizar este dispositivo**. Sube todo a la nube.
3. **En la computadora:** en **Ajustes → Conexión con BAC** pega la **misma URL y clave**, y activa **Sincronizar este dispositivo**.
   Descarga los datos del iPhone (si la computadora ya tenía movimientos, te pregunta antes de reemplazarlos).

Desde ahí, cada cambio se envía solo a los pocos segundos, y cada dispositivo recibe lo nuevo al abrir la app.
Si editas lo mismo en los dos, gana el cambio más reciente.

## Opcional: comprobar que lee bien tus correos

En el editor elige la función **`probarLectura`** → **▶ Ejecutar**. En el registro verás cómo se interpretan tus últimas alertas (no guarda nada).

## Si actualizas el código más adelante

Pega el código nuevo, guarda, y ve a **Implementar → Gestionar implementaciones → ✏️ Editar → Versión: Nueva versión → Implementar**.
La URL sigue siendo la misma.

## Qué alertas entiende

| Correo de BAC | En la app |
|---|---|
| *BAC Credomatic Informa* (compra con tarjeta, en L o USD) | Gasto en la cuenta de esa tarjeta |
| *Notificación Movimiento Monetario* (transferencia desde tu cuenta) | Gasto o pago de tarjeta (BAC no dice a quién fue; tú eliges) |
| *Retiro sin tarjeta retirado* | Transferencia de Débito → Efectivo |
| Compras **rechazadas** | Se ignoran |
