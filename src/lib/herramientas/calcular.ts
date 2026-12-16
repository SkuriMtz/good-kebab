import type { HerramientaChat } from "./ciclo";

/*
 * CALCULADORA EXACTA (capa 2, 16 dic): para que Atendel nunca haga cuentas de cabeza cuando le
 * preguntan «¿están bien estos números?», «¿cuánto vendí?» o revisa una cotización. Sumas, restas,
 * multiplicaciones, divisiones, porcentajes, promedios, mínimo, máximo y redondeo.
 * Sin eval ni red: un lector propio de cuentas, con topes de largo y de profundidad.
 * Solo lee: no hace nada en ninguna app.
 */

const MAX_CUENTAS = 40;
const MAX_LARGO = 1000;
const MAX_PROFUNDIDAD = 40;

class ErrorCuenta extends Error {}

type Ficha = { t: "num"; v: number } | { t: "op"; v: string } | { t: "fn"; v: string };

const FUNCIONES: Record<string, (xs: number[]) => number> = {
  suma: (xs) => xs.reduce((a, b) => a + b, 0),
  promedio: (xs) => {
    if (!xs.length) throw new ErrorCuenta("promedio() necesita al menos un número");
    return xs.reduce((a, b) => a + b, 0) / xs.length;
  },
  min: (xs) => {
    if (!xs.length) throw new ErrorCuenta("min() necesita al menos un número");
    return Math.min(...xs);
  },
  max: (xs) => {
    if (!xs.length) throw new ErrorCuenta("max() necesita al menos un número");
    return Math.max(...xs);
  },
  redondear: (xs) => {
    if (xs.length < 1 || xs.length > 2) throw new ErrorCuenta("redondear(número, decimales)");
    const d = Math.max(0, Math.min(10, Math.trunc(xs[1] ?? 2)));
    const f = 10 ** d;
    return Math.round((xs[0] + Number.EPSILON * Math.sign(xs[0])) * f) / f;
  },
  abs: (xs) => {
    if (xs.length !== 1) throw new ErrorCuenta("abs() lleva un número");
    return Math.abs(xs[0]);
  },
};
const ALIAS: Record<string, string> = { sum: "suma", sumar: "suma", total: "suma", avg: "promedio", media: "promedio", round: "redondear", minimo: "min", maximo: "max" };

function fichas(texto: string): Ficha[] {
  const crudo = texto
    .replace(/×/g, "*")
    .replace(/([\d)])\s*[xX]\s*(?=[\d(])/g, "$1*")
    .replace(/÷/g, "/")
    .replace(/[\u2212\u2013]/g, "-")
    .replace(/[$\u00a0]/g, " ");
  // Comas de miles (1,200): se confunden con las comas que separan números (que llevan espacio: «1200, 850»)
  if (/\d,\d{3}(?!\d)/.test(crudo)) throw new ErrorCuenta("parece que usaste comas de miles (1,200): escribe los números sin comas (1200) y separa con «, »");
  const s = crudo.replace(/\s/g, "").toLowerCase();
  if (!s) throw new ErrorCuenta("la cuenta está vacía");
  const r: Ficha[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if ((c >= "0" && c <= "9") || c === ".") {
      let j = i;
      let puntos = 0;
      while (j < s.length && ((s[j] >= "0" && s[j] <= "9") || s[j] === ".")) {
        if (s[j] === ".") puntos++;
        j++;
      }
      const n = Number(s.slice(i, j));
      if (puntos > 1 || !Number.isFinite(n)) throw new ErrorCuenta(`no entendí el número «${s.slice(i, j).slice(0, 20)}»`);
      r.push({ t: "num", v: n });
      i = j;
    } else if (c >= "a" && c <= "z") {
      let j = i;
      while (j < s.length && s[j] >= "a" && s[j] <= "z") j++;
      const nombre = s.slice(i, j);
      const fn = ALIAS[nombre] ?? nombre;
      if (!FUNCIONES[fn]) throw new ErrorCuenta(`no conozco «${nombre.slice(0, 20)}» (usa suma, promedio, min, max, redondear o abs)`);
      r.push({ t: "fn", v: fn });
      i = j;
    } else if ("+-*/^()%,".includes(c)) {
      r.push({ t: "op", v: c });
      i++;
    } else {
      throw new ErrorCuenta(`no entendí «${c}»`);
    }
  }
  return r;
}

/** Hace una cuenta. Lanza ErrorCuenta con un mensaje claro si no se puede. */
export function evaluar(expresion: string): number {
  if (expresion.length > MAX_LARGO) throw new ErrorCuenta(`la cuenta es muy larga (máximo ${MAX_LARGO} caracteres): pártela en varias`);
  const f = fichas(expresion);
  let p = 0;
  const ver = () => f[p];
  const esOp = (v: string) => ver()?.t === "op" && ver()?.v === v;
  const pedir = (v: string) => {
    if (!esOp(v)) throw new ErrorCuenta(`falta «${v}»`);
    p++;
  };

  function expr(d: number): number {
    if (d > MAX_PROFUNDIDAD) throw new ErrorCuenta("la cuenta tiene demasiados paréntesis");
    let v = termino(d);
    while (esOp("+") || esOp("-")) {
      const op = (f[p++] as { v: string }).v;
      const w = termino(d);
      v = op === "+" ? v + w : v - w;
    }
    return v;
  }
  function termino(d: number): number {
    let v = unario(d);
    while (esOp("*") || esOp("/")) {
      const op = (f[p++] as { v: string }).v;
      const w = unario(d);
      if (op === "/" && w === 0) throw new ErrorCuenta("no se puede dividir entre cero");
      v = op === "*" ? v * w : v / w;
    }
    return v;
  }
  function unario(d: number): number {
    if (esOp("-")) {
      p++;
      return -unario(d + 1);
    }
    if (esOp("+")) {
      p++;
      return unario(d + 1);
    }
    return potencia(d);
  }
  function potencia(d: number): number {
    const base = sufijo(d);
    if (esOp("^")) {
      p++;
      return base ** unario(d + 1);
    }
    return base;
  }
  function sufijo(d: number): number {
    let v = primario(d);
    while (esOp("%")) {
      p++;
      v = v / 100;
    }
    return v;
  }
  function primario(d: number): number {
    const x = ver();
    if (!x) throw new ErrorCuenta("la cuenta está incompleta");
    if (x.t === "num") {
      p++;
      return x.v;
    }
    if (x.t === "fn") {
      p++;
      pedir("(");
      const args: number[] = [];
      if (!esOp(")")) {
        args.push(expr(d + 1));
        while (esOp(",")) {
          p++;
          args.push(expr(d + 1));
        }
      }
      pedir(")");
      return FUNCIONES[x.v](args);
    }
    if (esOp("(")) {
      p++;
      const v = expr(d + 1);
      pedir(")");
      return v;
    }
    throw new ErrorCuenta(`no esperaba «${x.v}» ahí`);
  }

  const v = expr(0);
  if (p < f.length) {
    const sobra = f[p];
    throw new ErrorCuenta(sobra.t === "op" && sobra.v === "," ? "las comas solo van dentro de suma(), promedio(), min() o max()" : `sobra «${String(sobra.v)}» al final`);
  }
  if (!Number.isFinite(v)) throw new ErrorCuenta("el resultado no es un número (demasiado grande)");
  // Sin basura de decimales (0.1 + 0.2 = 0.3)
  return Number(v.toFixed(10));
}

const FORMATO = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 6 });

/** Una línea por cuenta, con su resultado exacto o por qué no se pudo. */
export function hacerCuentas(cuentas: unknown): string {
  if (!Array.isArray(cuentas) || !cuentas.length) return "No mandaste ninguna cuenta.";
  const lineas = cuentas.slice(0, MAX_CUENTAS).map((c, i) => {
    const x = (c && typeof c === "object" ? c : {}) as { nombre?: unknown; expresion?: unknown };
    const nombre = (typeof x.nombre === "string" && x.nombre.trim() ? x.nombre : `Cuenta ${i + 1}`).replace(/\s+/g, " ").trim().slice(0, 80);
    const expresion = typeof x.expresion === "string" ? x.expresion : "";
    try {
      return `- ${nombre} = ${FORMATO.format(evaluar(expresion))}   (${expresion.replace(/\s+/g, " ").trim().slice(0, 160)})`;
    } catch (e) {
      return `- ${nombre}: no se pudo, ${e instanceof ErrorCuenta ? e.message : "la cuenta no es válida"}.`;
    }
  });
  const resto = cuentas.length > MAX_CUENTAS ? `\n(Solo hice las primeras ${MAX_CUENTAS}: manda las demás en otra llamada.)` : "";
  return `Cuentas exactas:\n${lineas.join("\n")}${resto}`;
}

/** La herramienta del chat (y de cada empleado). */
export function herramientaCalcular(): HerramientaChat {
  return {
    nombre: "calcular",
    descripcion:
      "Hace cuentas EXACTAS: sumas, restas, multiplicaciones, divisiones, porcentajes, promedios, mínimo, máximo y redondeo. Úsala SIEMPRE que tengas que sumar, comparar o revisar números (totales de ventas o pagos, cuadrar una hoja, IVA, comisiones, descuentos, cambio, cuánto falta): nunca hagas cuentas de cabeza. Manda varias cuentas a la vez, cada una con su nombre. Números sin comas de miles (1200.50) y argumentos separados con «, ».",
    esquema: {
      type: "object",
      properties: {
        cuentas: {
          type: "array",
          description: `Hasta ${MAX_CUENTAS} cuentas.`,
          items: {
            type: "object",
            properties: {
              nombre: { type: "string", description: "Qué es, por ejemplo «Total de la semana» o «IVA de la cotización»." },
              expresion: {
                type: "string",
                description: "La cuenta: números con + - * / ^ ( ) y % (16% = 0.16); también suma(…), promedio(…), min(…), max(…), redondear(x, decimales) y abs(x). Ej.: «suma(1200, 850.50, 3200)» o «(3 * 450 + 600) * 1.16».",
              },
            },
            required: ["nombre", "expresion"],
            additionalProperties: false,
          },
        },
      },
      required: ["cuentas"],
      additionalProperties: false,
    },
    fuente: "la calculadora",
    estado: "Atendel está haciendo las cuentas…",
    async ejecutar(args) {
      return hacerCuentas(args.cuentas);
    },
  };
}
