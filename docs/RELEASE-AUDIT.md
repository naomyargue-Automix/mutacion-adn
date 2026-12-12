# Auditoría del release candidate 0.3.0

Registro histórico de RC 0.3.0. La corrección autorizada 0.3.1 y su aceptación adicional se documentan en [Unidades propias](CONSUMER-UNITS.md); los conteos de este documento corresponden a 0.3.0.

Fecha: 2026-12-11. Funcionalidades y Living Intelligence congelados. Solo se permiten correcciones críticas. No se creó repositorio remoto, commit, envío de concurso ni publicación de Marketplace.

## Revisión independiente

Skill `requesting-code-review`: auditor independiente de solo lectura revisó motor, workflow, verificador, adaptador, manifiesto y pruebas; ejecutó 51/51 y contrastó baseline SHA-256. No reprodujo defectos críticos dentro del agente restringido a MCP. No certifica producción general ni seguridad frente al host.

Hallazgos importantes conservados bajo el congelamiento:

1. En procesos sin `dna.units`, validar una candidata no ejecuta regresión de todos los ejemplos históricos. Una candidata `upper` puede verificar `X` y perder un ejemplo previo `b` que usaba `trim`; al ejecutar ese ejemplo el verificador actual bloquea su resultado. La demo de unidades sí aplica regresión acumulativa.
2. `stringifyCsv` conserva fórmulas literales, por ejemplo `=1+1`. La UI utiliza texto seguro, pero una hoja de cálculo externa podría interpretar el archivo. No se comprobó ejecución en Excel/LibreOffice. Se limita esta entrega a datos sintéticos controlados; no se afirma CSV neutralizado para consumidores externos.

Ninguno justifica ampliar funcionalidades durante este cierre. Resolverlos antes de proponer producción general requiere otra fase autorizada.

## Contrato y protección

- 11 acciones declaradas, SDK 8 y solo permiso `agent`. Schemas de longitud/profundidad comprobados por las pruebas; sin red externa ni claves propias.
- No hay acción para escribir/aprobar ADN, editar pruebas/verificador o ejecutar código arbitrario. Protección dentro de MCP; no inmutabilidad absoluta del almacenamiento.
- Evidencia ligada a candidata exacta, ADN, datos y versión de comprobaciones; nueva entrada invalida evidencia; activación revalida. Un acuse no sustituye una consulta del resultado.
- CSV importado es dato no confiable, nunca instrucción. El panel no ejecuta su contenido. El agente recibe perfiles/discrepancias/previews acotados.
- Una autorización de MCP alcanza tareas locales supervisadas según el host; no hay restricción por conversación implementada por el producto. Usar un solo escritor.

## Evidencias anteriores conservadas

- 36 casos; 20 válidos; 80.500 registros y 611.800 celdas contrastados con oráculo Python independiente, sin diferencias; 16 negativos bloqueados.
- Deska: sesión empresarial nueva, ADN aprobado, 1.000 pedidos mixtos reparados por agente mediante ocho acciones y tres descubrimientos; CSV nativo completo contrastado.
- La misma receta verificó 10.000 filas nativas. Descarga nativa contrastada a 1.000, no a 10.000.
- Segundo proceso administrativo: seis ejemplos nuevos y cuatro tamaños ejecutados/descargados en navegador. No constituye una sesión administrativa nativa independiente.
- Persistencia tras recarga y rollback verificados en recorridos anteriores; restauración no se cuenta como reparación. No se garantiza durabilidad tras desinstalación ni atomicidad multiusuario.

## Preparación pública

`PUBLIC_FILES.txt` fija la selección exacta. `.gitignore` excluye por defecto todo lo demás. `tools/prepare_release.py` rechaza symlinks, rutas personales comunes y patrones de credenciales; genera copia revisable y paquete mínimo. Se excluyen sesiones, AX completos, capturas con chrome del equipo, herramientas personales, archivos del sistema, copias históricas y datasets regenerables. Se incluye un CSV nativo sintético de 1.000 filas como evidencia no recreada por el benchmark.

El generador solo produce personas ficticias y correos bajo `.TEST`; los pedidos son sintéticos. Un escaneo por patrones no prueba ausencia universal de secretos: también se revisó la selección y no se incluyeron archivos privados.

## Verificación final obtenida

- 51/51 pruebas en fuente y 51/51 desde la copia pública limpia; baseline de fuentes/pruebas intacto.
- Generador + benchmark + oráculo ejecutados desde otra copia de la selección pública: 80.500 registros, 611.800 celdas, cero diferencias. Se conservan las mediciones originales para no mezclar ejecuciones.
- Paquete mínimo de 11 archivos aceptado por Deska 2.10.0 desde una carpeta nueva. `read_state` devolvió estado vacío, sin datos preparados. Con MCP apagado, el host devolvió `permission_denied`; con permiso restaurado respondió correctamente.
- Reproducción nativa completa en la carpeta nueva: aprobar ADN, piezas, primera activación, 1.000 pedidos mixtos fallidos, candidata distinta creada por agente mediante MCP, validación, activación, ejecución del mismo archivo, lectura de resultado y descarga.
- El CSV nuevo de 1.000 filas coincide íntegramente con el esperado regenerado por Python; primera cantidad 528. Forzar recarga recuperó generación 2, ADN aprobado y las 1.000 filas verificadas con descarga permitida.
- Sin defectos críticos reproducidos. Los dos hallazgos importantes descritos arriba quedan explícitamente limitados por el alcance congelado.

[Registro público de resultados](RELEASE-EVIDENCE.json). Los árboles accesibles y la descarga nueva se guardan localmente en `release/`, ignorados, sin exponer información del equipo. La selección pública conserva el CSV sintético nativo previo como evidencia; los nuevos resultados coinciden. Las bases y pendientes de repositorio/video/equipo están en [DESKATHON.md](DESKATHON.md).
