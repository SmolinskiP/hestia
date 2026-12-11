# HA Wallpaper — architektura (propozycja v1)

Publiczna tapeta webowa do Wallpaper Engine (Steam Workshop) dla użytkowników Home Assistanta:
pokazuje dane z HA na żywo i pozwala nim sterować. Konfigurowalna jak dashboard HA (kafelki),
z wymiennymi motywami. Nazwa robocza: `ha-wallpaper`.

## 1. Wynik spike'u (`spike/`, WE 2.8.42, CEF / Chromium 146, HA 2026.12.1)

| Test | Wynik |
|---|---|
| Origin tapety | `file://` (Origin `null`) |
| `ws://<HA>/api/websocket` z tapety do LAN | działa; open 24 ms, auth 28 ms |
| `subscribe_entities` | działa; 1704 encje w pierwszym pakiecie, zmiany przychodzą na żywo |
| REST `/api/states` z tokenem | działa (200, 22 ms) |
| CORS | **WE go nie egzekwuje dla `file://`**: preflight odrzucany przez HA (403 dla `null`) i tak przechodzi |
| Właściwości WE (`applyUserProperties`) | działają; `-control applyProperties` z linii poleceń **nie** zadziałał (kod 4) |
| `call_service` z WE | działa: `light.toggle` → zdarzenie zmiany stanu po 48–63 ms |

Dodatkowo z node (te same komendy WS): `frontend/get_user_data`, rejestry obszarów / pięter /
urządzeń / encji, `frontend/get_translations`, `lovelace/dashboards/list`, `get_services`,
`auth/sign_path` — wszystko działa (token testowy: owner + admin).

Wniosek: **wystarczy samo WebSocket API HA**. REST nie jest potrzebny do niczego istotnego.

## 2. Połączenie i token — decyzja: hybryda

**Tryb bezpośredni (domyślny, zero instalacji).** Adres HA i token long-lived we właściwościach WE
(`textinput`). Token żyje tylko w pamięci strony — nigdy w `localStorage`.

Ryzyka, które opisujemy wprost w opisie na Workshopie i w samej tapecie:
- WE zapisuje wartości właściwości otwartym tekstem w swoim `config.json`.
- Token HA nie ma zakresów: daje to, co ma jego użytkownik. HA nie ma uprawnień per encja,
  więc nawet nie-admin może wywołać każdą usługę.
- Zalecenie: osobny użytkownik HA „wallpaper” bez admina (do sprawdzenia, które komendy
  rejestrów wymagają admina — patrz pkt 9), token do unieważnienia w każdej chwili.

Zabezpieczenia po stronie tapety:
- tapeta wywołuje tylko usługi przypisane do kafelków, które użytkownik sam dodał
  (biała lista budowana z konfiguracji; import cudzej konfiguracji pokazuje listę akcji do akceptacji);
- właściwość „tylko podgląd” wyłącza wszystkie akcje;
- akcje wrażliwe (zamki, alarm, bramy) zawsze z potwierdzeniem w tapecie.

**Tryb pomocnika (później, opcjonalny).** Lokalny program (wzorem YoRHa Helper: DPAPI, parowanie
kodem, tylko 127.0.0.1) trzyma token i robi proxy WS z białą listą usług/encji. Tapeta wtedy
nie zna tokenu. Ten sam pomocnik może dać pisanie z prawdziwej klawiatury.

## 3. Konfiguracja — gdzie i jak

**Magazyn: w samym HA**, przez `frontend/set_user_data` / `get_user_data` / `subscribe_user_data`
(per użytkownik HA, klucz `ha_wallpaper`). Dzięki temu:
- konfiguracja przeżywa reinstalację WE i przechodzi między komputerami bez eksportu;
- kilka monitorów / PC widzi zmiany na żywo;
- nie ląduje we wspólnym `localStorage` WE (wspólnym dla wszystkich tapet webowych).

`localStorage` tylko jako cache do szybkiego startu (klucz z prefiksem `haw:`), nigdy jako źródło prawdy.
Eksport/import: plik JSON wybierany właściwością WE typu `file` (import) oraz podgląd/kopia JSON
w edytorze; wiele „tablic” (profile) — wybór tablicy per monitor właściwością WE.

**Model konfiguracji** (wersjonowany, z migracjami):

```
Config { version, boards: Board[] }
Board  { id, name, theme, layout: { columns, gap }, views: View[] }
View   { id, name, icon, sections: Section[] }        // strony przełączane w tapecie
Section{ id, title?, span, tiles: Tile[] }            // kolumny/grupy jak „sections view” w HA
Tile   { id, type, size: {w, h}, entity?, options, tap?, hold? }
```

## 4. Edytor (bez klawiatury)

WE nie przekazuje tapecie klawiatury, więc edycja jest w całości myszką:
- tryb edycji: dyskretny przycisk w rogu (pokazuje się po najechaniu) lub właściwość WE;
- przeciąganie kafelków i sekcji, uchwyty zmiany rozmiaru na siatce;
- „+ kafelek”: najpierw **typ** (galeria z podglądem na żywo), potem **encja** — wybór
  Piętro → Obszar → Urządzenie → Encja z filtrami domen; podpowiedzi pasujących encji dla typu;
- panel opcji kafelka generowany ze schematu typu (przełączniki, suwaki, listy, wybór ikony/koloru);
- teksty (np. własna nazwa) z klawiatury ekranowej; domyślnie nazwy z HA;
- cofnij/ponów; zapis do HA dopiero po „Gotowe”.

**Ustawienia w tapecie** (panel w trybie edycji): motyw, jasny/ciemny, efekty, boot, dźwięki
i głośność. Zapisywane w konfiguracji w HA (`settings`), więc każdy komputer i monitor wygląda tak samo;
ostatnie znane ustawienia są w `localStorage`, żeby boot i motyw były właściwe jeszcze przed odpowiedzią HA.
We właściwościach WE zostaje to, co jest per komputer/monitor albo trzeba wpisać z klawiatury: adres,
token, tablica dla monitora, „tylko podgląd”, „ukryj edycję”, położenie, szerokość, skala, język,
folder dźwięków. Podział zamiast pierwszeństwa: jedna rzecz ma jedno miejsce.
Domyślne położenie to „Cały ekran” (tablica na całą szerokość pulpitu); lewo/środek/prawo
z suwakiem szerokości zostają dla tych, którzy chcą zostawić miejsce na ikony. Kolumny sekcji
domyślnie „Auto”: tyle, ile się zmieści.

Szkic: edycja działa na kopii całej konfiguracji (cofnij/ponów do 100 kroków); do HA trafia dopiero
po „Gotowe”, „Anuluj” ją porzuca. Zmiany z innych komputerów nie są wtapiane w otwarty szkic.
Klawiatura ekranowa (WE nie przekazuje klawiszy) z warstwą znaków diakrytycznych i symboli.

**Karty i nawigacja**: widoki tablicy jako karty (zakładki w nagłówku), kafelek „przejdź do”
(inna karta lub inna tablica), jak powiązane dashboardy w HA.

Start bez konfiguracji („zrób to zajebiście”), do wyboru w kreatorze:
1. **Z mojego dashboardu HA** — import wybranego dashboardu Lovelace (`lovelace/config`)
   i mapowanie znanych kart (tile, entities, light, thermostat, media-control, weather…) na nasze kafelki;
2. **Z pokoi** — po jednej sekcji na obszar, kafelki wg domen (światła, klimat, media, czujniki);
3. **Pusta tablica**.

## 5. Kafelki

Każdy typ to moduł rejestrowany w katalogu:
`{ type, label, domains, sizes, defaults, schema (opcje edytora), render(tile, state, ctx), actions }`.
Kafelki renderują semantyczny DOM z klasami/rolami; wygląd w 100% z motywu.

Pierwsza fala: stan encji (ogólny), światło (on/off, jasność, kolor), przełącznik
(switch / input_boolean / fan), czujnik (wartość + wykres z `history/stream`), przycisk sceny/skryptu,
zegar/data, pogoda (`weather/subscribe_forecast`), osoby/obecność.
Druga fala: odtwarzacz z Wallpaper Engine (integracja mediów WE: tytuł, wykonawca, okładka,
postęp, stan; wygląd wzorowany na NOW PLAYING z YoRHa; same przyciski sterowania wymagają
pomocnika, bo WE pozwala tylko czytać), media z HA (`media_player` ze sterowaniem przez HA), klimat, odkurzacz (stan, start/pauza/baza,
pokoje, mapa z kamery przez `auth/sign_path`), kamera, tekst z szablonu (`render_template`),
rolety, zamek/alarm (z potwierdzeniem), kalendarz, lista zadań, energia, wykres wielu encji.

Subskrypcja: `subscribe_entities` z `entity_ids` tylko dla encji użytych na aktualnej tablicy
(pełna lista tylko w edytorze).

## 6. Motywy

Motyw = zestaw tokenów CSS (kolory, typografia, promienie, cienie, odstępy, krzywe animacji)
+ opcjonalny moduł efektów z hookami: `boot`, `viewEnter/Leave`, `tileEnter`, `stateChange`,
`ambient` (np. glitch co N s), `sound` (pakiet dźwięków). Kod kafelków nie zna motywów.

1. **Terminal papierowy** (nazwa robocza „Archive”) — port wyglądu z `F:\yorha-terminal`
   (MIT, © 2026 CalebFrums — nota licencyjna w `THIRD_PARTY_NOTICES`): beż/sepia + wariant nocny,
   Bahnschrift (font systemowy), cienkie linie, kwadratowe znaczniki, siatka, scanlines, ziarno,
   glitch (`doGlitch`), belki przejść, odsłanianie, sekwencja startowa z nowymi tekstami,
   syntetyzowane dźwięki z `sfx.js`. Bez nazw, postaci, filtrów „nier”, tekstów i dźwięków z gry.
   Dźwięki: silnik WebAudio z `sfx.js` (MIT) i jego oryginalny, syntetyzowany zestaw (boot, linie bootu,
   kliknięcie, otwarcie/zamknięcie okna, karta, błąd). Zestawu wyciętego z NieR:Automata nie dołączamy
   (prawa Square Enix), ale nazwy plików w folderze dźwięków są takie jak w YoRHa, więc własny folder
   z tamtej tapety działa tu bez zmian.
2. **Glass** — w stylu iOS: rozmycie, zaokrąglenia, sprężyste animacje.
3. **Hacker** — zielony fosfor, czcionka o stałej szerokości, deszcz spadających znaków na canvasie
   (dwie warstwy głębi, ok. 30 kl./s, pauza gdy tapeta niewidoczna; wyłączany razem z efektami),
   terminalowy boot, przejście kart linią skanowania, dźwięki z krótkich piknięć. Wariant jasny: wydruk.
4. **Cyber** — dwa neony na nocnym mieście: siatka-podłoga z perspektywą, słońce w paski, ścięte
   narożniki rysowane gradientem (bez `clip-path`, który obcinałby narzędzia edycji), zakłócenia RGB.
5. **Grafit** — spokojny i elegancki: grafit albo ciepły papier, cienkie linie, jeden akcent, bez efektów.
Kolejne motywy dokładane jako osobne pliki.

**Ustawienia per motyw**: motyw opisuje swoje opcje (`Theme.options`: kolor, suwak, wł./wył., wybór),
panel pokazuje je pod ustawieniami ogólnymi, a wartości zapisują się w `settings.themes[id]`.
`Theme.vars()` zamienia je na zmienne CSS na `<body>` (osobno dla jasnego i ciemnego wariantu), efekty
czytają je z `activeValues`. Kolor wybiera się jedną barwą; motyw sam wylicza odcienie i kolor tekstu
na akcencie, a czerwień ostrzeżeń jest stała. Wariant jasny/ciemny jest pamiętany osobno dla każdego motywu.

**Kontrakt tokenów**: wspólne elementy (edytor, klawiatura) wyglądają poprawnie w każdym motywie,
bo używają tokenów, które motyw ustawia: `--ui-fg`, `--ui-fg-2`, `--ui-line`, `--ui-bg`, `--ui-solid`,
`--ui-hl`, `--ui-accent`, `--ui-radius`. Motyw może je dalej przestylować. Tło to lista warstw
(`Theme.backdrop`), które rysuje CSS motywu.

**Dźwięki** to część motywu (pakiet „slotów”: hover, tap, open, close, toggle, view, boot, alert).
Ustawienia: wł./wył., głośność, pakiet (z motywu albo inny), własne pliki — folder wskazany
właściwością WE typu `directory`, pliki nazwane jak slot (`tap.ogg`), wzorem YoRHa.

## 7. Języki

EN + PL od pierwszego commita (słowniki JSON, wybór Auto/EN/PL we właściwościach).
Nazwy stanów encji (np. „włączone”, „otwarte”) z tłumaczeń samego HA (`frontend/get_translations`),
więc działają w każdym języku, który ma HA.

## 8. Technologia

- TypeScript + Preact (lekki, dobry do edytora z drag & drop) + esbuild → jeden plik JS i CSS
  (bez modułów ES ładowanych z `file://`).
- Vitest dla logiki (klient WS, store, model konfiguracji, migracje).
- **Tryb demo** z fałszywym HA: podgląd na Workshopie, zrzuty ekranu, testy wizualne,
  i pierwsze wrażenie dla kogoś bez skonfigurowanego HA.
- Skrypt `npm run we` — build + kopia do `projects/myprojects/ha-wallpaper` + przeładowanie
  na wybranym monitorze.
- Reconnect z backoffem; po wznowieniu tapety (WE pauzuje ją przy pełnym ekranie) świeża subskrypcja.

## 9. Otwarte punkty

- Które komendy WS działają dla nie-admina (rejestry, `lovelace/config`) — test z osobnym użytkownikiem.

- Klik/drag w WE: wymaga „pozwól na interakcję myszą”; sprawdzić zachowanie przy ikonach pulpitu.
- Nazwa produktu na Workshop.

## 10. Kolejność prac

1. Szkielet: build, klient WS + store, model konfiguracji + zapis w HA, siatka, 4 kafelki
   (stan, światło, przełącznik, czujnik), silnik motywów + motyw 1, EN/PL, właściwości WE, tryb demo.
2. Edytor: tryb edycji, drag & drop, rozmiary, wybór typu i encji, panel opcji, klawiatura ekranowa,
   import/eksport; karty i kafelek nawigacji; panel ustawień; szkielet drugiego motywu (Glass),
   żeby każdy element od razu sprawdzać w dwóch motywach.
3. Druga fala kafelków — ogólne klocki, z których da się złożyć np. widok robota sprzątającego.
   Zrobione: obraz/kamera (mapa z encji `image`/`camera`, adres z `entity_picture`), pasek z wartością
   i limitem (stan albo atrybut, próg ostrzeżenia), wiersze „etykieta: wartość” z atrybutów, tekst,
   przycisk (akcje dozwolone per domena; zamki, alarm i syreny celowo poza nim), wykres (do 4 serii,
   1 h – 7 dni; powyżej 26 h statystyki godzinowe), „Teraz gra” z Wallpaper Engine (tylko odczyt,
   z wizualizacją dźwięku). Dalej: szablony HA w tekście, klimat, media z HA, pogoda,
   kafelek z potwierdzeniem dla zamków, syren i alarmu.
4. Motywy 2 i 3, dźwięki per motyw.
5. Kreator startowy (import z Lovelace, z pokoi).
6. Workshop: podgląd, opis z sekcją bezpieczeństwa; potem opcjonalny pomocnik
   (token poza tapetą, przyciski mediów, „Ten PC” ze statystykami jak w YoRHa).

## Onyx i kalendarz

- **Onyx** — nowoczesny dashboard analityczny: prawie czarne karty z delikatnym światłem u góry, jeden jasny akcent z poświatą (wykresy, pierścienie, przełączniki), drugi akcent dla kolejnych serii, zakładki jako pigułki, duże lekkie cyfry. Opcje: dwa akcenty, zaokrąglenie, siła poświaty, tło (poświata / jedwab / gładkie). Wykresy dostają gradient pod linią przez `fill: var(--grad)`.
- **Kafelek „Kalendarz”** — do 4 kalendarzy HA, widok listy (dni do przodu) albo miesiąca z kropkami i listą wybranego dnia. Dane z `calendar.get_events` (`return_response`), odświeżane co 5 min, przy zmianie stanu kalendarza i po ponownym połączeniu. Tylko odczyt.
- **Pasek jako pierścień** — styl `ring` kafelka „Pasek”, dostępny w każdym motywie.
- **Przeciąganie** (suwaki, jasność, kafelki w edytorze) śledzi ruch na całym oknie zamiast `setPointerCapture`, które w WE gubi ruchy przy wciśniętym przycisku.

## Pogoda

- **Źródło:** encja `weather.*` wybrana w ustawieniach (domyślnie pierwsza z HA) i `sun.sun` (wysokość i azymut słońca). `src/weather` sprowadza je do: rodzaju nieba, siły opadu, zachmurzenia, wiatru, dnia/nocy. Obie encje są subskrybowane obok encji tablicy.
- **Każdy motyw reaguje:** opcja „Efekty pogody” (wył. / subtelne / pełne) dokładana automatycznie do ustawień każdego motywu. Warstwa canvas nad tłem rysuje deszcz, śnieg, grad, mgłę, podmuchy i błyskawice w stylu motywu (`weatherStyle`: soft, streak, glyph, pixel, cross, ink) i kolorze `--wx-rgb`. E-ink rysuje nieruchomy szkic. Body dostaje klasy `wx-rain`, `wx-night`, `wx-dusk`, `wx-storm`…, z których CSS motywu może korzystać.
- **„Jasny/ciemny: wg pory dnia”** idzie za słońcem z HA, gdy jest dostępne.
- **Motyw „Weather”:** kolor nieba liczony z wysokości słońca i zachmurzenia, słońce i księżyc na swoich miejscach, gwiazdy w pogodne noce, chmury płynące z wiatrem, mgła; szklane karty.
- **Kafelek „Pogoda”:** temperatura, warunki, wilgotność, wiatr i prognoza (`weather.get_forecasts`, dzienna lub godzinowa).

## Retro CRT, E-ink, Blueprint

- **Retro CRT:** fosfor (bursztyn, zieleń, biel), poświata i powidok zmian, linie skanowania, wypukłe szkło z ciemną ramką, migotanie, test pamięci przy starcie.
- **E-ink:** czarny tusz na papierze, zero animacji, szarości jako dithering, mignięcie pełnego odświeżenia przy zmianie karty.
- **Blueprint:** białe linie na niebieskim (niebieskie na białym w wariancie jasnym), siatka, linie wymiarowe z numerami rysunków, kreskowanie włączonych, tabliczka rysunkowa.
- **Odstęp od góry:** właściwość WE (domyślnie 2% wysokości ekranu).

