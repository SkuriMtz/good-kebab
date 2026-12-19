#!/usr/bin/env bash
# Prepara el sitio SOLO EN TU COPIA para capturar el video «cine». No subas estos cambios.
#   bash preparar-demo.sh        → abre /pruebalo (con VER_PRUEBALO=1) y agrega «Clientes» con un taller de ejemplo
#   bash preparar-demo.sh quitar → deja todo como estaba
set -euo pipefail
R="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$R"
if [ "${1:-}" = "quitar" ]; then
  git checkout -- src/middleware.ts src/components/panel/PanelDemo.tsx src/lib/demo-dashboard.ts src/components/panel/oficina-demo.ts src/lib/hecho.ts src/components/panel/negocio/demo.ts
  rm -f src/components/panel/fichas-video.ts
  echo "Listo: el sitio quedó como estaba."; exit 0
fi
cp scripts/video/cine/fichas-video.ts src/components/panel/fichas-video.ts
# 1) /pruebalo abierta solo con VER_PRUEBALO=1
sed -i 's|  if (pathname === "/pruebalo" \|\| pathname.startsWith("/pruebalo/")) {|  if (process.env.VER_PRUEBALO !== "1" \&\& (pathname === "/pruebalo" \|\| pathname.startsWith("/pruebalo/"))) {|' src/middleware.ts
# 2) la vista Clientes en la demo
F=src/components/panel/PanelDemo.tsx
sed -i 's|const VISTAS = \["agentes",|const VISTAS = ["clientes", "agentes",|' $F
sed -i 's|^import { Hecho } from "./Hecho";|import { Hecho } from "./Hecho";\nimport { ClientesVista } from "./Clientes";\nimport { FICHAS_VIDEO } from "./fichas-video";|' $F
sed -i 's|  } else if (valida === "correo") {|  } else if (valida === "clientes") {\n    contenido = <ClientesVista clientes={FICHAS_VIDEO} hoy="2026-12-18" />;\n  } else if (valida === "correo") {|' $F
sed -i 's|          citas: "/pruebalo?vista=citas",|          citas: "/pruebalo?vista=citas",\n          clientes: "/pruebalo?vista=clientes",|' $F
# 3) el plan del día con «Aprobar el plan» (como en el panel de verdad) y pasos de un taller
sed -i 's|        alPedirCambios={(item) => marcar(item.id, "cambios")}|        alPedirCambios={(item) => marcar(item.id, "cambios")}\n        alCambiarPlan={async () => null}\n        alAprobarPlan={async () => null}|' $F
O=src/components/panel/oficina-demo.ts
sed -i 's|      nombre: "Plan del día",|      nombre: "Plan del día",\n      tabla: "trabajos",|' $O
sed -i 's|Aprueba los 2 mensajes de confirmación de mañana para que Aura los mande temprano.|Busco los precios de afinación de 3 talleres de la zona.|' $O
sed -i 's|Revisa los borradores de Altair: la factura de Limpieza Brillo vence el 20.|Los pongo en una hoja de Google Sheets, junto a los tuyos.|' $O
sed -i 's|Sube tu lista de precios: hoy 3 personas preguntaron precios por WhatsApp.|Te dejo lista la promoción de diciembre para tus clientes frecuentes; sale cuando me des el OK.|' $O
sed -i 's|{ titulo: "Para que tu equipo trabaje mejor", texto: "Te dejo|{ titulo: "Al final", texto: "Te dejo|' $O
# 4) en Hecho, lo que salió del plan con «Ver en Google Sheets»
python3 - <<'PY'
import re
p = "src/lib/hecho.ts"
s = open(p).read()
nuevo = '{ id: "e1", en: hace(4), agente: "iris", titulo: "Precios de afinación de 3 talleres de la zona", detalle: "Tabla lista junto a tus precios: estás $150 abajo del promedio.", apps: ["google_sheets"], externo: { href: "https://docs.google.com/spreadsheets/", app: "google_sheets" } },'
s = re.sub(r'\{ id: "e1",[^\n]*', nuevo, s, count=1)
open(p, "w").write(s)
PY
# 5) el perfil de Tu negocio con los precios del taller (el mismo de la plática de WhatsApp)
python3 - <<'PY'
p = "src/components/panel/negocio/demo.ts"
s = open(p).read()
s = s.replace('a_que_se_dedica: "Estudio Luna atiende con cita en Guadalajara. Lo que más nos piden: sesiones de una hora, de seguimiento, asesorías y revisiones."',
              'a_que_se_dedica: "Taller Ruiz: mecánica general con cita en Guadalajara. Lo que más nos piden: afinaciones, frenos, cambio de aceite y revisar testigos del tablero."')
s = s.replace('servicios_y_precios: "Sesión de 1 hora: $650\\nSesión de seguimiento (30 min): $400\\nAsesoría (45 min): $500\\nRevisión (20 min): $250"',
              'servicios_y_precios: "Revisión del tablero: $450\\nCambio de aceite: $850\\nFrenos (por eje): $1,200\\nAfinación mayor: $1,850"')
open(p, "w").write(s)
PY
# 6) el nombre del negocio, si se pide (NEGOCIO_VIDEO="Taller Ruiz")
if [ -n "${NEGOCIO_VIDEO:-}" ]; then sed -i "s|  nombre: \"Estudio Luna\",|  nombre: \"${NEGOCIO_VIDEO}\",|" src/lib/demo-dashboard.ts; fi
grep -c "VER_PRUEBALO" src/middleware.ts; grep -c "FICHAS_VIDEO" $F
echo "Listo. Ahora: VER_PRUEBALO=1 npx next dev -p 3123"
