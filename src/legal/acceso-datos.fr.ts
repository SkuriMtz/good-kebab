/**
 * Traducción (fr) de src/legal/acceso-datos.ts. Vale el español: si cambia, cambia esta también.
 */
export const TEXTO = `# POLITIQUE D'ACCÈS AUX COMPTES ET SERVICES TIERS
## ATENDEL

**Dernière mise à jour : 18 décembre 2026**

### 1. Objet et champ d'application

La présente Politique d'accès aux comptes et services tiers (ci-après, la « Politique ») a pour objet d'informer les utilisateurs des conditions dans lesquelles Atendel accède, consulte, traite et, le cas échéant, effectue certaines actions dans les comptes et plateformes externes que l'utilisateur décide de lier à ses services.

Pour fournir ses fonctionnalités, Atendel peut avoir besoin d'un accès autorisé à des services tiers, tels que des comptes de messagerie, des agendas numériques, WhatsApp Business et d'autres applications compatibles.

La présente Politique décrit l'étendue de ces accès, le traitement des informations obtenues, les mesures de sécurité mises en place et les droits dont dispose l'utilisateur.

La présente Politique complète l'Avis de confidentialité intégral, les Conditions générales et la Politique d'intelligence artificielle d'Atendel. En cas de contradiction entre ces documents, les dispositions de l'Avis de confidentialité intégral prévaudront, sans préjudice des dispositions légales applicables.

### 2. Autorisation et liaison des comptes

L'accès d'Atendel aux comptes et services tiers est soumis à l'autorisation expresse de l'utilisateur et régi par les principes suivants :

- **Liaison volontaire :** Atendel accède uniquement aux comptes que l'utilisateur décide lui-même de connecter au moyen des mécanismes d'authentification officiels de chaque fournisseur, comme Google ou Microsoft.
- **Protection des identifiants :** Atendel ne demande, ne collecte ni ne conserve les mots de passe des comptes externes de l'utilisateur. L'authentification s'effectue au moyen des mécanismes d'autorisation fournis par les services concernés.
- **Autorisations spécifiques :** l'accès se limite aux autorisations que l'utilisateur accorde lors de la liaison et à celles strictement nécessaires pour fournir les fonctionnalités qu'il a activées.
- **Transparence :** avant d'accorder l'accès, le fournisseur concerné informe l'utilisateur des autorisations demandées, conformément à ses propres conditions et politiques.
- **Révocation de l'accès :** l'utilisateur peut déconnecter ses comptes à tout moment depuis le tableau de bord d'Atendel ou depuis les paramètres du service concerné. Une fois la déconnexion effectuée, Atendel cessera d'utiliser les autorisations associées et, lorsque le fournisseur le permet, révoquera les autorisations accordées et supprimera les identifiants d'autorisation conservés.

La disponibilité et l'étendue des mécanismes d'autorisation et de révocation peuvent dépendre des caractéristiques techniques de chaque fournisseur externe.

### 3. Utilisation et traitement des informations

Les informations obtenues au moyen des comptes liés seront utilisées exclusivement pour fournir les fonctionnalités demandées ou configurées par l'utilisateur.

Parmi les opérations qu'Atendel peut effectuer figurent :

- Consulter et organiser les e-mails liés aux fonctions activées.
- Consulter les événements, les disponibilités et les engagements enregistrés dans les agendas.
- Préparer des réponses, des communications et des brouillons.
- Créer, modifier ou reprogrammer des événements et des rendez-vous.
- Effectuer d'autres opérations compatibles avec les autorisations accordées par l'utilisateur.

L'exécution de ces opérations sera soumise aux autorisations accordées, aux instructions de l'utilisateur et aux règles d'automatisation qu'il a configurées dans la section « Ce qu'il fait seul ».

**Autorisation des actions :** Atendel respectera les niveaux d'autonomie définis par l'utilisateur. Les opérations impliquant des mouvements d'argent, des engagements financiers ou toute action qui n'est pas expressément prévue par les règles d'automatisation configurées nécessiteront l'approbation préalable de l'utilisateur.

Atendel n'utilisera pas les informations obtenues au moyen des comptes liés à des fins publicitaires, ne les commercialisera pas et ne les partagera pas avec des tiers afin que ceux-ci mènent des activités de prospection commerciale ou contactent l'utilisateur ou ses clients.

Pour ne pas avertir l'utilisateur d'e-mails sans rapport avec son entreprise, une intelligence artificielle sans outils vérifie si un e-mail important est personnel. Les expéditeurs que l'utilisateur marque comme personnels ou professionnels sont enregistrés pour respecter son choix, et l'utilisateur peut les modifier à tout moment.

### 4. Sécurité et confidentialité des informations

Atendel met en œuvre des mesures techniques et organisationnelles destinées à protéger la confidentialité, l'intégrité et la disponibilité des informations obtenues au moyen des comptes liés.

Parmi les mesures de sécurité mises en place figurent les suivantes :

**4.1. Séparation et isolement des données**

Les informations de chaque utilisateur et de chaque entreprise sont maintenues séparées au moyen de mécanismes de contrôle d'accès au niveau de la base de données. Ces mécanismes sont conçus pour empêcher des utilisateurs non autorisés de consulter ou d'accéder à des informations appartenant à d'autres comptes.

**4.2. Chiffrement des identifiants d'autorisation**

Les jetons et identifiants d'autorisation utilisés pour connecter des services externes sont conservés chiffrés au moyen de l'algorithme AES-256-GCM. Leur utilisation est réservée aux composants autorisés de l'infrastructure d'Atendel.

**4.3. Protection des communications**

Les communications entre l'appareil de l'utilisateur, les systèmes d'Atendel et les fournisseurs externes sont protégées par des protocoles de chiffrement en transit, notamment HTTPS.

**4.4. Accès interne restreint**

L'accès du personnel d'Atendel aux informations des comptes liés est restreint. Cet accès ne peut avoir lieu que lorsqu'il est nécessaire et dûment justifié, par exemple :

- Lorsque l'utilisateur l'autorise pour bénéficier d'une assistance technique.
- Lorsqu'il est nécessaire d'enquêter sur des incidents de sécurité ou d'y répondre.
- Lorsqu'il existe une obligation légale ou une demande valable d'une autorité compétente.

Dans tous les cas, l'accès doit se limiter aux informations strictement nécessaires à la finalité concernée.

**4.5. Minimisation des données techniques**

Atendel applique des critères de minimisation dans le traitement des données techniques. Pour la connexion des comptes, il conserve uniquement une représentation hachée de l'adresse IP, lorsque cela est nécessaire à ses opérations de sécurité, sans conserver l'adresse IP d'origine dans cet enregistrement.

### 5. Traitement au moyen de l'intelligence artificielle

Pour fournir certaines fonctionnalités, Atendel utilise des services d'intelligence artificielle de tiers, notamment ceux fournis par Anthropic.

Lorsqu'une tâche nécessite un traitement par intelligence artificielle, Atendel transmet uniquement le contenu et les informations nécessaires à l'exécution de cette tâche.

Le traitement de ces informations par le fournisseur externe est soumis à ses conditions contractuelles et politiques de confidentialité applicables. En particulier, Atendel utilise les conditions professionnelles correspondantes d'Anthropic, en vertu desquelles les données envoyées au moyen de ces services ne sont pas utilisées pour entraîner ses modèles généraux, conformément aux conditions applicables.

En outre, Atendel n'utilise pas le contenu des comptes liés pour entraîner ses propres modèles généraux d'intelligence artificielle.

### 6. Utilisation des données des services Google

Lorsqu'Atendel accède à des informations au moyen des API de Google, leur collecte, leur utilisation, leur conservation et leur transfert sont effectués conformément au Règlement sur les données utilisateur des services d'API Google, y compris ses exigences d'utilisation limitée (Limited Use).

Vous pouvez consulter ce règlement au lien suivant : [Règlement sur les données utilisateur des services d'API Google](https://developers.google.com/terms/api-services-user-data-policy).

Atendel limite l'utilisation des données obtenues au moyen des API de Google aux finalités nécessaires pour fournir et améliorer les fonctionnalités demandées par l'utilisateur, conformément aux autorisations accordées et aux conditions fixées par Google.

### 7. Conservation et suppression des informations

Les informations obtenues au moyen des comptes liés seront conservées pendant les durées prévues dans l'Avis de confidentialité intégral d'Atendel et uniquement tant qu'elles sont nécessaires aux finalités pour lesquelles elles ont été collectées, sauf obligation légale imposant une durée de conservation différente.

Si l'utilisateur déconnecte un compte :

- Atendel cessera d'utiliser les autorisations associées à ce compte.
- Les jetons et identifiants d'autorisation conservés seront supprimés selon la procédure technique correspondante.
- Les informations obtenues auparavant seront conservées ou supprimées selon les délais et critères prévus dans l'Avis de confidentialité intégral.

En cas de suppression du compte de l'utilisateur sur Atendel, les données personnelles et les autres informations associées seront supprimées selon les procédures et délais prévus dans cet Avis, sans préjudice des obligations légales de conservation applicables.

Les marques d'expéditeurs (personnel ou professionnel) sont conservées tant que le compte est actif et supprimées avec lui.

### 8. Droits et demandes de l'utilisateur

L'utilisateur peut exercer les droits d'accès, de rectification, d'annulation et d'opposition concernant ses données personnelles, ainsi que les autres droits que lui reconnaît la législation applicable, selon la procédure prévue dans l'Avis de confidentialité intégral d'Atendel.

Il peut également demander des informations sur les comptes liés, l'étendue des autorisations accordées et les procédures permettant de révoquer ces accès.

Pour toute question, demande ou précision relative à la présente Politique, l'utilisateur peut écrire à l'adresse e-mail suivante : infoatendel@gmail.com

### 9. Modifications et mises à jour

Atendel se réserve le droit de modifier ou de mettre à jour la présente Politique lorsque cela est nécessaire pour refléter des changements dans ses fonctionnalités, ses processus opérationnels, ses mesures de sécurité, ses fournisseurs technologiques ou les dispositions légales applicables.

Toute modification sera publiée sur le site web ou dans le centre de confidentialité d'Atendel, avec la date de sa dernière mise à jour.

Lorsque les modifications sont substantielles et affectent de manière importante les conditions d'accès ou de traitement des informations, Atendel en informera les utilisateurs par les canaux de communication disponibles, notamment le tableau de bord de l'utilisateur ou l'adresse e-mail enregistrée, avant leur entrée en vigueur le cas échéant.

L'utilisation continue des services d'Atendel sera soumise aux conditions de la Politique en vigueur, sans préjudice des droits dont dispose l'utilisateur en vertu de la législation applicable.
`;
