# 📒 Noten-Tracker (Lite)

Noten eintragen, Schnitte und Zeugnisnoten sehen, Ziele setzen und ausrechnen, was es in den nächsten Prüfungen braucht. Die Daten liegen in **Supabase**, deshalb ist auf jedem Gerät (Handy, Tablet, Computer) alles gleich.

Basiert auf dem Noten-Tab von Kalender-CC, aber ohne Kalender und ohne BM-Einschätzung. Das hier ist die **Lite-Version**: klein, um Ideen auszuprobieren, und später ausbaubar.

## Was die App kann

- **Fächer** mit Name und Farbe anlegen, bearbeiten und löschen
- **Noten** pro Fach: Note 1–6, Gewicht, Datum und Titel
- **Schnitt pro Fach** (gewichtet) und **Zeugnisnote**, auf halbe Noten gerundet (4.25 → 4.5)
- **Gesamtschnitt** = Durchschnitt der gerundeten Zeugnisnoten (ungerundet steht daneben)
- **Semester-Auswahl**: 1. Semester Aug–Jan, 2. Semester Feb–Jul, oder „Alle Noten“
- **Ziele** pro Fach und für den Gesamtschnitt:
  - Fach: „Welche Note brauche ich in der nächsten Prüfung?“ Für eine 5 im Zeugnis reicht ein Schnitt von 4.75, deshalb wird mit Ziel − 0.25 gerechnet.
  - Gesamtschnitt: „Es fehlen noch 2 halbe Noten“, mit den Fächern, die am nächsten an der nächsten halben Note sind
- **Was wäre, wenn …**: Note eintippen, dann zeigt die App den neuen Schnitt und die neue Zeugnisnote
- **Graphen** pro Fach und für den Gesamtschnitt: Punkte = Noten (grösser = mehr Gewicht), Linie = laufender Schnitt, rote Linie = Grenze 4
- **Kommende Prüfungen** (Fach, Datum, Gewicht): Der Rechner zählt sie mit, z. B. „Noch 2 Prüfungen → je mindestens 4.8“. Ist eine Prüfung vorbei, macht „Note eintragen“ daraus eine Note.
- **Hell und dunkel**, je nach Einstellung des Geräts

Jeder sieht nur seine eigenen Daten (Row Level Security in Supabase).

---

## Einrichtung (einmalig, ca. 20 Minuten)

Du brauchst:
- ein **GitHub-Konto** (du hast Zugriff auf dieses Repository)
- ein **Supabase-Konto** (kostenlos) für Datenbank und Login
- ein **Vercel-Konto** (kostenlos) zum Veröffentlichen der App

> **Warum Vercel und nicht GitHub Pages?** Das Repository ist privat. GitHub Pages gibt es im kostenlosen Plan nur für öffentliche Repositorys, Vercel funktioniert auch mit privaten.

### 1. Supabase-Projekt anlegen

1. Gehe auf **https://supabase.com** und klicke auf **Start your project**. Melde dich an, am einfachsten mit **Continue with GitHub**.
2. Klicke auf **New project**.
   - **Organization:** die vorgeschlagene (deine eigene) lassen
   - **Project name:** `noten-tracker`
   - **Database Password:** auf **Generate a password** klicken und das Passwort z. B. im Passwort-Manager speichern. Die App braucht es nicht, aber du brauchst es vielleicht später.
   - **Region:** `Central EU (Frankfurt)` oder `Central EU (Zurich)`, falls angeboten
   - Klicke auf **Create new project** und warte 1–2 Minuten, bis das Projekt bereit ist.

### 2. Datenbank einrichten (Tabellen anlegen)

1. Klicke links in der Leiste auf **SQL Editor** (Symbol mit `>_`).
2. Klicke oben auf **+** bzw. **New query** (leere Abfrage).
3. Öffne hier im Repository die Datei [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql). Klicke auf **Raw**, markiere alles (Ctrl/Cmd + A) und kopiere es.
4. Füge den Text im SQL Editor ein und klicke unten rechts auf **Run** (oder Ctrl/Cmd + Enter).
5. Unten sollte **„Success. No rows returned“** stehen.
   - Falls Supabase fragt, ob du eine „destructive operation“ ausführen willst: Das kommt von den `revoke`-Zeilen, die Rechte *entfernen*. Mit **Run this query** bestätigen.
6. Kontrolle: Links auf **Table Editor** klicken. Dort gibt es jetzt `subjects`, `grades`, `exams` und `user_prefs`. Bei jeder Tabelle steht **kein** rotes „RLS disabled“/„Unrestricted“.

### 3. Login einstellen

1. Klicke links auf **Authentication** und dann auf **Sign In / Providers** (bzw. **Providers**).
2. **Email** muss aktiviert sein (ist es normalerweise schon).
3. **Confirm email**:
   - **An** (empfohlen): Nach der Registrierung kommt eine E-Mail mit einem Bestätigungslink.
   - **Aus**: Man ist sofort angemeldet. Bequemer, wenn nur du die App nutzt.
4. Die **URL Configuration** kommt in Schritt 5, sobald die App eine Adresse hat.

### 4. Schlüssel kopieren

1. Klicke links unten auf **Project Settings** (Zahnrad).
2. Unter **Data API** (oder **API**) findest du die **Project URL**, z. B. `https://abcdefghijk.supabase.co`.
3. Unter **API Keys** findest du den **Publishable key** (`sb_publishable_…`). Bei älteren Projekten heisst er **anon public** (beginnt mit `eyJ…`). Beide funktionieren.
4. ⚠️ Den **secret** bzw. **service_role**-Schlüssel **niemals** verwenden oder irgendwo eintragen. Er umgeht alle Schutzregeln.

Die URL und den Publishable key brauchst du gleich. Beide dürfen in der App stehen, sie sind nicht geheim. Geschützt werden die Daten durch Login + RLS.

### 5. App veröffentlichen (Vercel)

1. Gehe auf **https://vercel.com/signup** und wähle **Continue with GitHub**. Plan: **Hobby** (kostenlos).
2. Klicke auf **Add New… → Project**.
3. Bei **Import Git Repository**: Falls `noten-tracker` nicht in der Liste steht, klicke auf **Adjust GitHub App Permissions** und gib Vercel Zugriff auf das Repository. Dann bei `noten-tracker` auf **Import** klicken.
4. **Framework Preset:** `Vite` (wird automatisch erkannt). Build Command und Output Directory so lassen (`npm run build`, `dist`).
5. Klappe **Environment Variables** auf und trage zwei Variablen ein:
   | Name | Wert |
   |---|---|
   | `VITE_SUPABASE_URL` | deine Project URL aus Schritt 4 |
   | `VITE_SUPABASE_ANON_KEY` | dein Publishable key aus Schritt 4 |
6. Klicke auf **Deploy**. Nach etwa einer Minute ist die App online, z. B. unter `https://noten-tracker-xyz.vercel.app`. Kopiere diese Adresse.
7. **Zurück in Supabase:** **Authentication → URL Configuration**
   - **Site URL:** deine Vercel-Adresse, z. B. `https://noten-tracker-xyz.vercel.app`
   - Unter **Redirect URLs** auf **Add URL** klicken und `http://localhost:5173` eintragen (nur nötig, wenn du am Computer testest)
   - **Save**

Ab jetzt veröffentlicht Vercel die App bei jedem Push auf den Haupt-Branch automatisch neu.

> **Variablen vergessen oder falsch?** Dann zeigt die App „Fast fertig“. In Vercel unter **Settings → Environment Variables** korrigieren und danach unter **Deployments** beim neuesten Eintrag **⋯ → Redeploy** wählen. Die Werte werden beim Bauen eingesetzt, deshalb braucht es den Redeploy.

### 6. Konto erstellen und absichern

1. Öffne die App und tippe auf **„Noch kein Konto? Konto erstellen“**. Gib E-Mail und Passwort ein (mindestens 6 Zeichen).
2. Falls „Confirm email“ an ist: Link in der E-Mail öffnen, dann anmelden.
3. **Wichtig:** Wenn alle, die die App nutzen sollen, ein Konto haben, in Supabase unter **Authentication → Sign In / Providers** die Option **Allow new users to sign up** ausschalten. Dann kann sich niemand Fremdes registrieren.
4. *(Optional, empfohlen)* **Supabase wach halten:** Kostenlose Supabase-Projekte werden nach etwa einer Woche ohne Nutzung pausiert. Das Repository enthält einen Workflow, der alle 3 Tage kurz anklopft. Dafür auf GitHub im Repository **Settings → Secrets and variables → Actions → New repository secret** zwei Secrets anlegen: `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` (gleiche Werte wie bei Vercel).

### 7. Auf dem Handy wie eine App installieren

- **iPhone/iPad:** In **Safari** die App öffnen → **Teilen** (Quadrat mit Pfeil) → **Zum Home-Bildschirm** → **Hinzufügen**. Danach in der installierten App **einmal anmelden**, denn sie hat einen eigenen Speicher.
- **Android:** In Chrome öffnen → Menü **⋮** → **App installieren** bzw. **Zum Startbildschirm hinzufügen**.

---

## Supabase-Projekt pausiert?

Wurde die App länger nicht benutzt, pausiert Supabase das Projekt. Die App meldet dann „Keine Verbindung zum Server“.
Lösung: Auf **https://supabase.com/dashboard** das Projekt öffnen und auf **Restore project** klicken. Nach 1–2 Minuten geht alles wieder, die Daten bleiben erhalten.

---

## Am Computer entwickeln (optional)

Voraussetzung: [Node.js](https://nodejs.org) (LTS).

```bash
cp .env.example .env    # dann in .env die Project URL und den Publishable key eintragen
npm install
npm run dev             # → http://localhost:5173
```

| Befehl | Was es macht |
|---|---|
| `npm test` | Tests (Rechenlogik, Notenrechner) |
| `npm run lint` | Code prüfen (oxlint) |
| `npm run build` | Typen prüfen und bauen |

Auf GitHub prüft der Workflow **„Prüfen“** bei jedem Push: Lint, Tests, Bauen und die Datenbank-Migration. Die Migration läuft dabei gegen ein leeres Postgres, und ein Test kontrolliert, dass Benutzer B die Daten von Benutzer A weder sehen noch ändern kann.

### Aufbau des Codes

```
src/
  lib/grades.ts        Schnitt, Zeugnisnote, Semester, Gesamtschnitt   (aus Kalender-CC)
  lib/gradeStats.ts    Verläufe für die Graphen                         (aus Kalender-CC)
  lib/targets.ts       Ziele, "Was wäre, wenn", fehlende halbe Noten
  lib/exams.ts         kommende Prüfungen
  data/                Login (AuthProvider) und Daten aus Supabase (DataProvider)
  components/          Oberfläche (GradesPage, SubjectCard, Calculator, GradeChart, …)
  index.css            Design "Heft" (hell) / "Wandtafel" (dunkel)
supabase/migrations/   Datenbank (in Supabase im SQL Editor ausführen)
tests/                 Tests
```

### Datenbank später erweitern

Neue Änderungen kommen als **neue Datei** dazu (`002_….sql`, `003_….sql`, …), nie durch Ändern von `001_init.sql`. Jede neue Datei einmal im Supabase SQL Editor ausführen. Bestehende Daten bleiben erhalten.
