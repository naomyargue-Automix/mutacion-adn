# Publicación preparada — 0.3.1

Candidata definitiva aprobada. Estos comandos se entregan para ejecución humana posterior; no se han creado commits ni publicado repositorios. Requieren Git y un repositorio vacío llamado `mutacion-adn`, creado por su propietario en GitHub. Sustituye TU_USUARIO por su usuario u organización real. No publiques la carpeta de desarrollo completa.

Desde la raíz local de MUTACIÓN:

```sh
python3 tools/prepare_release.py
cd release/rc-0.3.1/repository
git init -b main
git add --pathspec-from-file=PUBLIC_FILES.txt
git diff --cached --stat
git status --short
```

Revisa que solo estén los 63 archivos seleccionados. Esta carpeta incluye documentación, pruebas y evidencia sintética resumida; excluye los CSV originales de aceptación, trazas, capturas del host y respaldos. El paquete instalable tiene únicamente 11 archivos; el respaldo RC 0.3.0 permanece en la copia local original, fuera de esta selección.

Después de revisar, con la identidad Git ya configurada:

```sh
git commit -m "Release MUTACIÓN 0.3.1 delivery candidate"
git remote add origin https://github.com/TU_USUARIO/mutacion-adn.git
git push -u origin main
git tag v0.3.1
git push origin v0.3.1
```

No uses force-push. Si origin ya existe o el repositorio remoto contiene trabajo, detente y revisa el destino; estos comandos suponen una copia seleccionada nueva y remoto vacío. La visibilidad pública se configura al crear el repositorio en GitHub; los comandos Git no la cambian. Publicar en GitHub no instala ni publica el panel en Marketplace ni envía la participación al concurso.

## Comprobación de instalación del cierre

`python3 tools/prepare_release.py` reproduce el paquete en `release/rc-0.3.1/community-panel` y registra hashes en `release-manifest.json`. En Deska 2.10.0: Marketplace → Tus paneles → Crear panel → Cargar una carpeta; selecciona community-panel y autoriza su permiso agent/MCP. La carga local no requiere servidor ni despliegue. Ver [instrucciones personales](CONSUMER-UNITS.md).

El cierre compara los 11 archivos instalables con las fuentes del recorrido nativo ya verificado. No se reinstaló ni repitió la aceptación o la suite durante el congelamiento. Se conserva la evidencia previa de 58/58 pruebas, Teach configurable, reparación real por MCP, descarga y persistencia, y contraste independiente de 29.000 celdas. Las mediciones empresariales de 0.3.0 se conservan identificadas como históricas.

## Paquete definitivo

ZIP local: `release/rc-0.3.1/mutacion-adn-0.3.1.zip`. Contiene exclusivamente los 11 archivos de runtime en la raíz, con panel.json accesible al extraer. Sin carpetas __MACOSX, .DS_Store ni atributos extendidos. Extrae en una carpeta nueva y cárgala en Deska según la guía personal. El ZIP no incorpora los 63 archivos de desarrollo del repositorio. Los hashes y el resultado de la única ejecución de pruebas desde la copia pública se registran fuera del repositorio, en la misma carpeta de release.

Licencia: no existe un archivo de licencia ni una concesión explícita en la selección aprobada. Se conserva exactamente la selección de 63 archivos; no se inventa una licencia ni se amplían permisos legales. Debe decidirla el titular antes de presentar el repositorio como software con licencia abierta.
