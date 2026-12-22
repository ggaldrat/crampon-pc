/**
 * Crampon : le raisonnement est coupé (enable_thinking=false, le gabarit
 * ajoute « <think></think> »), mais un petit modèle comme LFM3 1.7B écrit
 * parfois quand même un brouillon qu'il ferme par « </think> » avant sa vraie
 * réponse (vu le 21/12/2026). On n'affiche que ce qui suit, comme le gabarit
 * de LFM3 le fait pour l'historique (content.split("</think>")[-1]).
 */
export function dropStrayThinking(text: string): string {
  const end = text.lastIndexOf('</think>')
  if (end < 0) return text
  const open = text.indexOf('<think>')
  if (open >= 0 && open < end) return text
  // Rien après la balise : c'est le brouillon d'avant un appel d'outil (la
  // calculatrice, essai 7, 22/12/2026), on ne l'affiche pas non plus.
  return text.slice(end + '</think>'.length).trim()
}
