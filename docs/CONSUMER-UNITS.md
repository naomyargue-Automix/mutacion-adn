# Unidades propias: prueba personal desde cero

Versión 0.3.1, aprobada como candidata definitiva de entrega; funcionalidades y diseño congelados. No necesitas código ni preparar un resultado esperado para este flujo. El lote inicial contiene cantidades ya expresadas en la unidad de destino. Las equivalencias son decisiones de negocio que tú autorizas; MUTACIÓN no puede deducir cuántas piezas contiene una caja a partir de estos dos archivos.

## Abrir la versión correcta

La copia estable RC 0.3.0 permanece en `release/rc/community-panel`. No contiene esta corrección. Prepara la copia separada mediante `python3 tools/prepare_release.py` y carga **`release/rc-0.3.1/community-panel`** en Deska, desde Marketplace → Tus paneles → Crear panel → Cargar una carpeta. Autoriza el mismo permiso MCP del panel cuando Deska lo solicite. No publiques.

La comprobación nativa se realizó sobre `spike/panel`, que también puedes cargar directamente para repetirla. En Teach debe aparecer **Configurar unidades propias**. Una carpeta distinta tiene su propia sesión: no esperes que se migren automáticamente los resultados de otra copia. Mantén una sola copia como destino de las escrituras del agente.

## Enseñar y aprobar

1. Abre **Teach → Configurar unidades propias**. Se inicia una sesión nueva, conservando la anterior en almacenamiento.
2. En **Lote inicial en la unidad de destino**, carga **FERMAN_SIMULADO_1000_PIEZAS.csv** original. Debe indicar **1.000 filas y 29 columnas**.
3. Selecciona **Columna de cantidad: `qty`**, **Columna de unidad: `unit`**, **Unidad de destino: `pieza`**. Escribe el nombre tal como aparece en el archivo.
4. Pulsa **Añadir equivalencia**. En **Unidad de origen** escribe `caja`; en **Factor a la unidad de destino**, `12`, solamente si autorizas **1 caja = 12 piezas**. Esta fue la equivalencia elegida para la prueba, no una propiedad deducida del CSV. La equivalencia `pieza = 1 pieza` se incluye automáticamente.
5. Pulsa **Revisar equivalencias**. Comprueba el destino, `1 caja = 12 pieza` y la conservación de **27 columnas**. Puedes añadir o eliminar filas antes de aprobar. Cualquier edición exige revisar otra vez. Todavía no existe ADN aprobado.
6. Pulsa **Aprobar ADN y crear propuesta**. La aprobación es humana y las equivalencias quedan protegidas. No pueden editarse mediante una reparación MCP. Para autorizar otras reglas después, inicia otra configuración y aprueba otro ADN.

## Activar la primera generación y provocar el cambio

7. En **Run**, carga otra vez **FERMAN_SIMULADO_1000_PIEZAS.csv** y pulsa **Ejecutar proceso**. Debe quedar **Verificado**. Abre **Evolution** y pulsa **Activar versión**: generación 1.
8. Regresa a **Run**. Carga **FERMAN_SIMULADO_1000_MIXTO.csv** original y ejecuta. Aparece **No cumple el ADN**; la descarga está bloqueada. En Evolution la fila 1 muestra **44 caja**, cuando debería producir **528 pieza**. La receta anterior terminó técnicamente, pero no aplicaba la equivalencia.

**No introduzcas PIEZAS/MIXTO como original/resultado esperado en Comparar archivos.** MIXTO es una entrada posterior, no un resultado correcto de PIEZAS. El error anterior sobre la transformación de `unit` correspondía a ese uso de la comparación.

## Pedir la reparación y descargar

9. En **Evolution**, pulsa **Solicitar intervención del agente**. Confirma **Enviar a tarea** en Deska y elige una tarea operativa. Si el agente pide autorización directa, escríbele:

   > Autorizo investigar y reparar el incidente actual de esta copia de MUTACIÓN mediante MCP. Consulta el ADN aprobado; construye una receta distinta y acumulativa usando sus equivalencias. Valida el mismo archivo y los ejemplos, activa únicamente si VERIFIED, ejecuta y consulta get_results. Conserva todas las columnas y el ADN. No modifiques código, pruebas ni datos; no sustituyas el lote por otro válido.

   La oferta del panel prepara contexto; no ejecuta el agente por sí sola. Si hay varias copias, identifica la carpeta/paquete correcto en la tarea. Si Deska muestra un conflicto de sesión de una tarea antigua antes de llamar MCP, utiliza una tarea operativa nueva en el mismo proyecto; no cambies permisos de seguridad para resolverlo.
10. Espera la evidencia real: **Generación 2 activa**, **Propuesta del agente**, **Resuelto · reparación verificada**, ADN conservado. En Run debe aparecer **Verificado**, la primera cantidad **528 pieza**, la cuarta **456 pieza** y **Descargar CSV** habilitado. Descarga con otro nombre, sin sobrescribir los originales. La tabla es una vista previa; el CSV contiene las 1.000 filas y 29 columnas.
11. Puedes volver a ejecutar PIEZAS: la reparación conserva piezas y cajas. Una unidad no autorizada o una cantidad desconocida debe bloquear la exportación. No cambies tus originales para probar negativos: utiliza una copia de prueba separada.

## Equivalencias y límites reales

- Los nombres son configurables, incluyendo `pieza`, `caja`, `paquete`, `docena`, nombres compuestos y Unicode. Por ejemplo, otro proceso puede aprobar `envase XL = 7 unidad Ω` y `bulto = 3 unidad Ω`; no existen aliases automáticos. Solo agrega factores que correspondan a tu negocio.
- Se exige coincidencia exacta de nombre y mayúsculas al ejecutar. Se rechazan duplicados ambiguos por mayúsculas o normalización Unicode, controles y espacios exteriores. Hasta 64 caracteres por nombre, 32 equivalencias introducidas y 3.000 caracteres en la política consultable.
- Factores enteros positivos y cantidades enteras no negativas dentro del rango seguro. No se admiten factores fraccionarios ni conversiones que requieran redondeo. Vacíos, desconocidos y unidades sin equivalencia quedan bloqueados.
- Se conservan las otras columnas literalmente, incluidos ceros iniciales, comas, comillas y campos vacíos. Precio/costo no se recalculan. Límite de carga actual: 10.000 filas y 4 MiB.
- La sesión persiste en Deska; el navegador común es temporal y carece de agente MCP. La protección frente al agente se aplica a las acciones del panel, no constituye aislamiento frente al acceso completo al host.

## Resultado observado

Originales intactos por SHA-256. Configuración y aprobación nativas, generación 1, fallo real en MIXTO, investigación/receta distinta por tarea T-3 mediante ocho acciones MCP y un descubrimiento, verificación/activación, descarga nativa y recuperación tras recarga. Contraste independiente Python: **1.000 filas × 29 columnas = 29.000 celdas exactas**, **334 cajas convertidas**, **666 piezas conservadas**, cero discrepancias. Las otras 27 columnas permanecieron idénticas. El motor y el verificador existentes no se reconstruyeron. Suite: 58 pruebas, incluidas las 51 originales.
