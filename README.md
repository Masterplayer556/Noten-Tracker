# 📒 Noten-Tracker (Lite)

Noten eintragen, Schnitte und Zeugnisnoten sehen, Ziele setzen und ausrechnen, was es in den nächsten Prüfungen braucht. Die Daten liegen in **Supabase**, deshalb ist auf jedem Gerät (Handy, Tablet, Computer) alles gleich.

Basiert auf dem Noten-Tab von Kalender-CC, aber ohne Kalender und ohne BM-Einschätzung. Das hier ist die **Lite-Version**: klein, um Ideen auszuprobieren, und später ausbaubar.

## Was die App kann

- **Fächer** mit Name und Farbe anlegen, bearbeiten und löschen
- **Noten** pro Fach: Note 1–6, Gewicht, Datum und Titel
- **Schnitt pro Fach** (gewichtet) und **Zeugnisnote**, auf halbe Noten gerundet (4.25 → 4.5)
- **Gesamtschnitt** = Durchschnitt der gerundeten Zeugnisnoten (ungerundet steht daneben)
- **Schuljahr-Auswahl**: 1. Schuljahr Aug–Jan, 2. Schuljahr Feb–Jul, oder „Alle Noten“
- **Ziele** pro Fach und für den Gesamtschnitt:
  - Fach: „Welche Note brauche ich in der nächsten Prüfung?“ Für eine 5 im Zeugnis reicht ein Schnitt von 4.75, deshalb wird mit Ziel − 0.25 gerechnet.
  - Gesamtschnitt: „Es fehlen noch 2 halbe Noten“, mit den Fächern, die am nächsten an der nächsten halben Note sind
- **Was wäre, wenn …**: Note eintippen, dann zeigt die App den neuen Schnitt und die neue Zeugnisnote
- **Graphen** pro Fach und für den Gesamtschnitt: Punkte = Noten (grösser = mehr Gewicht), Linie = laufender Schnitt, rote Linie = Grenze 4
- **Kommende Prüfungen** (Fach, Datum, Gewicht): Der Rechner zählt sie mit, z. B. „Noch 2 Prüfungen → je mindestens 4.8“. Ist eine Prüfung vorbei, macht „Note eintragen“ daraus eine Note.
- **Schweizer Stil**: klares Raster, Rot und Schwarz, eckige Karten
- **Hell und dunkel**, je nach Einstellung des Geräts oder fest gewählt
- **Ohne Internet lesen**: Die App startet auch offline (als App auf dem Home-Bildschirm) und zeigt die zuletzt geladenen Noten mit ihrem Stand. Ändern geht erst wieder mit Internet; beim Abmelden wird die Kopie vom Gerät gelöscht.

Jeder sieht nur seine eigenen Daten (Row Level Security in Supabase).

---

## Demo (ohne Login ausprobieren)

Hänge `?demo` an die Adresse, z. B. `https://DEIN-GITHUB-NAME.github.io/Noten-Tracker/?demo` oder lokal `http://localhost:5173/?demo`. Die App startet mit Beispielnoten, ganz ohne Login und Supabase. Änderungen bleiben nur in diesem Browser, **Zurücksetzen** stellt die Beispielnoten wieder her.

Solange die Supabase-Secrets (Schritt 5) fehlen, veröffentlicht GitHub Pages automatisch nur die Demo.

## So ist es gedacht

- **Du** richtest alles einmal ein: Supabase (Datenbank + Login), GitHub Pages (die Webseite) und das Konto für den Nutzer.
- **Der Nutzer** bekommt nur den **Link** und seine **Zugangsdaten**. Er meldet sich einmal an und bleibt danach auf dem Gerät angemeldet.
- In der App kann sich **niemand selbst registrieren**. Konten legst nur du im Supabase-Dashboard an.
- Der Code ist öffentlich, die Noten nicht: Die liegen geschützt in Supabase, und jeder sieht nur seine eigenen.

---

## Einrichtung (für dich, einmalig, ca. 20 Minuten)

### 1. Supabase-Projekt wählen

Alles vom Noten-Tracker liegt im eigenen Schema **`noten_tracker`**. Du kannst also ein **bestehendes Projekt mitbenutzen** (z. B. eines, in dem schon andere Apps laufen) oder ein neues anlegen:

- **Bestehendes Projekt:** auf **https://supabase.com/dashboard** öffnen und weiter mit Schritt 2.
- **Neues Projekt:** **New project** → Name `noten-tracker`, **Generate a password** (im Passwort-Manager speichern), Region `Central EU (Zurich)` oder `Central EU (Frankfurt)` → **Create new project** und 1–2 Minuten warten. Im kostenlosen Plan sind 2 aktive Projekte erlaubt.

### 2. Datenbank einrichten

1. Links **SQL Editor** (Symbol `>_`) → **+ / New query**.
2. Hier im Repository [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql) öffnen → **Raw** → alles kopieren → im SQL Editor einfügen → **Run**. Unten muss „Success“ stehen.
   - Fragt Supabase nach einer „destructive operation“: Das kommt von den `revoke`-Zeilen, die Rechte *entfernen*. Mit **Run this query** bestätigen.
3. Dasselbe mit allen weiteren Dateien in [`supabase/migrations/`](supabase/migrations/), der Reihe nach:
   - `002_block_anonymous.sql`: sperrt anonyme Gäste aus, falls eine andere App im Projekt solche erlaubt
   - `003_set_pref.sql`: Einstellungen einzeln speichern (zwei Geräte überschreiben sich nicht mehr)
   - `004_members.sql`: nur freigeschaltete Konten dürfen den Noten-Tracker benutzen (Schritt 7)
   - `005_input_checks.sql`: strengere Regeln für Eingaben (kein leerer Titel, kein unmögliches Jahr)
   - `006_set_target.sql`: Ziele einzeln speichern (zwei Geräte überschreiben sich nicht)
4. **Schema freigeben:** **Project Settings → Data API** (bzw. **API**) → bei **Exposed schemas** `noten_tracker` hinzufügen → **Save**. Ohne diesen Schritt meldet die App „Schema noch nicht freigegeben“.

### 3. Login einstellen

Unter **Authentication → Sign In / Providers** muss **Email** aktiviert sein.

- **Eigenes Projekt nur für den Noten-Tracker:** **Allow new users to sign up** ausschalten. Dann kann niemand selbst ein Konto erstellen.
- **Geteiltes Projekt:** Die Einstellung gilt für **alle Apps im Projekt**. Nur ausschalten, wenn keine andere App Registrierungen braucht. Die App selbst hat sowieso keinen „Registrieren“-Knopf.

### 4. Schlüssel kopieren

1. Klicke links unten auf **Project Settings** (Zahnrad).
2. Unter **Data API** (oder **API**) steht die **Project URL**, z. B. `https://abcdefghijk.supabase.co`.
3. Unter **API Keys** steht der **Publishable key** (`sb_publishable_…`). Bei älteren Projekten heisst er **anon public** (`eyJ…`). Beide funktionieren.
4. ⚠️ Den **secret**- bzw. **service_role**-Schlüssel **niemals** irgendwo eintragen. Er umgeht alle Schutzregeln.

### 5. Webseite auf GitHub Pages veröffentlichen

1. **Secrets eintragen:** Im Repository auf GitHub **Settings → Secrets and variables → Actions → New repository secret**. Lege zwei Secrets an:
   | Name | Wert |
   |---|---|
   | `VITE_SUPABASE_URL` | Project URL aus Schritt 4 |
   | `VITE_SUPABASE_ANON_KEY` | Publishable key aus Schritt 4 |
2. **Pages aktivieren:** **Settings → Pages**, bei **Build and deployment → Source** den Eintrag **GitHub Actions** wählen.
3. **Haupt-Branch:** Unter **Settings → General → Default branch** muss `main` stehen. Falls dort ein anderer Branch steht, mit dem Pfeil-Symbol auf `main` umstellen. GitHub Pages veröffentlicht nur vom Haupt-Branch aus.
4. **Veröffentlichen:** Tab **Actions → „Veröffentlichen“ → Run workflow** (Branch `main`). Nach 1–2 Minuten ist die App online unter
   **`https://DEIN-GITHUB-NAME.github.io/Noten-Tracker/`**. Den genauen Link zeigt **Settings → Pages** oben an.

Ab jetzt wird die App bei jedem Push auf `main` automatisch neu veröffentlicht.

### 6. Adresse in Supabase eintragen (optional)

Die App verschickt keine E-Mails (Konten legst du an, Passwörter setzt du selbst, siehe unten). Willst du trotzdem Links aus Supabase-E-Mails nutzen: **Authentication → URL Configuration → Redirect URLs → Add URL** mit dem Link aus Schritt 5. Bei einem geteilten Projekt die **Site URL nicht ändern**, die gehört der anderen App.

### 7. Konto für den Nutzer anlegen

Von ihm brauchst du nur **seine E-Mail-Adresse**. Das Start-Passwort wählst du selbst.

1. In Supabase **Authentication → Users → Add user → Create new user**.
2. **E-Mail** und ein **Start-Passwort** eintragen (mindestens 6 Zeichen).
3. **Auto Confirm User** angehakt lassen, dann muss er keine E-Mail bestätigen.
4. **Create user**.
5. **Für den Noten-Tracker freischalten:** **SQL Editor → New query**, das hier einfügen, die E-Mail anpassen und **Run**:
   ```sql
   insert into noten_tracker.members (user_id)
   select id from auth.users where email = 'freund@example.com';
   ```
   Unten muss **„Success. 1 row affected“** stehen. Ohne diesen Schritt meldet die App „Dieses Konto ist für den Noten-Tracker nicht freigeschaltet“. So kann niemand mit einem Konto aus einer anderen App den Noten-Tracker benutzen.

Willst du selbst auch testen, lege dir auf dieselbe Weise ein eigenes Konto an (oder nimm dein bestehendes Konto aus dem Projekt) und schalte es mit Schritt 5 frei. Die Daten sind getrennt.

> **Geteiltes Projekt:** Konten gelten für alle Apps im Projekt. Mit seinem Konto könnte er sich also auch in einer anderen App dieses Projekts anmelden, falls er deren Link kennt. Er sähe dort nur seine eigenen (leeren) Daten, nie deine.

### 8. Link und Zugangsdaten weitergeben

Schick ihm den Link, seine E-Mail und das Start-Passwort, am besten zusammen mit dem Abschnitt **„Für den Nutzer“** unten.

### 9. Supabase wach halten (automatisch)

Kostenlose Supabase-Projekte werden nach etwa einer Woche ohne Nutzung pausiert. Der Workflow **„Supabase wach halten“** fragt alle 3 Tage kurz an. Er nutzt die Secrets aus Schritt 5, du musst also nichts weiter tun. Ist das Projekt trotzdem einmal pausiert, schickt GitHub dir eine E-Mail (siehe „Supabase-Projekt pausiert?“).

---

## Für den Nutzer (zum Weiterschicken)

> **Noten-Tracker – so geht's**
> 1. Öffne den Link, den du bekommen hast.
> 2. **Als App installieren** (empfohlen, dann bleibst du sicher angemeldet):
>    - **iPhone/iPad:** In **Safari** → **Teilen** (Quadrat mit Pfeil) → **Zum Home-Bildschirm** → **Hinzufügen**. Danach die App über das neue Symbol öffnen.
>    - **Android:** In Chrome → Menü **⋮** → **App installieren**.
> 3. Mit deiner E-Mail und dem Passwort **einmal anmelden**. Danach bleibst du angemeldet.
> 4. Oben auf **Konto** kannst du dein Passwort ändern. Mach das beim ersten Mal.
> 5. Unter **Fächer** deine Fächer anlegen, dann mit **+** Noten eintragen.

---

## Passwort vergessen?

Das alte Passwort kann niemand nachschauen, auch du nicht: Supabase speichert es nur verschlüsselt. Du kannst aber direkt ein neues setzen:

1. In Supabase links auf **SQL Editor → New query**.
2. Das hier einfügen, **E-Mail** und **neues Passwort** anpassen und auf **Run** klicken:
   ```sql
   update auth.users
   set encrypted_password = extensions.crypt('NeuesPasswort123', extensions.gen_salt('bf')),
       updated_at = now()
   where email = 'freund@example.com';
   ```
3. Unten muss **„Success. 1 row affected“** stehen. Bei „0 rows“ stimmt die E-Mail nicht (Schreibweise prüfen unter **Authentication → Users**).
4. Ihm das neue Passwort schicken. Er kann es danach in der App unter **Konto** selbst ändern.

Seine Noten bleiben dabei erhalten. Den Nutzer **nicht löschen und neu anlegen**: Dabei würden alle seine Noten mitgelöscht.

## Supabase-Projekt pausiert?

Die App meldet dann „Keine Verbindung zum Server“. Auf **https://supabase.com/dashboard** das Projekt öffnen und **Restore project** klicken. Nach 1–2 Minuten geht alles wieder, die Daten bleiben erhalten.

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
  index.css            Design "Schweizer Stil" (hell und dunkel)
supabase/migrations/   Datenbank (in Supabase im SQL Editor ausführen)
tests/                 Tests
```

### Datenbank später erweitern

Neue Änderungen kommen als **neue Datei** dazu (`003_….sql`, `004_….sql`, …), nie durch Ändern von `001_init.sql`. Jede neue Datei einmal im Supabase SQL Editor ausführen. Bestehende Daten bleiben erhalten.
