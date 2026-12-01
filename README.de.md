<img src="plugin/.claude-plugin/icon.png" alt="" width="96" align="right">

# work-bar

[English](README.md) · **Deutsch**

Eine Mod für Claude Code mit einer Zeile über dem Eingabefeld: einem grünen
Fortschrittsbalken, der zeigt, wie weit Claude mit der Arbeit ist, und einem
Knopf, der deine bisherigen Nachrichten dieser Unterhaltung auflistet.

<img src="assets/work-bar-de.png" alt="Grüner Fortschrittsbalken über dem Eingabefeld: 50% (3/5) · Code durchsehen · Running nproc, rechts der Knopf Eingaben" width="640">

- Hinter dem Balken stehen die Prozent, die erledigten und alle Schritte, der
  aktuelle Schritt und der Text, den Claudes Statuszeile gerade zeigt
  (z. B. „Running nproc“).
- Rechts steht immer **☰ Eingaben**. Der Knopf öffnet neben dem Chat ein
  Fenster mit allen deinen Nachrichten dieser Unterhaltung; ein Klick klappt
  eine auf, zusammen mit Claudes Antwort darauf. `/eingaben` (oder `/prompts`) öffnet
  es ebenfalls.
- Nach Claudes Antwort bleibt der Balken mit dem Endstand stehen, bis du die
  nächste Nachricht schickst. Solange Claude noch nicht gearbeitet hat, steht
  dort nur der Knopf.
- Der Text wird so gekürzt, dass der Knopf immer Platz hat; auf schmalen
  Bildschirmen wird auch der Balken kürzer (8 bis 24 Zeichen).

Früher hieß die Mod **progress-bar**. Hast du die installiert, entferne sie und
installiere stattdessen work-bar (siehe Installation), sonst siehst du zwei Balken.

## Woher der Fortschritt kommt

In dieser Reihenfolge:

1. **Claudes Plan.** Die Mod gibt Claude ein eigenes Werkzeug
   (`mcp__work-bar__progress`). Bei Arbeit mit 3 oder mehr Schritten meldet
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

## Deine Eingaben

Ein Klick auf eine Nachricht klappt sie auf: deine Nachricht, darunter die
**Antwort von Claude**. Gezeigt wird nur Claudes abschließende Antwort auf diese
Nachricht, ohne Zwischenbemerkungen und Werkzeug-Ausgaben. Lange Antworten
zeigen zuerst 15 Zeilen oder 1.500 Zeichen; **Ganze Antwort** klappt den Rest auf. **Kopieren** und
**Antwort kopieren** legen das eine oder andere in die Zwischenablage. (Mit der
Maus markieren lässt sich Text im Fenster nicht: Die App erlaubt das in Fenstern
von Mods nicht.) Solange das Fenster offen ist, aktualisiert es sich nach jeder
Antwort von Claude.

Die Liste stammt aus dem Gesprächsverlauf, den Claude Code ohnehin speichert;
die Mod schreibt keine Dateien und behält nach dem Ende der Sitzung nichts.
Aufgelistet wird nur, was du selbst geschrieben hast: keine Werkzeug-Ergebnisse,
keine Systemhinweise, keine Zusammenfassung nach `/compact`. Nachrichten von vor
einem `/compact` oder `/clear` stehen nicht mehr im Verlauf und fehlen deshalb
auch in der Liste. Nachrichten, die du nach dem Laden der Mod schickst, zeigen
die Uhrzeit.

## Einstellungen

work-bar braucht keine Einstellungen. Willst du etwas ändern, trag es unter
`env` in deine Claude-Code-Einstellungen ein, `~/.claude/settings.json` (unter
Windows `C:\Users\<Name>\.claude\settings.json`); Änderungen greifen ohne
Neustart:

```json
{ "env": { "WORK_BAR_LANGUAGE": "de", "WORK_BAR_PROMPTS": "off" } }
```

- `WORK_BAR_PROMPTS`: `off` blendet den Knopf aus (`/eingaben` geht weiterhin).
- `WORK_BAR_LANGUAGE`: ein Sprachcode wie `de`, `fr` oder `pt-BR`
  (`PROGRESS_BAR_LANGUAGE` aus progress-bar gilt weiter).

## Sprache

Die Beschriftungen gibt es in acht Sprachen:

| Sprache | Arbeitet | Fertig | Pausiert | Abgebrochen | Fehler | Knopf |
|---|---|---|---|---|---|---|
| English | Working… | Done | Paused | Stopped | Error | ☰ Prompts |
| Deutsch | Arbeite… | Fertig | Pausiert | Abgebrochen | Fehler | ☰ Eingaben |
| Français | En cours… | Terminé | En pause | Interrompu | Erreur | ☰ Messages |
| Español | Trabajando… | Listo | En pausa | Cancelado | Error | ☰ Mensajes |
| Italiano | In corso… | Fatto | In pausa | Interrotto | Errore | ☰ Messaggi |
| Nederlands | Bezig… | Klaar | Gepauzeerd | Afgebroken | Fout | ☰ Berichten |
| Português | Trabalhando… | Concluído | Pausado | Interrompido | Erro | ☰ Mensagens |
| Polski | Pracuję… | Gotowe | Wstrzymano | Przerwano | Błąd | ☰ Wiadomości |

Die Sprache wird einmal beim Start gelesen und erneut beim nächsten Schritt,
wann immer Claude Code seine Einstellungen neu einliest; eine Änderung greift
also ohne Neustart. Es gilt die erste Angabe, die eine bekannte Sprache nennt:

1. `WORK_BAR_LANGUAGE` unter `env` in den Einstellungen (in der Shell gesetzt,
   wird sie nicht gelesen).
2. Claude Codes Einstellung `language` (`german`, `Deutsch`, `fr`, …).
3. Die Systemsprache (`LC_ALL`, `LC_MESSAGES`, `LANG`, z. B. `de_DE.UTF-8`);
   stehen diese unter `env` in den Einstellungen, gehen sie vor die des Systems.
4. Sonst Englisch.

Deine Sprache fehlt? Schlag sie auf GitHub vor (Issue oder Pull Request). In
`plugin/hooks/register.tsx` sind es zwei Einträge: die Beschriftungen in `TEXT`
und in `NAMES` die Namen, unter denen Claude Codes Einstellung `language` sie
nennen kann.

## Installation

Im Terminal, am Eingabefeld von Claude Code:

```
/plugin install work-bar --marketplace NI3IRU/work-bar
```

Aus einer Shell:

```
claude plugin install work-bar --marketplace NI3IRU/work-bar
```

In der Desktop-App: **+** neben dem Eingabefeld → **Plugins** → **Add marketplace**
mit `NI3IRU/work-bar`, dann **Add plugin**.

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
