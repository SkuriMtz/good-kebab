/**
 * Textos del sitio que se usan en varias páginas (para no repetirlos).
 * Lo marcado como "ejemplo" son borradores que falta revisar.
 */

/** Las páginas del sitio, en el orden del menú y del pie. */
export const PAGINAS = [
  { href: "/", label: "Inicio" },
  { href: "/agentes", label: "Agentes" },
  { href: "/precios", label: "Precios" },
  { href: "/para-quien-es", label: "Para quién es" },
  { href: "/preguntas", label: "Preguntas" },
];

/** El chat: lo más importante, va destacado en el menú. */
export const PRUEBALO = { href: "/pruebalo", label: "Pruébalo" };

export const PASOS = [
  ["Entras con tu correo", "Sin contraseña y sin instalar nada. Desde el celular, la tablet o la computadora."],
  ["Conectas lo que ya usas", "Tu correo, tu agenda, tu WhatsApp y tus apps, con tu propia cuenta."],
  ["Lo resuelve y te avisa", "Como buen asistente, Atendel ve lo que pasa en tu negocio y lo resuelve con su equipo. Te avisa por WhatsApp de lo importante, trabaja aunque no estés y, de entrada, lo de dinero te lo pregunta antes."],
];

export const GARANTIAS = [
  ["Solo tu cuenta", "Tus clientes, tus citas y tus números solo los ve tu negocio. Lo controla la base de datos, no una promesa."],
  ["Con tu permiso", "Tú decides qué hace Atendel de forma automática y qué requiere tu aprobación. Lo que tus Reglas no cubren siempre requiere tu aprobación; lo de dinero también, salvo que tú lo actives."],
  ["Cifrado", "Todo viaja cifrado. Y se guarda cifrado lo de tus clientes (sus mensajes de WhatsApp, sus fichas y sus citas), tus pláticas con Atendel, los correos que te resume, lo que deja por aprobar, la memoria de tu negocio y lo que llega de tus apps: quien abra la base de datos solo ve texto revuelto."],
  ["Nadie de Atendel lo lee", "Para darte soporte solo vemos el estado de tu cuenta, como si una app está conectada. Si hace falta revisar un caso, te pedimos que lo veas tú en tu panel."],
];

export const PREGUNTAS = [
  {
    p: "¿Es difícil de usar?",
    r: "No. Entras con tu correo, sin contraseña, y lo usas desde el celular, la tablet o la computadora. No hay nada que instalar.",
  },
  {
    p: "¿Sirve para mi negocio?",
    r: "Si atiendes personas por WhatsApp, correo o con citas, sí: Atendel y su equipo (Aura, Altair, Rigel y Mira) hacen esa parte del trabajo.",
  },
  {
    p: "¿Atendel trabaja aunque yo no esté?",
    r: "Sí. Vigila tus apps conectadas durante el día y cada mañana te deja el plan del día; hace las tareas que le programas y, con tu WhatsApp Business conectado, contesta a tus clientes con tus precios y tus reglas. Lo importante te lo avisa por WhatsApp o con una notificación en tu celular, y todo queda en tu chat. Lo que tus Reglas no cubren te lo pregunta antes, y lo de dinero también, salvo que tú lo actives.",
  },
  {
    p: "¿Qué incluye cada plan?",
    r: "Los tres traen a Atendel y a sus cuatro agentes. Free es para probarlo. One suma la revisión diaria, las tareas automáticas y la IA avanzada para lo pesado. Max trae todo lo de One con 5 veces el uso.",
  },
  {
    p: "¿Qué puedo usar desde hoy?",
    r: "El chat con Atendel y su equipo, tu correo, tus apps conectadas, la revisión de cada mañana, las tareas programadas y los avisos en tu celular. La conexión de tu WhatsApp Business, para que Aura conteste sola a tus clientes, abre por etapas.",
  },
  {
    p: "¿Mis clientes sabrán que es un agente de IA?",
    r: "Si un cliente le pregunta, Aura le dice con naturalidad que es la asistente virtual de tu negocio. Y cuando una conversación necesita a una persona, te avisa y te la pasa.",
  },
  {
    p: "¿Qué pasa si un agente se equivoca?",
    r: "Puede pasar, como con cualquier persona nueva en el equipo. Por eso Atendel sigue tus Reglas (precios y políticas) y revisa contra ellas lo que va a mandar; lo que no cubren te lo pregunta antes (y lo de dinero también, salvo que tú lo actives), y todo queda guardado para que lo revises.",
  },
  {
    p: "¿Qué pasa con mis datos y los de mis clientes?",
    r: "Son tuyos. Cada negocio solo ve lo suyo, todo viaja cifrado y no vendemos tu información a nadie.",
  },
];

/**
 * "Para quién es": no por tipo de negocio (Atendel sirve a cualquier negocio
 * que atiende personas), sino por situación. Cada una lleva al frente al
 * agente que más ayuda en ella; las tareas salen de lo que los agentes ya hacen.
 */
export const SEGMENTOS = [
  {
    id: "citas",
    nombre: "Trabajas con citas",
    corto: "Citas",
    resumen: "Agendar, confirmar y recordar",
    pastel: "durazno",
    frente: "lola",
    intro: "Agendar, confirmar y reagendar se come el día. El equipo lo lleva y te avisa cuando algo necesita a una persona.",
    ayuda: [
      ["lola", "Contesta el WhatsApp a cualquier hora, agenda, confirma y recuerda las citas, y te avisa cuando un caso necesita a una persona."],
      ["clara", "Te dice qué correo es urgente, como un cambio de cita, y te propone la respuesta."],
      ["victor", "Escribe a quien faltó a su cita o preguntó y no agendó."],
      ["iris", "Arma el reporte mensual de citas y clientes."],
    ],
  },
  {
    id: "mensajes",
    nombre: "Te escriben a todas horas",
    corto: "Mensajes",
    resumen: "Precios, horarios y formas de pago",
    pastel: "mantequilla",
    frente: "lola",
    intro: "Precios, horarios, ubicación y formas de pago: las mismas preguntas todo el día, también de noche.",
    ayuda: [
      ["lola", "Responde precios, horarios y formas de pago por WhatsApp y aparta el lugar de cada quien."],
      ["victor", "Da seguimiento a quien preguntó y no agendó."],
      ["clara", "Ordena tu correo por urgencia y te resume lo importante del día."],
      ["iris", "Redacta documentos, cartas y resúmenes cuando los necesitas."],
    ],
  },
  {
    id: "regresan",
    nombre: "Vives de que tus clientes regresen",
    corto: "Clientes que regresan",
    resumen: "Seguimiento y reseñas",
    pastel: "cielo",
    frente: "victor",
    intro: "Lo que más vende es que vuelvan. El equipo se acuerda de cada cliente por ti.",
    ayuda: [
      ["victor", "Trae de regreso a quien no viene desde hace meses con un mensaje personal, y pide su reseña después de cada visita."],
      ["lola", "Confirma las citas del día siguiente y reagenda a quien no puede."],
      ["clara", "Te avisa de pagos y cobros pendientes."],
      ["iris", "Compara tus precios con los de otros negocios cercanos y te lo deja en una tabla."],
    ],
  },
  {
    id: "oficina",
    nombre: "El papeleo te quita tiempo",
    corto: "Papeleo",
    resumen: "Correo, facturas y documentos",
    pastel: "menta",
    frente: "iris",
    intro: "Atiendes tú y la oficina se acumula: correos, facturas, documentos y reportes.",
    ayuda: [
      ["iris", "Redacta documentos, cartas y resúmenes, arma reportes y te explica trámites con la recomendación de confirmarlos."],
      ["clara", "Te resume el correo del día, lo ordena por urgencia y detecta las facturas de proveedores con su fecha límite."],
      ["lola", "Atiende el WhatsApp mientras tú trabajas y te pasa lo que necesita a una persona."],
      ["victor", "Hace el seguimiento de clientes y te ayuda a conseguir reseñas."],
    ],
  },
] as const;
