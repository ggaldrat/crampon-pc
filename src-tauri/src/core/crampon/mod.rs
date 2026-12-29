//! Crampon : règles de choix du modèle, signées par la veille de Crampon
//! (veille/sign_rules.sh, même clé que l'appli téléphone). L'appli fait
//! confiance à la signature, pas au serveur : n'importe quel miroir peut servir
//! le fichier. Une copie signée est livrée avec l'appli ; une copie en ligne
//! n'est retenue que si sa signature est bonne et plus récente.

use ed25519_dalek::{Signature, Verifier, VerifyingKey};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::time::Duration;

/// Clé publique de rules-signing-ed25519.pem (créée le 5 nov. 2026), la même
/// que src/services/deviceRules/signature.ts de l'appli téléphone.
pub const RULES_PUBLIC_KEY: &str =
    "8cb844bd07a44aabf245a5f617c5369fb1480b35e4a573bce9c737e57b4894c0";

pub const RULES_URLS: &[&str] = &["https://crampon.blandy-studio.com/rules/rules.pc.v1.json"];

const BUNDLED_RULES: &str = include_str!("rules.pc.v1.json");
const BUNDLED_SIG: &str = include_str!("rules.pc.v1.json.sig");

#[derive(Deserialize)]
struct RulesSignature {
    sha256: String,
    #[serde(rename = "signedAt")]
    signed_at: String,
    signature: String,
}

/// L'heure de signature si `text` est exactement le fichier signé, sinon None.
pub fn verify_rules(text: &str, sig_json: &str, public_key_hex: &str) -> Option<String> {
    let sig: RulesSignature = serde_json::from_str(sig_json).ok()?;
    let digest = hex::encode(Sha256::digest(text.as_bytes()));
    if digest != sig.sha256.to_lowercase() {
        return None;
    }
    let key: [u8; 32] = hex::decode(public_key_hex).ok()?.try_into().ok()?;
    let key = VerifyingKey::from_bytes(&key).ok()?;
    let raw: [u8; 64] = hex::decode(&sig.signature).ok()?.try_into().ok()?;
    let message = format!("crampon-rules-v1\n{}\n{}", sig.sha256, sig.signed_at);
    key.verify(message.as_bytes(), &Signature::from_bytes(&raw))
        .ok()
        .map(|_| sig.signed_at)
}

/// Garde la plus récente des copies dont la signature est bonne. Les heures
/// sont en ISO-8601 UTC (« Z ») : l'ordre des chaînes est celui du temps.
pub fn pick_rules(bundled: (String, String), fetched: Vec<(String, String)>) -> String {
    let mut best: Option<(String, String)> = None;
    for (text, sig) in std::iter::once(bundled).chain(fetched) {
        if let Some(at) = verify_rules(&text, &sig, RULES_PUBLIC_KEY) {
            if best.as_ref().map_or(true, |(b, _)| at > *b) {
                best = Some((at, text));
            }
        }
    }
    best.map(|(_, t)| t).unwrap_or_default()
}

async fn fetch_one(client: &reqwest::Client, url: &str) -> Option<(String, String)> {
    let text = client.get(url).send().await.ok()?.error_for_status().ok()?.text().await.ok()?;
    let sig = client
        .get(format!("{url}.sig"))
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?
        .text()
        .await
        .ok()?;
    Some((text, sig))
}

/// Les règles à appliquer (texte JSON). Sans réseau, la copie livrée.
#[tauri::command]
pub async fn crampon_rules() -> Result<String, String> {
    let mut fetched = Vec::new();
    if let Ok(client) = reqwest::Client::builder().timeout(Duration::from_secs(10)).build() {
        for url in RULES_URLS {
            if let Some(copy) = fetch_one(&client, url).await {
                fetched.push(copy);
            }
        }
    }
    let text = pick_rules((BUNDLED_RULES.to_string(), BUNDLED_SIG.to_string()), fetched);
    if text.is_empty() {
        Err("no rules with a valid signature".into())
    } else {
        Ok(text)
    }
}

/// Valeur `Metered` de NetworkManager (« u 4 ») : Some(true) si la connexion est
/// facturée au volume (1 oui, 3 sans doute), Some(false) si non (2, 4), None si
/// on ne sait pas (0, ou pas de réponse).
pub fn parse_metered(out: &str) -> Option<bool> {
    match out.trim().strip_prefix("u ")?.trim() {
        "1" | "3" => Some(true),
        "2" | "4" => Some(false),
        _ => None,
    }
}

/// Connexion facturée ? (remplacement automatique du modèle, crampon-commun
/// update.ts : le téléchargement attend une connexion non facturée). Demandé à
/// NetworkManager par busctl ; sans NetworkManager : None (non facturée).
#[tauri::command]
pub async fn crampon_metered() -> Option<bool> {
    let out = tokio::process::Command::new("busctl")
        .args([
            "--system",
            "get-property",
            "org.freedesktop.NetworkManager",
            "/org/freedesktop/NetworkManager",
            "org.freedesktop.NetworkManager",
            "Metered",
        ])
        .output()
        .await
        .ok()?;
    if !out.status.success() {
        return None;
    }
    parse_metered(&String::from_utf8_lossy(&out.stdout))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn metered_values_of_network_manager() {
        assert_eq!(parse_metered("u 1\n"), Some(true));
        assert_eq!(parse_metered("u 3"), Some(true));
        assert_eq!(parse_metered("u 2"), Some(false));
        assert_eq!(parse_metered("u 4\n"), Some(false));
        assert_eq!(parse_metered("u 0"), None);
        assert_eq!(parse_metered(""), None);
    }

    #[test]
    fn bundled_rules_are_signed() {
        assert!(verify_rules(BUNDLED_RULES, BUNDLED_SIG, RULES_PUBLIC_KEY).is_some());
    }

    #[test]
    fn a_changed_byte_breaks_the_signature() {
        let forged = BUNDLED_RULES.replace("3.5", "0.5");
        assert!(verify_rules(&forged, BUNDLED_SIG, RULES_PUBLIC_KEY).is_none());
    }

    #[test]
    fn a_forged_signature_is_refused() {
        let sig = BUNDLED_SIG.replace("\"signedAt\": \"2", "\"signedAt\": \"3");
        assert!(verify_rules(BUNDLED_RULES, &sig, RULES_PUBLIC_KEY).is_none());
    }

    #[test]
    fn an_unsigned_copy_never_replaces_the_bundled_one() {
        let bundled = (BUNDLED_RULES.to_string(), BUNDLED_SIG.to_string());
        let bad = ("{}".to_string(), BUNDLED_SIG.to_string());
        assert_eq!(pick_rules(bundled, vec![bad]), BUNDLED_RULES);
    }
}
