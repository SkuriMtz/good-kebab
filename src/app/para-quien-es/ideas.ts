import type { IdAgente } from "@/lib/agentes";

/**
 * Las ideas de /para-quien-es: pedidos que se le hacen a Atendel, de varios tipos de negocio,
 * cada uno con una respuesta de ejemplo (nombres, cifras y horarios son de ejemplo y así se dice
 * en el chat). Solo cosas que el equipo de verdad hace. En los 7 idiomas del sitio: cada idioma
 * da [pedido, respuesta] en el mismo orden que IDEAS.
 */
export type IdCaso = "citas" | "mensajes" | "regresan" | "oficina" | "ventas" | "cobros" | "proveedores";

/** `pronto`: necesita WhatsApp o buscar en internet, que todavía no están para todos («Muy pronto»). */
const IDEAS: { id: string; caso: IdCaso; agente: IdAgente; pronto?: true }[] = [
  { id: "c1", caso: "citas", agente: "lola", pronto: true },
  { id: "c2", caso: "citas", agente: "lola" },
  { id: "c3", caso: "citas", agente: "lola", pronto: true },
  { id: "c4", caso: "citas", agente: "iris" },
  { id: "m1", caso: "mensajes", agente: "lola", pronto: true },
  { id: "m2", caso: "mensajes", agente: "lola", pronto: true },
  { id: "m3", caso: "mensajes", agente: "lola", pronto: true },
  { id: "m4", caso: "mensajes", agente: "clara" },
  { id: "r1", caso: "regresan", agente: "victor" },
  { id: "r2", caso: "regresan", agente: "victor" },
  { id: "r3", caso: "regresan", agente: "victor", pronto: true },
  { id: "r4", caso: "regresan", agente: "victor", pronto: true },
  { id: "o1", caso: "oficina", agente: "iris" },
  { id: "o2", caso: "oficina", agente: "iris" },
  { id: "o3", caso: "oficina", agente: "iris" },
  { id: "o4", caso: "oficina", agente: "clara" },
  { id: "v1", caso: "ventas", agente: "iris" },
  { id: "v2", caso: "ventas", agente: "victor", pronto: true },
  { id: "v3", caso: "ventas", agente: "lola", pronto: true },
  { id: "v4", caso: "ventas", agente: "clara" },
  { id: "f1", caso: "cobros", agente: "clara" },
  { id: "f2", caso: "cobros", agente: "iris" },
  { id: "f3", caso: "cobros", agente: "clara" },
  { id: "f4", caso: "cobros", agente: "lola", pronto: true },
  { id: "p1", caso: "proveedores", agente: "iris", pronto: true },
  { id: "p2", caso: "proveedores", agente: "clara" },
  { id: "p3", caso: "proveedores", agente: "iris", pronto: true },
  { id: "p4", caso: "proveedores", agente: "victor" },
];

type Ui = { subtitulo: string; todas: string; ver: string; ejemplo: string; ficticio: string; cerrar: string; tu: string; pronto: string };
type Textos = { ui: Ui; ideas: [string, string][] };

const ES: Textos = {
  ui: { subtitulo: "Toca una idea y mira cómo la resuelve Atendel.", todas: "Todas", ver: "Ver", ejemplo: "Conversación de ejemplo", ficticio: "Nombres y datos de ejemplo.", cerrar: "Cerrar", tu: "Tú", pronto: "Muy pronto" },
  ideas: [
    ["Confirma las citas de mañana", "Listo: les escribí a las 6 personas con cita mañana. Ya confirmaron 4; te aviso cuando contesten las otras 2."],
    ["¿Qué horarios tengo libres el viernes?", "El viernes tienes libre de 10:00 a 12:00 y de 16:00 a 18:00. ¿Se los ofrezco a quien pregunte?"],
    ["Mueve la cita de Ana al jueves a las 5", "Hecho: Ana quedó el jueves a las 17:00 y ya le mandé la confirmación por WhatsApp."],
    ["Arma el reporte de citas del mes", "Listo: 112 citas y 9 cancelaciones; el martes fue el día más lleno. Te lo dejé en tu Bandeja para que lo revises."],
    ["Contesta los precios a quien pregunte", "De acuerdo: uso tu lista de precios y te paso cualquier pregunta que no sepa contestar."],
    ["¿Qué mensajes tengo sin responder?", "Tres: dos preguntan el horario y uno quiere cambiar su cita. Las respuestas están listas, ¿las envío?"],
    ["De noche, responde con nuestro horario", "Listo: a quien escriba después de las 20:00 le contesto con tu horario y le ofrezco agendar."],
    ["Resume lo importante de hoy", "Hoy: una factura por pagar, dos clientes pidieron cita por correo y un proveedor confirmó tu pedido."],
    ["¿Quién no ha vuelto en 3 meses?", "Encontré a 14 clientes. Preparé un mensaje para cada uno; ¿los revisamos antes de enviarlos?"],
    ["Pide reseña a los clientes de hoy", "Preparé un mensaje corto para los 5 clientes de hoy con el enlace a tus reseñas. ¿Lo envío?"],
    ["Escríbele a quien faltó a su cita", "Le escribí a Luis para reagendar y respondió que el lunes le queda bien. ¿Lo agendo?"],
    ["¿Qué dicen mis reseñas nuevas?", "Tienes 3: dos de 5 estrellas y una de 3 que menciona la espera. Te propongo una respuesta para cada una."],
    ["Resume este contrato", "Lo importante: vence en marzo y pide aviso con 30 días de anticipación para renovarlo."],
    ["Redacta un aviso para mis clientes", "Te dejé un borrador en tu Bandeja. Revísalo y dime si cambio el tono."],
    ["Pasa estos datos a una hoja de cálculo", "Listo: armé la tabla con nombre, teléfono y fecha. Cópiala y pégala en tu hoja de cálculo."],
    ["¿Qué correos necesitan respuesta hoy?", "Cuatro: dos de clientes, uno de un proveedor y uno de tu contador. Las respuestas están listas para revisar."],
    ["¿Cuánto vendí esta semana?", "Esta semana: $18,400 en 37 pedidos. Lo que más se vendió fue el kit básico."],
    ["Escríbele a quien preguntó y no compró", "Encontré a 6 personas que preguntaron esta semana sin comprar. Preparé un mensaje para cada una."],
    ["Responde dudas de envío por WhatsApp", "De acuerdo: contesto con tus tiempos y costos de envío, y te paso lo que no sepa."],
    ["Avísame de los pedidos nuevos", "Listo: cada pedido que llegue a tu correo te lo aviso con el nombre del cliente y el total."],
    ["¿Qué facturas vencen esta semana?", "Dos: la de luz vence el miércoles y la de tu proveedor de insumos, el viernes."],
    ["Resume mis facturas del mes", "Recibiste 18 facturas por $42,300. Te dejé el detalle por proveedor en una tabla."],
    ["Recuérdale su pago a un cliente", "Te dejé un correo amable con la fecha y el monto pendiente. ¿Lo envío?"],
    ["Responde cómo se puede pagar", "Listo: cuando pregunten, contesto con tus formas de pago: efectivo, transferencia y tarjeta."],
    ["Busca proveedores de empaques", "Encontré 5 opciones con precio y tiempo de entrega. Te dejé una tabla para compararlas."],
    ["Pide cotización a 3 proveedores", "Preparé un correo para cada uno pidiendo precio y tiempo de entrega. ¿Los envío?"],
    ["Compara mis precios con la competencia", "Revisé 4 negocios cercanos: cobran entre $590 y $990. Tú estás a la mitad."],
    ["Avisa a mis clientes que llegó lo nuevo", "Preparé un mensaje corto para tus clientes frecuentes. ¿Lo revisas antes de enviarlo?"],
  ],
};

const EN: Textos = {
  ui: { subtitulo: "Tap an idea to see how Atendel handles it.", todas: "All", ver: "View", ejemplo: "Example conversation", ficticio: "Sample names and data.", cerrar: "Close", tu: "You", pronto: "Coming soon" },
  ideas: [
    ["Confirm tomorrow's appointments", "Done: I messaged the 6 people booked for tomorrow. 4 have confirmed; I'll let you know when the other 2 reply."],
    ["What times are free on Friday?", "On Friday you're free from 10:00 to 12:00 and from 16:00 to 18:00. Shall I offer them to whoever asks?"],
    ["Move Ana's appointment to Thursday at 5", "Done: Ana is now on Thursday at 17:00, and I sent her the confirmation on WhatsApp."],
    ["Put together this month's appointments report", "Done: 112 appointments and 9 cancellations; Tuesday was the busiest day. It's in your Inbox for review."],
    ["Answer prices for anyone who asks", "Got it: I'll use your price list and pass you any question I can't answer."],
    ["Which messages haven't I answered?", "Three: two ask about your hours and one wants to move an appointment. The replies are ready, shall I send them?"],
    ["At night, reply with our hours", "Done: anyone who writes after 20:00 gets your hours and an offer to book."],
    ["Summarize what matters today", "Today: one invoice to pay, two clients asked for appointments by email and a supplier confirmed your order."],
    ["Who hasn't come back in 3 months?", "I found 14 clients. I drafted a message for each one; shall we review them before sending?"],
    ["Ask today's clients for a review", "I drafted a short message for today's 5 clients with the link to your reviews. Shall I send it?"],
    ["Write to whoever missed their appointment", "I wrote to Luis to reschedule and he said Monday works. Shall I book it?"],
    ["What do my new reviews say?", "You have 3: two 5-star ones and one 3-star that mentions the wait. I suggest a reply for each."],
    ["Summarize this contract", "The key points: it expires in March and requires 30 days' notice to renew."],
    ["Write a notice for my clients", "I left a draft in your Inbox. Take a look and tell me if I should change the tone."],
    ["Put this data in a spreadsheet", "Done: I built the table with name, phone and date. Copy it and paste it into your spreadsheet."],
    ["Which emails need a reply today?", "Four: two from clients, one from a supplier and one from your accountant. The replies are ready to review."],
    ["How much did I sell this week?", "This week: $18,400 across 37 orders. The best seller was the basic kit."],
    ["Write to whoever asked and didn't buy", "I found 6 people who asked this week without buying. I drafted a message for each one."],
    ["Answer shipping questions on WhatsApp", "Got it: I'll reply with your shipping times and costs, and pass you anything I don't know."],
    ["Tell me about new orders", "Done: for every order that reaches your email, I'll let you know the client's name and the total."],
    ["Which invoices are due this week?", "Two: the electricity bill is due Wednesday and your supplies vendor's on Friday."],
    ["Summarize my invoices for the month", "You received 18 invoices totaling $42,300. I left the breakdown by supplier in a table."],
    ["Remind a client about their payment", "I left a friendly email with the date and the amount due. Shall I send it?"],
    ["Answer how people can pay", "Done: when someone asks, I'll reply with your payment options: cash, bank transfer and card."],
    ["Find packaging suppliers", "I found 5 options with price and delivery time. I left you a table to compare them."],
    ["Ask 3 suppliers for a quote", "I drafted an email to each one asking for price and delivery time. Shall I send them?"],
    ["Compare my prices with the competition", "I checked 4 nearby businesses: they charge between $590 and $990. You're right in the middle."],
    ["Tell my clients the new stock is in", "I drafted a short message for your regular clients. Want to review it before I send it?"],
  ],
};

const PT: Textos = {
  ui: { subtitulo: "Toque em uma ideia e veja como o Atendel resolve.", todas: "Todas", ver: "Ver", ejemplo: "Conversa de exemplo", ficticio: "Nomes e dados de exemplo.", cerrar: "Fechar", tu: "Você", pronto: "Em breve" },
  ideas: [
    ["Confirme os horários de amanhã", "Pronto: escrevi para as 6 pessoas com horário amanhã. 4 já confirmaram; aviso quando as outras 2 responderem."],
    ["Quais horários tenho livres na sexta?", "Na sexta você tem livre das 10:00 às 12:00 e das 16:00 às 18:00. Ofereço para quem perguntar?"],
    ["Mude o horário da Ana para quinta às 5", "Feito: a Ana ficou para quinta às 17:00 e já mandei a confirmação pelo WhatsApp."],
    ["Monte o relatório de horários do mês", "Pronto: 112 atendimentos e 9 cancelamentos; terça foi o dia mais cheio. Deixei na sua Caixa de entrada para revisar."],
    ["Responda os preços para quem perguntar", "Combinado: uso a sua lista de preços e te passo qualquer pergunta que eu não souber responder."],
    ["Quais mensagens estão sem resposta?", "Três: duas perguntam o horário e uma quer mudar o agendamento. As respostas estão prontas, envio?"],
    ["À noite, responda com nosso horário", "Pronto: quem escrever depois das 20:00 recebe o seu horário e a opção de agendar."],
    ["Resuma o importante de hoje", "Hoje: uma fatura para pagar, dois clientes pediram horário por e-mail e um fornecedor confirmou seu pedido."],
    ["Quem não voltou em 3 meses?", "Encontrei 14 clientes. Preparei uma mensagem para cada um; vamos revisar antes de enviar?"],
    ["Peça avaliação aos clientes de hoje", "Preparei uma mensagem curta para os 5 clientes de hoje com o link das suas avaliações. Envio?"],
    ["Escreva para quem faltou ao horário", "Escrevi para o Luis remarcar e ele disse que segunda está bom. Agendo?"],
    ["O que dizem minhas avaliações novas?", "Você tem 3: duas de 5 estrelas e uma de 3 que fala da espera. Sugiro uma resposta para cada uma."],
    ["Resuma este contrato", "O importante: vence em março e pede aviso com 30 dias de antecedência para renovar."],
    ["Escreva um aviso para meus clientes", "Deixei um rascunho na sua Caixa de entrada. Revise e me diga se mudo o tom."],
    ["Passe estes dados para uma planilha", "Pronto: montei a tabela com nome, telefone e data. É só copiar e colar na sua planilha."],
    ["Quais e-mails precisam de resposta hoje?", "Quatro: dois de clientes, um de fornecedor e um do seu contador. As respostas estão prontas para revisar."],
    ["Quanto vendi esta semana?", "Esta semana: $18.400 em 37 pedidos. O mais vendido foi o kit básico."],
    ["Escreva para quem perguntou e não comprou", "Encontrei 6 pessoas que perguntaram esta semana sem comprar. Preparei uma mensagem para cada uma."],
    ["Responda dúvidas de envio pelo WhatsApp", "Combinado: respondo com seus prazos e custos de envio, e te passo o que eu não souber."],
    ["Me avise dos pedidos novos", "Pronto: cada pedido que chegar ao seu e-mail eu aviso com o nome do cliente e o total."],
    ["Quais faturas vencem esta semana?", "Duas: a de luz vence na quarta e a do seu fornecedor de insumos, na sexta."],
    ["Resuma minhas faturas do mês", "Você recebeu 18 faturas somando $42.300. Deixei o detalhe por fornecedor em uma tabela."],
    ["Lembre um cliente do pagamento", "Deixei um e-mail gentil com a data e o valor pendente. Envio?"],
    ["Responda como se pode pagar", "Pronto: quando perguntarem, respondo com suas formas de pagamento: dinheiro, transferência e cartão."],
    ["Procure fornecedores de embalagens", "Encontrei 5 opções com preço e prazo de entrega. Deixei uma tabela para comparar."],
    ["Peça orçamento a 3 fornecedores", "Preparei um e-mail para cada um pedindo preço e prazo de entrega. Envio?"],
    ["Compare meus preços com a concorrência", "Olhei 4 negócios próximos: cobram entre $590 e $990. Você está no meio."],
    ["Avise meus clientes que chegou novidade", "Preparei uma mensagem curta para seus clientes frequentes. Quer revisar antes de eu enviar?"],
  ],
};

const FR: Textos = {
  ui: { subtitulo: "Touchez une idée pour voir comment Atendel s'en occupe.", todas: "Toutes", ver: "Voir", ejemplo: "Conversation d'exemple", ficticio: "Noms et données d'exemple.", cerrar: "Fermer", tu: "Vous", pronto: "Bientôt" },
  ideas: [
    ["Confirme les rendez-vous de demain", "C'est fait : j'ai écrit aux 6 personnes qui ont rendez-vous demain. 4 ont confirmé ; je vous préviens dès que les 2 autres répondent."],
    ["Quels créneaux ai-je de libres vendredi ?", "Vendredi, vous êtes libre de 10:00 à 12:00 et de 16:00 à 18:00. Je les propose à ceux qui demandent ?"],
    ["Déplace le rendez-vous d'Ana à jeudi 17 h", "C'est fait : Ana est passée à jeudi 17:00 et je lui ai envoyé la confirmation sur WhatsApp."],
    ["Prépare le rapport des rendez-vous du mois", "C'est prêt : 112 rendez-vous et 9 annulations ; mardi a été le jour le plus chargé. Il est dans votre boîte de réception."],
    ["Réponds aux demandes de prix", "D'accord : j'utilise votre liste de prix et je vous transmets toute question à laquelle je ne sais pas répondre."],
    ["Quels messages sont sans réponse ?", "Trois : deux demandent les horaires et un veut déplacer son rendez-vous. Les réponses sont prêtes, je les envoie ?"],
    ["Le soir, réponds avec nos horaires", "C'est fait : ceux qui écrivent après 20:00 reçoivent vos horaires et la possibilité de réserver."],
    ["Résume l'essentiel du jour", "Aujourd'hui : une facture à payer, deux clients ont demandé un rendez-vous par e-mail et un fournisseur a confirmé votre commande."],
    ["Qui n'est pas revenu depuis 3 mois ?", "J'ai trouvé 14 clients. J'ai préparé un message pour chacun ; on les relit avant de les envoyer ?"],
    ["Demande un avis aux clients du jour", "J'ai préparé un court message pour les 5 clients du jour avec le lien vers vos avis. Je l'envoie ?"],
    ["Écris à ceux qui ont manqué leur rendez-vous", "J'ai écrit à Luis pour reprogrammer et lundi lui convient. Je réserve ?"],
    ["Que disent mes nouveaux avis ?", "Vous en avez 3 : deux à 5 étoiles et un à 3 qui parle de l'attente. Je propose une réponse pour chacun."],
    ["Résume ce contrat", "L'essentiel : il expire en mars et demande un préavis de 30 jours pour le renouveler."],
    ["Rédige un avis pour mes clients", "J'ai laissé un brouillon dans votre boîte de réception. Relisez-le et dites-moi si je change le ton."],
    ["Mets ces données dans un tableur", "C'est fait : j'ai créé le tableau avec nom, téléphone et date. Copiez-le dans votre tableur."],
    ["Quels e-mails attendent une réponse aujourd'hui ?", "Quatre : deux de clients, un d'un fournisseur et un de votre comptable. Les réponses sont prêtes à relire."],
    ["Combien ai-je vendu cette semaine ?", "Cette semaine : 18 400 $ en 37 commandes. Le plus vendu a été le kit de base."],
    ["Écris à ceux qui ont demandé sans acheter", "J'ai trouvé 6 personnes qui ont demandé cette semaine sans acheter. J'ai préparé un message pour chacune."],
    ["Réponds aux questions de livraison sur WhatsApp", "D'accord : je réponds avec vos délais et frais de livraison, et je vous transmets ce que je ne sais pas."],
    ["Préviens-moi des nouvelles commandes", "C'est fait : pour chaque commande qui arrive dans vos e-mails, je vous indique le nom du client et le total."],
    ["Quelles factures arrivent à échéance cette semaine ?", "Deux : l'électricité mercredi et votre fournisseur de matériel vendredi."],
    ["Résume mes factures du mois", "Vous avez reçu 18 factures pour 42 300 $. J'ai laissé le détail par fournisseur dans un tableau."],
    ["Rappelle son paiement à un client", "J'ai préparé un e-mail courtois avec la date et le montant dû. Je l'envoie ?"],
    ["Réponds sur les moyens de paiement", "C'est fait : quand on demande, je réponds avec vos moyens de paiement : espèces, virement et carte."],
    ["Trouve des fournisseurs d'emballages", "J'ai trouvé 5 options avec prix et délai de livraison. Je vous ai laissé un tableau pour comparer."],
    ["Demande un devis à 3 fournisseurs", "J'ai préparé un e-mail pour chacun demandant prix et délai. Je les envoie ?"],
    ["Compare mes prix avec la concurrence", "J'ai regardé 4 commerces voisins : ils facturent entre 590 $ et 990 $. Vous êtes au milieu."],
    ["Préviens mes clients des nouveautés", "J'ai préparé un court message pour vos clients réguliers. Vous le relisez avant que je l'envoie ?"],
  ],
};

const DE: Textos = {
  ui: { subtitulo: "Tippe auf eine Idee und sieh, wie Atendel sie erledigt.", todas: "Alle", ver: "Ansehen", ejemplo: "Beispielgespräch", ficticio: "Beispielnamen und -daten.", cerrar: "Schließen", tu: "Du", pronto: "Bald verfügbar" },
  ideas: [
    ["Bestätige die Termine für morgen", "Erledigt: Ich habe den 6 Personen mit Termin morgen geschrieben. 4 haben bestätigt; ich sage dir Bescheid, wenn die anderen 2 antworten."],
    ["Welche Zeiten sind am Freitag frei?", "Am Freitag bist du von 10:00 bis 12:00 und von 16:00 bis 18:00 frei. Soll ich sie Anfragenden anbieten?"],
    ["Verschiebe Anas Termin auf Donnerstag 17 Uhr", "Erledigt: Ana kommt jetzt am Donnerstag um 17:00, und ich habe ihr die Bestätigung per WhatsApp geschickt."],
    ["Erstelle den Terminbericht des Monats", "Fertig: 112 Termine und 9 Absagen; Dienstag war der vollste Tag. Er liegt in deinem Posteingang."],
    ["Beantworte Preisanfragen", "Alles klar: Ich nutze deine Preisliste und gebe dir jede Frage weiter, die ich nicht beantworten kann."],
    ["Welche Nachrichten sind unbeantwortet?", "Drei: zwei fragen nach den Öffnungszeiten, eine möchte ihren Termin verschieben. Die Antworten sind fertig, soll ich sie senden?"],
    ["Antworte nachts mit unseren Öffnungszeiten", "Erledigt: Wer nach 20:00 schreibt, bekommt deine Öffnungszeiten und das Angebot, einen Termin zu buchen."],
    ["Fasse das Wichtigste von heute zusammen", "Heute: eine Rechnung zu bezahlen, zwei Kunden haben per E-Mail um einen Termin gebeten und ein Lieferant hat deine Bestellung bestätigt."],
    ["Wer war seit 3 Monaten nicht mehr da?", "Ich habe 14 Kunden gefunden und für jeden eine Nachricht vorbereitet. Sollen wir sie vor dem Senden durchgehen?"],
    ["Bitte die Kunden von heute um eine Bewertung", "Ich habe eine kurze Nachricht für die 5 Kunden von heute mit dem Link zu deinen Bewertungen vorbereitet. Soll ich sie senden?"],
    ["Schreib allen, die ihren Termin verpasst haben", "Ich habe Luis wegen eines neuen Termins geschrieben, und Montag passt ihm. Soll ich ihn eintragen?"],
    ["Was sagen meine neuen Bewertungen?", "Du hast 3: zwei mit 5 Sternen und eine mit 3, die die Wartezeit erwähnt. Ich schlage für jede eine Antwort vor."],
    ["Fasse diesen Vertrag zusammen", "Das Wichtigste: Er läuft im März aus und muss 30 Tage vorher verlängert werden."],
    ["Schreib eine Mitteilung für meine Kunden", "Ich habe dir einen Entwurf in den Posteingang gelegt. Schau ihn dir an und sag mir, ob ich den Ton ändern soll."],
    ["Übertrage diese Daten in eine Tabelle", "Erledigt: Die Tabelle mit Name, Telefon und Datum ist fertig. Kopiere sie einfach in deine Tabelle."],
    ["Welche E-Mails brauchen heute eine Antwort?", "Vier: zwei von Kunden, eine von einem Lieferanten und eine von deinem Steuerberater. Die Antworten sind fertig zum Prüfen."],
    ["Wie viel habe ich diese Woche verkauft?", "Diese Woche: 18.400 $ aus 37 Bestellungen. Am besten lief das Basis-Set."],
    ["Schreib allen, die gefragt und nicht gekauft haben", "Ich habe 6 Personen gefunden, die diese Woche gefragt und nicht gekauft haben, und für jede eine Nachricht vorbereitet."],
    ["Beantworte Versandfragen auf WhatsApp", "Alles klar: Ich antworte mit deinen Lieferzeiten und Versandkosten und gebe dir weiter, was ich nicht weiß."],
    ["Sag mir Bescheid bei neuen Bestellungen", "Erledigt: Bei jeder Bestellung, die per E-Mail kommt, sage ich dir den Kundennamen und die Summe."],
    ["Welche Rechnungen sind diese Woche fällig?", "Zwei: Strom am Mittwoch und dein Materiallieferant am Freitag."],
    ["Fasse meine Rechnungen des Monats zusammen", "Du hast 18 Rechnungen über insgesamt 42.300 $ bekommen. Die Aufstellung nach Lieferant liegt in einer Tabelle."],
    ["Erinnere einen Kunden an seine Zahlung", "Ich habe eine freundliche E-Mail mit Datum und offenem Betrag vorbereitet. Soll ich sie senden?"],
    ["Beantworte, wie man bezahlen kann", "Erledigt: Wenn jemand fragt, antworte ich mit deinen Zahlungsarten: bar, Überweisung und Karte."],
    ["Finde Lieferanten für Verpackungen", "Ich habe 5 Angebote mit Preis und Lieferzeit gefunden und dir eine Vergleichstabelle hingelegt."],
    ["Hol Angebote von 3 Lieferanten ein", "Ich habe für jeden eine E-Mail mit der Bitte um Preis und Lieferzeit vorbereitet. Soll ich sie senden?"],
    ["Vergleiche meine Preise mit der Konkurrenz", "Ich habe 4 Geschäfte in der Nähe angesehen: Sie verlangen zwischen 590 $ und 990 $. Du liegst in der Mitte."],
    ["Sag meinen Kunden, dass Neues da ist", "Ich habe eine kurze Nachricht für deine Stammkunden vorbereitet. Willst du sie vor dem Senden lesen?"],
  ],
};

const IT: Textos = {
  ui: { subtitulo: "Tocca un'idea e guarda come la risolve Atendel.", todas: "Tutte", ver: "Vedi", ejemplo: "Conversazione di esempio", ficticio: "Nomi e dati di esempio.", cerrar: "Chiudi", tu: "Tu", pronto: "In arrivo" },
  ideas: [
    ["Conferma gli appuntamenti di domani", "Fatto: ho scritto alle 6 persone con appuntamento domani. 4 hanno confermato; ti avviso quando rispondono le altre 2."],
    ["Che orari ho liberi venerdì?", "Venerdì sei libero dalle 10:00 alle 12:00 e dalle 16:00 alle 18:00. Li propongo a chi chiede?"],
    ["Sposta l'appuntamento di Ana a giovedì alle 5", "Fatto: Ana è passata a giovedì alle 17:00 e le ho mandato la conferma su WhatsApp."],
    ["Prepara il report degli appuntamenti del mese", "Pronto: 112 appuntamenti e 9 disdette; martedì è stato il giorno più pieno. È nella tua Posta in arrivo da rivedere."],
    ["Rispondi sui prezzi a chi chiede", "D'accordo: uso il tuo listino e ti passo ogni domanda a cui non so rispondere."],
    ["A quali messaggi non ho risposto?", "Tre: due chiedono gli orari e uno vuole spostare l'appuntamento. Le risposte sono pronte, le invio?"],
    ["Di notte, rispondi con i nostri orari", "Fatto: chi scrive dopo le 20:00 riceve i tuoi orari e la possibilità di prenotare."],
    ["Riassumi le cose importanti di oggi", "Oggi: una fattura da pagare, due clienti hanno chiesto un appuntamento via email e un fornitore ha confermato il tuo ordine."],
    ["Chi non è tornato da 3 mesi?", "Ho trovato 14 clienti e ho preparato un messaggio per ognuno. Li rivediamo prima di inviarli?"],
    ["Chiedi una recensione ai clienti di oggi", "Ho preparato un breve messaggio per i 5 clienti di oggi con il link alle tue recensioni. Lo invio?"],
    ["Scrivi a chi ha saltato l'appuntamento", "Ho scritto a Luis per riprogrammare e lunedì gli va bene. Lo fisso?"],
    ["Cosa dicono le mie nuove recensioni?", "Ne hai 3: due da 5 stelle e una da 3 che parla dell'attesa. Ti propongo una risposta per ciascuna."],
    ["Riassumi questo contratto", "L'essenziale: scade a marzo e chiede un preavviso di 30 giorni per rinnovarlo."],
    ["Scrivi un avviso per i miei clienti", "Ti ho lasciato una bozza nella Posta in arrivo. Rileggila e dimmi se cambio il tono."],
    ["Metti questi dati in un foglio di calcolo", "Fatto: ho creato la tabella con nome, telefono e data. Copiala e incollala nel tuo foglio di calcolo."],
    ["Quali email richiedono una risposta oggi?", "Quattro: due di clienti, una di un fornitore e una del tuo commercialista. Le risposte sono pronte da rivedere."],
    ["Quanto ho venduto questa settimana?", "Questa settimana: 18.400 $ in 37 ordini. Il più venduto è stato il kit base."],
    ["Scrivi a chi ha chiesto e non ha comprato", "Ho trovato 6 persone che hanno chiesto questa settimana senza comprare e ho preparato un messaggio per ognuna."],
    ["Rispondi alle domande sulle spedizioni su WhatsApp", "D'accordo: rispondo con i tuoi tempi e costi di spedizione, e ti passo quello che non so."],
    ["Avvisami dei nuovi ordini", "Fatto: per ogni ordine che arriva nella tua email ti avviso con il nome del cliente e il totale."],
    ["Quali fatture scadono questa settimana?", "Due: la luce mercoledì e il tuo fornitore di materiali venerdì."],
    ["Riassumi le mie fatture del mese", "Hai ricevuto 18 fatture per 42.300 $. Ti ho lasciato il dettaglio per fornitore in una tabella."],
    ["Ricorda a un cliente il suo pagamento", "Ti ho preparato un'email gentile con la data e l'importo da pagare. La invio?"],
    ["Rispondi su come si può pagare", "Fatto: quando chiedono, rispondo con i tuoi metodi di pagamento: contanti, bonifico e carta."],
    ["Trova fornitori di imballaggi", "Ho trovato 5 opzioni con prezzo e tempi di consegna. Ti ho lasciato una tabella per confrontarle."],
    ["Chiedi un preventivo a 3 fornitori", "Ho preparato un'email per ognuno chiedendo prezzo e tempi di consegna. Le invio?"],
    ["Confronta i miei prezzi con la concorrenza", "Ho guardato 4 attività vicine: chiedono tra 590 $ e 990 $. Tu sei a metà."],
    ["Avvisa i miei clienti che sono arrivate novità", "Ho preparato un breve messaggio per i tuoi clienti abituali. Vuoi rileggerlo prima che lo invii?"],
  ],
};

const ZH: Textos = {
  ui: { subtitulo: "点一个想法，看看 Atendel 怎么处理。", todas: "全部", ver: "查看", ejemplo: "示例对话", ficticio: "名字和数据均为示例。", cerrar: "关闭", tu: "你", pronto: "即将推出" },
  ideas: [
    ["确认明天的预约", "好了：我给明天有预约的 6 位客人发了消息。已有 4 位确认，另外 2 位回复后我会告诉你。"],
    ["周五我哪些时间有空？", "周五你在 10:00–12:00 和 16:00–18:00 有空。要我把这些时间提供给来问的客人吗？"],
    ["把 Ana 的预约改到周四 5 点", "完成：Ana 改到了周四 17:00，我已经在 WhatsApp 上把确认发给她了。"],
    ["整理本月的预约报告", "好了：共 112 个预约、9 个取消，周二最忙。报告放在你的办公室里等你查看。"],
    ["有人问价格就回复", "好的：我会按你的价格表回复，答不上来的问题会转给你。"],
    ["我有哪些消息还没回？", "三条：两条问营业时间，一条想改预约。回复已经准备好，要发送吗？"],
    ["晚上用我们的营业时间回复", "好了：晚上 20:00 以后来消息的人，会收到你的营业时间和预约选项。"],
    ["总结今天的重点", "今天：一张发票待付，两位客人发邮件要预约，一家供应商确认了你的订单。"],
    ["哪些客人三个月没来了？", "我找到了 14 位客人，并为每人准备了一条消息。发送前要一起看看吗？"],
    ["请今天的客人留评价", "我给今天的 5 位客人准备了一条简短消息，附上你的评价链接。要发送吗？"],
    ["联系爽约的客人", "我联系了 Luis 改期，他说周一可以。要帮他预约吗？"],
    ["我的新评价说了什么？", "有 3 条：两条 5 星，一条 3 星提到等待时间。我为每条都拟了回复。"],
    ["总结这份合同", "重点：合同 3 月到期，续约需提前 30 天通知。"],
    ["给我的客人写一份通知", "我在你的办公室里放了一份草稿。看看是否需要调整语气。"],
    ["把这些数据整理成表格", "好了：表格包含姓名、电话和日期，复制后粘贴到你的表格里就行。"],
    ["今天哪些邮件需要回复？", "四封：两封来自客人，一封来自供应商，一封来自你的会计。回复已准备好，等你查看。"],
    ["我这周卖了多少？", "本周：37 个订单，共 $18,400。卖得最好的是基础套装。"],
    ["联系问过但没买的人", "我找到本周问过但没下单的 6 个人，并为每人准备了一条消息。"],
    ["在 WhatsApp 上回答配送问题", "好的：我会按你的配送时间和费用回复，不知道的会转给你。"],
    ["有新订单就告诉我", "好了：每有订单发到你的邮箱，我都会告诉你客人姓名和金额。"],
    ["这周哪些发票到期？", "两张：电费周三到期，耗材供应商的周五到期。"],
    ["总结我本月的发票", "你本月收到 18 张发票，共 $42,300。我把按供应商分类的明细做成了表格。"],
    ["提醒客人付款", "我准备了一封礼貌的邮件，写明日期和待付金额。要发送吗？"],
    ["回答有哪些付款方式", "好了：有人问时，我会回复你的付款方式：现金、转账和刷卡。"],
    ["找包装材料供应商", "我找到 5 个选择，附上价格和交货时间，并做了一张对比表。"],
    ["向 3 家供应商询价", "我给每家准备了一封邮件，询问价格和交货时间。要发送吗？"],
    ["把我的价格和同行比较", "我看了附近 4 家店：价格在 $590 到 $990 之间，你在中间。"],
    ["告诉客人新品到了", "我给你的常客准备了一条简短消息。发送前要看一下吗？"],
  ],
};

const POR_IDIOMA: Record<string, Textos> = { es: ES, en: EN, pt: PT, fr: FR, de: DE, it: IT, zh: ZH };

export type Idea = { id: string; caso: IdCaso; agente: IdAgente; pronto?: true; pide: string; responde: string };

/** Las ideas del idioma pedido; en «Todas» se intercalan los tipos (una de cada uno, y así). */
export function ideasDe(idioma: string): { ui: Ui; ideas: Idea[] } {
  const T = POR_IDIOMA[idioma] ?? EN;
  const ideas = IDEAS.map((x, k) => ({ ...x, pide: T.ideas[k][0], responde: T.ideas[k][1] }));
  const casos = [...new Set(ideas.map((x) => x.caso))];
  const porCaso = casos.map((c) => ideas.filter((x) => x.caso === c));
  const mezcladas: Idea[] = [];
  for (let i = 0; i < Math.max(...porCaso.map((l) => l.length)); i++) for (const l of porCaso) if (l[i]) mezcladas.push(l[i]);
  // Las que vienen muy pronto, al final (el orden de lo demás no cambia)
  mezcladas.sort((a, b) => Number(!!a.pronto) - Number(!!b.pronto));
  return { ui: T.ui, ideas: mezcladas };
}
