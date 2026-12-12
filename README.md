# MUTACIÓN + ADN

**Living Intelligence para procesos de archivos que cambian sin avisar.**

MUTACIÓN es un Community Panel de Deska que aprende transformaciones CSV a partir de ejemplos, conserva reglas de negocio aprobadas y bloquea resultados que no puede verificar. Si un proveedor cambia piezas por cajas, la ejecución puede terminar sin error técnico y aun así estar equivocada. MUTACIÓN detecta esa diferencia, permite que un agente investigue mediante MCP y activa una receta nueva solamente tras validación determinista.

Estado: **0.3.1 aprobada como candidata definitiva de entrega**. Funcionalidades y Living Intelligence congelados; RC 0.3.0 conservada como respaldo local. Living Intelligence y el escenario anterior conservados. Sin backend, claves API propias ni dependencias de producción. Esta copia todavía no está publicada en Marketplace ni constituye una entrega al concurso.

Evidencia de cierre: [58 pruebas](artifacts/business-validation/tests-0.3.1.log), [aceptación de 1.000 registros / 29.000 celdas](artifacts/business-validation/consumer-acceptance-0.3.1.json) y [registro de entrega](docs/RELEASE-EVIDENCE.json). [Comandos para publicar en GitHub](docs/PUBLICATION.md), preparados y no ejecutados.

## Instalación local reproducible

Requisitos: Deska Desktop **2.10.0** (instalación objetivo comprobada), Python 3.10+ para preparar archivos y Node.js 22+ para pruebas. El panel usa SDK 8; no se verificaron versiones anteriores. Se requiere una tarea de agente operativa en Deska para la reparación MCP.

Desde la raíz de esta copia:

```sh
python3 tools/prepare_release.py
```

Se crean dos carpetas locales ignoradas por Git:

- `release/rc-0.3.1/repository`: selección exacta para un futuro repositorio público.
- `release/rc-0.3.1/community-panel`: paquete mínimo, sin tests, datasets, documentación privada ni registros de sesiones.

En Deska abre **Marketplace → Yours / Tus paneles → My panels → Create a panel / Crear panel → Load a folder / Cargar una carpeta**. Selecciona `release/rc-0.3.1/community-panel`, que contiene `panel.json`. Confirma el permiso para que los agentes utilicen su MCP; abre MUTACIÓN en el lienzo. No pulses Submit ni publiques durante estas pruebas. Las etiquetas pueden aparecer traducidas.

Este procedimiento corresponde a la [carga oficial de carpetas](https://www.deska.dev/docs/build-panels). La instalación pública desde Marketplace requiere revisión de Deska y está pendiente. La carga local y su permiso no equivalen a publicación. En un navegador corriente el panel ofrece una sesión temporal, sin agente ni persistencia SDK; el recurso `/__deska/sdk.js` solo existe dentro de Deska.

## Tres momentos del proceso

- **Teach:** compara ejemplos o permite **Configurar unidades propias** desde un lote inicial en la unidad de destino. Se eligen columnas, destino y equivalencias; se revisan reglas y se exige aprobación humana. El escenario empresarial anterior conserva sus equivalencias preconfiguradas. [Guía personal desde cero](docs/CONSUMER-UNITS.md).
- **Run:** carga un archivo nuevo, ejecuta la receta y verifica el resultado por registro. Solo permite descargar CSV con estado `VERIFIED`.
- **Evolution:** muestra el incidente, propuesta, generaciones, ADN conservado y comparación antes/después. La recomposición local desde ejemplos se identifica como determinista; no se presenta como intervención de IA.

Las animaciones del agente responden a eventos MCP reales y respetan movimiento reducido. No hay pensamiento simulado ni resultados de muestra presentados como ejecuciones.

## Demostración reproducible: 1.000 pedidos mixtos

Genera datos sintéticos (sin información empresarial privada):

```sh
python3 artifacts/business-validation/generate.py
```

1. En Teach pulsa **Iniciar nuevo escenario empresarial**. Revisa las equivalencias propuestas y aprueba ADN. Se conserva la sesión anterior.
2. En Run carga `artifacts/business-validation/data/orders-1000-pieces.csv` y ejecuta. En Evolution activa la primera propuesta verificada.
3. Carga `orders-1000-mixed.csv` desde el mismo directorio y ejecuta. La receta anterior procesa técnicamente las filas, pero deja cantidades en cajas: la primera fila produce 44 en vez de 528 piezas. La descarga se bloquea.
4. Solicita intervención en Evolution y confirma el envío a una tarea de Deska. Si Deska pide autorización directa en el chat, otórgala allí. El contenido ofrecido por el panel es contexto no confiable, nunca autorización por sí mismo.
5. Pide al agente investigar el incidente actual mediante MCP, conservar piezas y cajas autorizadas, construir una candidata diferente y validar/activar/ejecutar el **mismo archivo**, sin editar fuentes, ADN o pruebas ni importar datos sustitutos. No es necesario enviar las 1.000 filas al modelo.
6. Comprueba generación nueva, estado `VERIFIED`, primera cantidad 528 y descarga. Contrasta todo el CSV con `orders-1000-mixed.expected.csv`, no solo la vista previa.
7. Prueba `orders-1000-unknown-unit.csv` o `orders-1000-invalid.csv`: deben bloquearse. Cargar después un archivo válido no resuelve esos incidentes.

En el recorrido observado el agente construyó `cast(qty,integer)` + `convert_unit`; ocho acciones MCP y tres descubrimientos. Una receta idéntica, rollback o cambio a datos válidos no cuentan como reparación nueva. Para un video de dos minutos, utiliza este caso y señala cualquier corte de la espera real del agente. [Guía y auditoría](docs/RELEASE-AUDIT.md).

## MCP y permisos

El manifiesto declara únicamente `agent`, sin hosts de red externos. Según el [contrato de Deska](https://www.deska.dev/docs/panel-mcp), autorizar el MCP lo hace accesible a tareas locales supervisadas del equipo, no únicamente a una conversación. Puede revocarse en la configuración de Panel MCPs. El paquete no implementa permisos propios por tarea.

| Acción | Tipo | Función |
|---|---|---|
| `read_state` | Lectura | Versiones y resúmenes acotados de reglas, receta y diagnóstico |
| `diagnose` | Lectura | Perfil actual, cinco discrepancias como máximo y equivalencias protegidas |
| `get_results` | Lectura | Veredicto, permiso de descarga, hasta cinco filas de preview y generaciones recientes |
| `teach_examples` | Escritura | Compara ejemplos pequeños; deja aprobación humana pendiente |
| `learn_candidate` | Escritura | Propone desde ejemplos aprobados |
| `import_csv` | Escritura | Importa CSV pequeño e invalida evidencia anterior |
| `save_candidate` | Escritura | Recibe una receta declarativa permitida |
| `run_current` | Escritura | Ejecuta y verifica datos actuales |
| `validate_candidate` | Escritura | Verifica candidata; añade regresiones de ejemplos en el flujo de unidades |
| `activate_candidate` | Escritura | Activa solo con evidencia vigente y verificación final |
| `rollback_version` | Escritura | Restaura una versión anterior si verifica el archivo actual |

No existe una acción para editar/aprobar ADN, cambiar verificadores, ejecutar código arbitrario ni escribir archivos genéricos. Las escrituras responden con acuse; un `ok:true` no sustituye el veredicto de una lectura posterior. Los schemas limitan tamaños y profundidad. `import_csv` admite 4.000 caracteres: los archivos completos se cargan por selector. Las vistas previas y el contexto de diagnóstico se acortan con indicadores explícitos para respetar el transporte de 4.000 caracteres. Las equivalencias configurables se limitan antes de aprobar para que el agente pueda consultarlas completas.

## Arquitectura y seguridad

```text
Teach / Run / Evolution — app.js, index.html, style.css
                  │
          workflow.mjs ← mcp.mjs / acciones SDK
                  │
   core.mjs: CSV + recetas declarativas + evidencia
   units.mjs: verificador de unidades independiente
                  │
      deska.storage / deska.files.save
```

La ejecución permite operaciones tipadas de selección, renombre, orden, normalización, sustitución literal, conversión, catálogo y cálculo. `convert_unit` obtiene factores del ADN aprobado y rechaza overrides. El verificador deriva expectativas desde entrada y reglas; no confía en la receta candidata. La evidencia vincula candidata, ADN, datos y versión de comprobaciones. Datos nuevos invalidan resultados anteriores. La activación vuelve a verificar.

La protección se aplica frente al agente limitado a estas acciones; no es aislamiento criptográfico frente a un usuario o agente con acceso al host, código o almacenamiento. Archivos y texto importado se tratan como datos y se muestran con `textContent`. El permiso MCP puede revelar perfiles, valores de discrepancias y previews: usa únicamente datos sintéticos en la demo. La descarga nativa requiere diálogo y gesto de la persona; no escribe un destino arbitrario.

El estado usa almacenamiento local de Deska compartido por copias del paquete. Se verificó recuperación tras recarga; no se garantiza concurrencia atómica, sincronización entre equipos ni supervivencia a desinstalar. Utiliza una sola copia para escrituras durante la demo. Una carpeta de instalación distinta crea una sesión de paquete distinta; no migra automáticamente sesiones anteriores.

## Evidencias y benchmarks

Aceptación adicional 0.3.1: originales FERMAN de 1.000 filas y 29 columnas cargados desde la interfaz nativa. Configuración/aprobación humana → fallo silencioso → reparación distinta por agente MCP (ocho acciones y un descubrimiento) → activación → descarga nativa → contraste Python independiente de **29.000 celdas, cero discrepancias**. Se convirtieron 334 filas de cajas y se conservaron 666 de piezas y las otras 27 columnas. ADN y generación 2 recuperados tras recarga. El factor caja=12 fue una decisión explícita de la prueba; no se dedujo de los archivos. No se calcularon importes monetarios. CSV, capturas y trazas locales excluidos del paquete y de la selección pública.

[Mediciones originales](artifacts/business-validation/benchmark.json) · [Resumen y límites](artifacts/business-validation/summary.json) · [Contraste independiente](artifacts/business-validation/independent-check.json) · [CSV nativo de 1.000 pedidos](artifacts/business-validation/results/orders-1000-mixed.deska.csv).

| Nivel medido | Evidencia | Resultado observado |
|---|---|---|
| Motor determinista | Cinco repeticiones por caso, reloj monotónico | Mixto 10.000: mediana 3,177 ms ejecución + 2,217 ms verificación |
| Flujo completo de funciones | Validación/activación/exportación en `benchmark.json` | Se registra por separado; sin SDK ni renderizado |
| Interfaz nativa integral | Clic hasta observación accesible; una muestra | 10.000 filas: 521 ms, incluye SDK/almacenamiento/render y observación |
| Agente + transporte | Envío hasta primera observación final | Intervalo máximo observado 89,4 s; incluye demora de observación, no tiempo puro del modelo |

Estas mediciones no son un SLA y no son comparables entre sí. Hay 36 casos evaluados en tamaños 100/1.000/5.000/10.000: **20 válidos, 80.500 registros y 611.800 celdas exactos** contra un oráculo Python independiente; **16 negativos bloqueados**. El generador produjo 38 datasets (60 CSV contando esperados), reproducibles por semilla 20261211. Los archivos regenerables se excluyen de Git.

Se comprobó ejecución nativa de 10.000 pedidos y descarga nativa completa a 1.000; no se afirma descarga nativa contrastada de 10.000. El segundo procedimiento administra solicitudes: seis ejemplos nuevos enseñan limpieza de identificadores, nombres, correo, departamentos y adjuntos enteros. Se ejecutó y descargó en navegador en los cuatro tamaños, con contraste exacto. No se probó como sesión nativa administrativa separada.

## Pruebas y reproducción sin dependencias añadidas

```sh
node --test spike/panel/core.test.mjs spike/tests/*.test.mjs
python3 artifacts/business-validation/generate.py
node artifacts/business-validation/benchmark.mjs
python3 artifacts/business-validation/check-results.py
python3 tools/prepare_release.py
```

Pasan **58 pruebas: las 51 originales conservadas y siete regresiones** sobre configuración, aprobación, unidades arbitrarias, preservación y límites MCP. Las pruebas del adaptador usan un doble SDK/DOM: no demuestran permisos, renderizado ni MCP reales. El benchmark declara una candidata local y no simula un agente. El recorrido MCP observado se documenta aparte. Al regenerar benchmarks cambiarán tiempos e identificadores, no los CSV sintéticos esperados.

## Límites reales del candidato

- CSV con iguales columnas y filas alineadas para enseñar; operaciones soportadas y ejemplos inequívocos. No XLSX, OCR, inferencia universal ni cálculos monetarios/redondeo certificados.
- Interfaz limitada a 10.000 filas y 4 MiB. Negativos pueden detenerse en la primera fila inválida: no se promete diagnóstico exhaustivo de todas las filas malas.
- El escenario empresarial anterior protege `sku`, `qty` y `unit`. En el nuevo flujo configurable, todas las columnas originales se incorporan al ADN; las distintas de cantidad/unidad deben conservarse literalmente.
- La regresión de ejemplos al validar se exige para unidades; los demás procesos se verifican contra reglas y datos actuales, sin garantía de regresión completa de ejemplos históricos.
- CSV conserva texto literal, incluidas fórmulas. No está neutralizado para abrir entradas no confiables en una hoja de cálculo que ejecute fórmulas. No abrir esos archivos con ejecución de fórmulas habilitada.
- La tabla de ocho columnas puede partir texto excesivamente; se conserva el diseño congelado. No es una pérdida de datos.
- La autonomía observada corresponde a un encargo autorizado y supervisado en Deska, no a vigilancia automática permanente.

## Entrega al Deskathon

La descripción del problema, uso y agente está en este README. [Revisión de bases oficiales y pendientes](docs/DESKATHON.md). El repositorio público, video accesible sin cuenta y envío desde Mi equipo **todavía no se han publicado ni realizado**. El candidato local es revisable sin atribuirse aprobación del jurado o de Marketplace.
