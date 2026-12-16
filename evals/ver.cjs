// Junta en un solo texto, por situación, lo que hizo cada variante (herramientas y respuesta) y sus
// criterios, para calificar a mano. Uso: node evals/ver.cjs <carpeta-de-trazas> [id ...]
const path = require("node:path");
const fs = require("node:fs");
const raiz = path.resolve(__dirname, "..");
const cargar = require("jiti")(__filename, {
  alias: { "server-only": path.join(raiz, "tests/vacio.ts"), "@/": path.join(raiz, "src") + "/" },
});
const { ESCENARIOS } = cargar("./escenarios.ts");
const [carpeta, ...ids] = process.argv.slice(2);
const variantes = fs.readdirSync(carpeta).filter((v) => fs.statSync(path.join(carpeta, v)).isDirectory());
const leer = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "");
for (const e of ESCENARIOS.filter((x) => !ids.length || ids.includes(x.id))) {
  console.log(`\n######## ${e.id} — ${e.situacion}\nDueño: «${e.mensaje}»\nCriterios:\n${e.criterios.map((c, i) => `  ${i + 1}. ${c}`).join("\n")}`);
  for (const v of variantes) {
    const llamadas = leer(path.join(carpeta, v, `${e.id}.jsonl`))
      .split("\n")
      .filter(Boolean)
      .map((l) => {
        const x = JSON.parse(l);
        return `${x.herramienta}(${JSON.stringify(x.args).slice(0, 220)})`;
      });
    console.log(`\n--- ${v} · herramientas: ${llamadas.length ? "\n    " + llamadas.join("\n    ") : "(ninguna)"}\n--- ${v} · respuesta:\n${leer(path.join(carpeta, v, `${e.id}.respuesta.txt`)).trim() || "(sin respuesta)"}`);
  }
}
