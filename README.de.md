<img src="plugin/.claude-plugin/icon.png" alt="" width="96" align="right">

# progress-bar

[English](README.md) · **Deutsch**

Eine Mod für Claude Code, die einen grünen Fortschrittsbalken über dem
Eingabefeld zeigt, während Claude arbeitet:

<img src="assets/preview-de.png" alt="Grüner Fortschrittsbalken über dem Eingabefeld: 50% (3/5) · Code durchsehen · Running nproc" width="640">

- Hinter dem Balken stehen die Prozent, die erledigten und alle Schritte, der
  aktuelle Schritt und der Text, den Claudes Statuszeile gerade zeigt
  (z. B. „Running nproc“).
- Nach Claudes Antwort bleibt der Balken mit dem Endstand stehen, bis du die
  nächste Nachricht schickst.
- Auf schmalen Bildschirmen wird der Balken kürzer (8 bis 24 Zeichen) und der
  Text gekürzt, damit die Zeile nicht umbricht.

## Woher der Fortschritt kommt

In dieser Reihenfolge:

1. **Claudes Plan.** Die Mod gibt Claude ein eigenes Werkzeug
   (`mcp__progress-bar__progress`). Bei Arbeit mit 3 oder mehr Schritten meldet
   Claude damit zuerst den Plan (`{"plan": [...]}`) und dann jeden erledigten
   Schritt (`{"done": "<Schritt>"}`). Ein unbekannter Schritt wird abgelehnt,
   gleichnamige Schritte werden einzeln abgehakt. Endet Claudes Arbeit normal,
   gelten alle Schritte des Plans als erledigt.
2. **Claudes Aufgabenliste** (TaskCreate / TaskUpdate / TodoWrite), nur wenn
   es keinen Plan gibt.
3. **Eine Schätzung.** Ohne Plan und Liste füllt sich der Balken mit jedem
   Schritt (je 15 % des Rests, höchstens 95 %), ohne Prozentzahl.

Die Antwort nach dem letzten Schritt zählt als eigener Schritt: 100 % erst,
wenn Claude wirklich fertig ist. Hältst du Claude an oder tritt ein Fehler auf,
bleibt der Balken beim erreichten Stand stehen und sagt das. Jede neue Nachricht
startet mit einem leeren Balken, außer du schickst sie, während Claude noch
arbeitet. Ein unfertiger Plan (etwa nachdem du Claude angehalten hast) bleibt
stehen, damit Claude ihn fortsetzen kann; fasst Claude ihn in der nächsten
Antwort nicht an, verschwindet er. Subagenten zählen nicht mit: ihre Schritte,
Aufgaben und ihr Ende ändern den Balken nicht.

## Sprache

Die Beschriftungen des Balkens gibt es in acht Sprachen:

| Sprache | Arbeitet | Fertig | Pausiert | Abgebrochen | Fehler |
|---|---|---|---|---|---|
| English | Working… | Done | Paused | Stopped | Error |
| Deutsch | Arbeite… | Fertig | Pausiert | Abgebrochen | Fehler |
| Français | En cours… | Terminé | En pause | Interrompu | Erreur |
| Español | Trabajando… | Listo | En pausa | Cancelado | Error |
| Italiano | In corso… | Fatto | In pausa | Interrotto | Errore |
| Nederlands | Bezig… | Klaar | Gepauzeerd | Afgebroken | Fout |
| Português | Trabalhando… | Concluído | Pausado | Interrompido | Erro |
| Polski | Pracuję… | Gotowe | Wstrzymano | Przerwano | Błąd |

Die Sprache wird einmal beim Start gelesen. Danach liest die Mod nichts mehr
selbst: Änderst du deine Einstellungen, liest Claude Code sie neu ein, und die
Mod übernimmt die neue Sprache sofort, ohne Neustart. Es gilt die erste Angabe,
die eine bekannte Sprache nennt:

1. `PROGRESS_BAR_LANGUAGE` (ein Code wie `de`, `fr` oder `pt-BR`) unter `env`
   in deinen Claude-Code-Einstellungen, z. B. `~/.claude/settings.json` (in der
   Shell gesetzt, wird sie nicht gelesen):

   ```json
   { "env": { "PROGRESS_BAR_LANGUAGE": "de" } }
   ```

2. Claude Codes Einstellung `language` (`german`, `Deutsch`, `fr`, …).
3. Die Systemsprache (`LC_ALL`, `LC_MESSAGES`, `LANG`, z. B. `de_DE.UTF-8`);
   stehen diese unter `env` in den Einstellungen, gehen sie vor die des Systems
   und folgen Änderungen ebenfalls sofort.
4. Sonst Englisch.

Deine Sprache fehlt? Schlag sie auf GitHub vor (Issue oder Pull Request). In
`plugin/hooks/register.tsx` sind es zwei Zeilen: die Beschriftungen in `TEXT`
und in `NAMES` die Namen, unter denen Claude Codes Einstellung `language` sie
nennen kann.

## Installation

Im Terminal, am Eingabefeld von Claude Code:

```
/plugin install progress-bar --marketplace NI3IRU/progress-bar
```

Aus einer Shell:

```
claude plugin install progress-bar --marketplace NI3IRU/progress-bar
```

In der Desktop-App: **+** neben dem Eingabefeld → **Plugins** → **Add marketplace**
mit `NI3IRU/progress-bar`, dann **Add plugin**.

## Entwicklung

Die Mod liegt in `plugin/`, die Tests in `tests/`, so kopiert eine Installation
nur, was die Mod braucht. Die Tests laufen mit:

```
./scripts/test.sh
```

Die Typdefinitionen für `claude-code` schreibt Claude Code selbst nach
`plugin/.claude-plugin/types/`, sobald es die Mod beim Entwickeln lädt.
Damit dein Editor sie findet, lege in `plugin/` eine `tsconfig.json` an:

```json
{ "extends": "./.claude-plugin/types/tsconfig.json" }
```

git ignoriert beide.

## Lizenz

MIT, siehe [LICENSE](LICENSE). Änderungen pro Version: [CHANGELOG.md](CHANGELOG.md).
