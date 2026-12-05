import type { Metadata } from "next";
import Link from "next/link";
import { Sitio } from "@/components/Sitio";
import { Icono } from "@/components/base/Iconos";
import { guiaUso } from "@/components/sitio/menu-sitio";
import { idiomaServidor } from "@/i18n/servidor";
import { metadatosDe } from "@/lib/seo";
import "./como-se-usa.css";

export async function generateMetadata(): Promise<Metadata> {
  const idioma = await idiomaServidor();
  const g = guiaUso(idioma);
  return metadatosDe(idioma, [g.titulo, g.texto]);
}

/**
 * /como-se-usa: la guía de Atendel paso a paso (la abre «Cómo se usa» de la
 * barra). A la izquierda el índice por partes (Empieza, Día a día, Ajústalo);
 * a la derecha cada cosa con sus pasos y un botón para verla en el negocio de
 * ejemplo (/pruebalo). Arriba, el video de minuto y medio (public/video, grabado
 * del negocio de ejemplo). Líneas finas, sin cajas. Describe solo lo que Atendel
 * hace hoy.
 */
export default async function ComoSeUsa() {
  const g = guiaUso(await idiomaServidor());
  let n = 0;
  return (
    <Sitio>
      <section className="uso" aria-labelledby="uso-titulo">
        <header className="uso__cabeza">
          <h1 id="uso-titulo" className="t-grande">
            {g.titulo}
          </h1>
          <p className="t-intro">{g.texto}</p>
        </header>

        {/* El video (con voz; en inglés, su versión en inglés): se carga solo al darle play */}
        <figure className="uso__video">
          <video controls playsInline preload="none" poster={`/video/${g.video.archivo}.jpg`} aria-label={g.video.etiqueta}>
            <source src={`/video/${g.video.archivo}.mp4`} type="video/mp4" />
          </video>
          <figcaption className="uso__video-pie">{g.video.pie}</figcaption>
        </figure>

        <div className="uso__cuerpo">
          <nav className="uso__indice" aria-label={g.titulo}>
            {g.partes.map((p) => (
              <div key={p.id} className="uso__indice-parte">
                <p className="uso__etiqueta">{p.titulo}</p>
                <ul>
                  {p.pasos.map((s) => (
                    <li key={s.id}>
                      <a href={`#${s.id}`} className="uso__indice-enlace">
                        {s.titulo}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <div className="uso__partes">
            {g.partes.map((p) => (
              <section key={p.id} className="uso__parte" aria-labelledby={`uso-${p.id}`}>
                <h2 id={`uso-${p.id}`} className="uso__etiqueta">
                  {p.titulo}
                </h2>
                {p.pasos.map((s) => {
                  n += 1;
                  return (
                    <article key={s.id} id={s.id} className="uso__paso" aria-labelledby={`uso-paso-${s.id}`}>
                      <span className="uso__numero" aria-hidden="true">
                        {String(n).padStart(2, "0")}
                      </span>
                      <div className="uso__paso-cuerpo">
                        <h3 id={`uso-paso-${s.id}`} className="uso__paso-titulo">
                          {s.titulo}
                        </h3>
                        <p className="uso__intro">{s.intro}</p>
                        <ol className="uso__lista">
                          {s.pasos.map((x) => (
                            <li key={x}>{x}</li>
                          ))}
                        </ol>
                        {s.nota ? <p className="uso__nota">{s.nota}</p> : null}
                        <Link href={s.demo.href} className="uso__demo">
                          {s.demo.texto}
                          <Icono nombre="flecha" tam={16} />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </section>
            ))}
            <p className="uso__ayuda">
              <strong>{g.ayuda[0]}</strong>{" "}
              <Link href="/contacto" className="enlace">
                {g.ayuda[1]}
              </Link>
            </p>
          </div>
        </div>
      </section>
    </Sitio>
  );
}
