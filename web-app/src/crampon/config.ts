import { cramponSystemPrompt } from '@crampon/commun'
/**
 * Crampon : ce qui est retiré de Jan (liste validée par Guillaume le 21/12/2026).
 *
 * Les fonctions sont coupées ici et aux quelques endroits qui lisent ces
 * constantes, plutôt que supprimées du code, pour pouvoir reprendre les
 * corrections de Jan sans conflits.
 */
/** Seul fournisseur gardé : le moteur llama.cpp embarqué. */
export const CRAMPON_PROVIDERS = ['llamacpp', 'llama.cpp'] as const

export const isCramponProvider = (provider: string) =>
  (CRAMPON_PROVIDERS as readonly string[]).includes(provider)

/** Pages des réglages retirées du menu (et inaccessibles par lien). */
export const CRAMPON_REMOVED_SETTINGS: string[] = [
  // Écrites en clair (et non lues dans route) : les tests remplacent souvent
  // '@/constants/routes' par un objet partiel.
  '/settings/assistant',
  '/settings/attachments',
  '/settings/local-api-server',
  '/settings/https-proxy',
  '/settings/web-search',
  '/settings/cowork',
  '/settings/privacy',
  '/settings/extensions',
  '/settings/claude-code',
]

/** Préfixes d'adresses retirées : on renvoie vers l'accueil. */
export const CRAMPON_REMOVED_PATHS: string[] = [
  '/hub',
  '/project',
  '/cowork',
  '/artifacts',
  '/local-api-server',
  '/settings/extensions',
  '/settings/model-providers-remote',
  // Tous les réglages cachés (22/12/2026) : Model et About ouvrent des
  // fenêtres (SidebarLinks), le reste renvoie vers l'accueil.
  '/settings',
  ...CRAMPON_REMOVED_SETTINGS,
]

export const isCramponRemovedPath = (pathname: string) =>
  CRAMPON_REMOVED_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p.endsWith('/') ? p : p + '/')
  )

/** Entrées de la barre latérale retirées. */
export const CRAMPON_REMOVED_NAV = [
  'common:newAgentChat',
  'common:projects.new',
  'common:hub',
  // Maquette v2 : Settings passe en bas (Model, Settings, About), la
  // recherche reste au raccourci clavier.
  'common:search',
  'common:settings',
]

/**
 * Outils intégrés de Jan (recherche web, terminal, fichiers, documents) et
 * consignes qui les accompagnent : coupés. Un petit modèle s'y perd, et leurs
 * descriptions allongent l'invite de plusieurs centaines de tokens. Les outils
 * de Crampon (date, calculatrice, Wikipédia) viendront par MCP, seulement
 * quand la question en a besoin.
 */
export const CRAMPON_BUILTIN_TOOLS = false

/**
 * Menu + du champ de saisie et actions secondaires sous les messages
 * (mémoriser, modifier, supprimer, menu « … », heure, vitesse) : masqués.
 * Restent Copier, Régénérer et Continuer ; la vitesse est dans About.
 */
export const CRAMPON_EXTRA_ACTIONS = false

/** Raisonnement du modèle : toujours désactivé, comme sur le téléphone. */
export const CRAMPON_REASONING = false

/**
 * Consigne de Crampon : celle du code commun (crampon-commun, la même que sur
 * le téléphone), plus la date. Une copie identique est dans
 * extensions/assistant-extension/src/index.ts (un test vérifie l'égalité).
 */
export const CRAMPON_INSTRUCTIONS = `${cramponSystemPrompt('computer')}

Current date: {{current_date}}`
