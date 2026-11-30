# progress-bar

[English](README.md) · **Deutsch**

Eine Mod für Claude Code, die den Fortschritt von Claudes Aufgabenliste
(TaskCreate / TaskUpdate / TodoWrite) anzeigt:

- **Über dem Eingabefeld:** ein grüner Balken mit Prozent, Anzahl und dem Text,
  den die Arbeitsanzeige gerade zeigt. Nach dem Turn bleibt er mit dem Endstand
  („Fertig“ oder „Pausiert“) stehen, bis zur nächsten Nachricht.

  <img src="assets/preview-de.png" alt="Grüner Fortschrittsbalken über dem Eingabefeld: 50% (3/5) · Code durchsehen · Running nproc" width="640">

  Hinter dem Balken steht der aktuelle Schritt, danach der Text der
  Arbeitsanzeige. Auf schmalen Bildschirmen wird der Balken kürzer (8 bis 24
  Zeichen) und der Text gekürzt, damit die Zeile nicht umbricht.

Woher der Fortschritt kommt, in dieser Reihenfolge:

1. **Claudes Plan:** Die Mod gibt Claude ein eigenes Werkzeug
   (`mcp__progress-bar__progress`). Bei Arbeit mit 3 oder mehr Schritten meldet
   Claude damit zuerst den Plan (`{"plan": [...]}`) und dann jeden erledigten
   Schritt (`{"done": "<Schritt>"}`). Ein unbekannter Schritt wird abgelehnt,
   gleichnamige Schritte werden einzeln abgehakt. Endet Claudes Arbeit normal,
   gelten alle Schritte des Plans als erledigt.
2. **Claudes Aufgabenliste** (TaskCreate / TaskUpdate / TodoWrite), nur wenn
   es keinen Plan gibt.
3. **Schätzung:** Ohne Plan und Liste füllt sich der Balken mit jedem Schritt
   (je 15 % des Rests, höchstens 95 %), ohne Prozentzahl.

Die Antwort nach der letzten Aufgabe zählt als eigener Schritt: 100 % erst,
wenn Claude wirklich fertig ist. Bei Abbruch oder Fehler zeigt der Balken
„Abgebrochen“ bzw. „Fehler“. Jede neue Nachricht startet mit einem leeren Balken,
außer sie kommt mitten in Claudes Arbeit. Ein unfertiger Plan (etwa nach einem
Abbruch) bleibt stehen, damit Claude ihn fortsetzen kann; fasst Claude ihn in
der nächsten Antwort nicht an, verschwindet er. Subagenten zählen nicht mit: ihre
Schritte, Aufgaben und ihr Ende ändern den Balken nicht.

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

Die Sprache wird beim Start und bei jeder neuen Nachricht bestimmt, eine
geänderte Einstellung greift also ohne Neustart. Es gilt die erste Angabe, die
eine bekannte Sprache nennt:

1. `PROGRESS_BAR_LANGUAGE` (ein Code wie `de`, `fr` oder `pt-BR`), zum Beispiel
   in `~/.claude/settings.json`:

   ```json
   { "env": { "PROGRESS_BAR_LANGUAGE": "de" } }
   ```

2. Claude Codes Einstellung `language` (`german`, `Deutsch`, `fr`, …).
3. Die Systemsprache (`LC_ALL`, `LC_MESSAGES`, `LANG`, z. B. `de_DE.UTF-8`).
4. Sonst Englisch.

Deine Sprache fehlt? Schlag sie auf GitHub vor (Issue oder Pull Request): Es ist
eine Zeile in `plugin/hooks/register.tsx`.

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

Die Typdefinitionen für `claude-code` schreibt Claude Code selbst, sobald es
die Mod lädt (zum Beispiel mit `claude --plugin-dir plugin`), nach
`plugin/.claude-plugin/types/`, zusammen mit einer `tsconfig.json`; git
ignoriert beide.

## Lizenz

MIT, siehe [LICENSE](LICENSE).
