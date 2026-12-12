# MAJAKKA — World Loop v1.0 ja aiempien järjestelmien inventaario

**Päivitetty:** 2026-12-12
**Tila:** Toteutettu `world/`-pilottiin (paikallinen, yhden laitteen tallennus). Kaikki uudet numerot ovat **pelitestausehdotuksia**, eivät omistajan lukitsemaa balanssia.

## Omistajan visio (2026-12-12)

Koko maailman GPS-peli, joka yhdistää Ingressin tyyppisen todellisten kohteiden verkoston, Jurassic World Aliven tyyppiset taitoa vaativat kohtaamiset ja Pokémon GO:n tyyppisen keräilyn sekä RPG-kehityksen. Mekaniikat ja ulkoasu ovat Majakan omia; mitään ei kopioida.

## Mitä World Loop v1.0 lisää

| Osa | Toteutus | Tiedosto |
|---|---|---|
| Landmark-Nodet | 8 oikeaa OSM-maamerkkiä (`pilot-sites.js`) pelattavina etänä Tampereella ja Nokialla. Ei kävelykohde- eikä saavutettavuusväite. | `world/game/landmarks.json` |
| Herätys | 2 Lumen (Gate 1 `node_attune_lumen`), pysyvä, ei päivittäistä ylläpitoa | `world/game/progress.mjs` |
| Linkit ja kentät | 2 Lumen (`weave_lumen`), kantama 3 km + Weaving, linkit eivät saa risteytyä, kolme linkkiä sulkee kentän (`game-rules/field.mjs`, PR-03:sta) | `progress.mjs`, `game-rules/field.mjs`, `game-rules/identity.mjs` |
| Jaettu Kaiku-ekologia | Esiintymät johdetaan vain maailmaversiosta, n. 220 m karttaruudusta ja 20 min UTC-ikkunasta. Sama kaikille pelaajille (Shared Ecology v0.1). Veilmoth yleistyy paikallisena yönä. | `world/game/ecology.mjs` |
| Kohtaaminen | Alkuperäinen "Resonance tuning" -ajoitusminipeli: 3 kierrosta, 2 osumaa sitoo. Ikkunan koko harvinaisuuden ja Trackingin mukaan, nopeus lajin ketteryyden mukaan. Jokainen esiintymä kerran per pelaaja. | `world/game/encounter.mjs` |
| Etä- ja lähipelaaminen | GPS:llä 80 m sisällä kohtaaminen on ilmainen. Etäkuuntelu kuluttaa latauksen (5, +1 / 2 h, Veilcraft +1). | `progress.mjs` |
| Lajit | Flintail (hyväksytty identiteetti, prototyyppitaide Godot v0.2 -haarasta), Mosswake ja Veilmoth (nimet Talent-suunnitelmasta, ulkoasu ja arvot alustavia) | `world/game/species.mjs` |
| RPG | Pelaajan XP ja taso, luokaton Talent Web (Tracking, Bonding, Weaving, Veilcraft, 3 tasoa, ilmainen reset pilotissa), Kaikun taso, Companion saa osan XP:stä, Guardianit Nodeille (+1 Lumen kanavointiin, katto 3, rullaava ansaintakatto pätee), vapautus → essence → Form II -evoluutio | `progress.mjs`, `config.mjs` |
| Ensimmäinen minuutti | Intro, tehtäväketju (herätä, kohtaa, linkitä, sulje kenttä, talentti, Guardian), toastit, tasonnousu | `world/index.html`, `world/app.mjs` |
| Ääni ja haptiikka | v0.9 `field-feedback.js` siirretty ES-moduuliksi, oletuksena äänet pois | `world/game/feedback.mjs` |
| Tallennus | Profiili schema 2; schema 1 -tallennukset siirtyvät automaattisesti ilman lompakon tai muistiinpanojen menetystä | `world/player.mjs` |

Ensimmäinen sessio: aloitus 8 L → kolme herätystä (6) → linkki (2) → kanavointi (+4) → kaksi linkkiä → kenttä. Pelaaja on silloin tasolla 3–4.

## Inventaario: mistä mitä otettiin

| Lähde | Hyvä osa | Tila |
|---|---|---|
| Vanha PWA v0.2–v0.11 (juuri) | `walk-energy.js` kävely-Lumen | Jo käytössä world/:ssa |
| | `field-feedback.js` D-molli-pentatoniset äänet, haptiikka | **Siirretty** |
| | `pilot-sites.js` lähteistetyt maamerkit | **Siirretty** Nodeiksi |
| | `field-metrics.js` sijainniton pelitestipäiväkirja | Seuraava: palaute- ja retentiomittari |
| | `rift-core.js` / `map-hud-v0.3.js` häiriökokeilu | Korvautuu PR-04 Interferencellä (alla) |
| | `lumen-core.js` henkilökohtaiset Lumen-jyvät | Seuraava: automaattinen lähikeruu (Shared Ecology §Lumen) |
| | `aerial-links.js` kaarevat linkit, `scene-geometry.js` | Seuraava visuaalinen kerros linkeille |
| | `living-core.js`, `atlas-core.js` vanhat fiktiiviset Echo-verkot | Ei siirretty: ristiriidassa "ei fiktiivisiä POI:ta" -linjauksen kanssa |
| Gate 1 PR #2–#4 | `geo`, `wallet`, `balance-config` | Jo mainissa |
| | `field.mjs`, `identity.mjs` kentät ja kanoniset ID:t | **Siirretty** |
| | `graph.mjs`, `relay.mjs`, `research.mjs`, `node.mjs` (linkkityö, relay-kantama, tutkimus) | Seuraava: palvelinpuolen jaettu verkko |
| | `events.mjs`, `interference.mjs` häiriötapahtumat ja 4 vastausta | Seuraava: alueelliset tapahtumat |
| Gate 2 PR #5–#8 | `catalog-policy.mjs` | Jo mainissa |
| | The Missing Beat -tutkimustapaus (3 roolia) | Seuraava: tarina- ja tutkimustehtävät kenttien päälle |
| Godot PR #9–#16 | Flintail-taide (kortti, kartta-sprite, reaktio) | **Siirretty** `world/game/assets/flintail/` |
| | Vapaa kamera, terävä vektorikartta (v0.5.1–v0.6.1) | MapLibre world/:ssa ratkaisee saman; natiivi käärepakkaus myöhemmin (TWA tai Capacitor) |
| Talent Architecture v0.1 | 4 suuntaa, luokaton, reset, Companion + Guardianit, ei kauppaa | **Siirretty** pienennettynä (3 tasoa / suunta, 24 solmun verkko myöhemmin) |
| Shared Ecology v0.1 | Sama ekologia kaikille, esiintymä kerran per pelaaja | **Siirretty** paikalliseen deterministiseen generaattoriin; palvelin allekirjoittaa myöhemmin |
| Cloudflare Worker + D1 (`backend/`) | Jaetun maailman pohja | Seuraava iso vaihe |

Mitään ei ole poistettu tai arkistoitu. Vanha PWA ja avoimet PR:t jäävät ennalleen, kunnes omistaja päättää niistä.

## Rajoitukset

- Nodet, linkit, kentät ja Guardianit ovat **henkilökohtaisia** tällä laitteella. Kaiku-esiintymät ovat samat kaikille, mutta jaettu Node-verkko tarvitsee palvelimen.
- Vain 8 landmark-Nodea ja yksi tarkistettu kävelykohde. Maailmanlaajuinen Atlas Factory (Overture Places + OSM eräajona alueittaisiksi paketeiksi) on seuraava edellytys laajennukselle.
- Kaiku-esiintymien paikkoja ei tarkisteta vesialueita tai yksityisalueita vasten. Siksi kaikki kohtaamiset ovat pelattavissa etänä, eikä peli ohjaa paikan päälle.
- Mosswakella ja Veilmothilla ei ole vielä taidetta (kuvakepallo).
- Pelitesti oikealla Android-laitteella puuttuu; CI ajaa Chromiumia SwiftShaderilla.
