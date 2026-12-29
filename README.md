# Crampon pour PC Linux

Un assistant IA privé qui tourne entièrement sur votre PC Linux. Crampon choisit le meilleur modèle que la machine peut faire tourner, l'installe, et le remplace de lui-même quand un meilleur est retenu. Sans compte ni nuage : questions et réponses restent sur la machine, sauf les recherches Wikipédia de l'assistant.

**Version actuelle : 0.14 (version de test).** La même appli existe sur Android : voir [ggaldrat/crampon](https://github.com/ggaldrat/crampon).
Téléchargement : **https://crampon.blandy-studio.com/**

```
chmod +x crampon-0.14-linux.AppImage
./crampon-0.14-linux.AppImage
```

PC Linux 64 bits (x86_64), glibc 2.39 ou plus récente (Ubuntu 24.04 par exemple). Les conversations et le modèle sont gardés dans `~/.local/share/Crampon` : passer à une nouvelle version ne les efface pas.

Pendant les essais, Crampon envoie au développeur des données d'usage (vitesse, modèle, erreurs) ainsi que vos questions et ses réponses. N'y écrivez rien de personnel.

## Ce que Crampon change à Jan

Crampon est un fork de [Jan](https://github.com/janhq/jan) (Menlo Research, licence Apache 2.0), allégé et adapté :

- un seul écran de conversation, sans fournisseurs en ligne, hub, projets, assistants, extensions, API locale ni PostHog ;
- le modèle est choisi d'après des règles signées, calculées à partir d'un banc public (gammes petite, moyenne et haute selon la mémoire et la carte graphique) : [crampon.blandy-studio.com/regles/](https://crampon.blandy-studio.com/regles/) ;
- contrôle de vitesse : un modèle dont les 3 dernières réponses écrivent trop lentement (sous 3,5 tokens par seconde) cède la place au suivant de la gamme ;
- remplacement automatique du modèle : téléchargement sur une connexion non facturée seulement, changement quand aucune conversation n'est ouverte, vérification d'une courte réponse, ancien fichier supprimé ;
- outils intégrés : calculatrice, date et heure, Wikipédia ;
- le code partagé avec l'appli Android est dans [ggaldrat/crampon-commun](https://github.com/ggaldrat/crampon-commun) (sous-module `crampon-commun`).

Le code propre à Crampon est surtout dans `web-app/src/crampon/` et `src-tauri/src/core/crampon/`.

## Compilation

Debian 13 ou équivalent, Rust, Node 22 et Yarn. Moteur llama.cpp avec Vulkan et processeur :

```
make install-and-build
yarn download:bin
make build-engine JAN_ENGINE_VARIANT=vulkan
yarn build
```

L'AppImage sort dans `src-tauri/target/release/bundle/appimage/`.

## Licence

Apache 2.0, voir [LICENSE](LICENSE).
