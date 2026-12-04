# M Logo Overlay (`szs_mlogo`)

Aplikacja dla iDrive 7 (MGU), która **dorysowuje logo M na fabrycznych zegarach** (KOMBI). Jest dla hybryd plug-in,
w których logo M nie da się zakodować, a budowałem ją z myślą o X5 xDrive45e (G05). Ustawia się ją na ekranie
centralnym, a na zegarach rysuje ją usługa **cluster-render** (`robertnisipeanu/idrive-apps`).

Poza logo wszystko zostaje oryginałem BMW. Warstwa aplikacji to wąski pasek 400×720 px na środku panelu, przezroczysty
wszędzie poza samym logo.

![Logo M na środku panelu](docs/preview.png)

## Ustawienia (ekran centralny)

| Strona | Ustawienie | Co robi |
|---|---|---|
| Home | **M logo on the cluster** | włącza i wyłącza logo (domyślnie wyłączone) |
| Home | **Height** | wysokość logo, czyli o ile jego środek jest nad dolną krawędzią panelu, od 40 do 680 px co 20 px (domyślnie 160) |
| Home | **Size** | wysokość logo od 24 do 124 px (domyślnie 40) |
| Look | **Shadow** | lekki cień za logo, w prawo i w dół: *Off*, *Light* (domyślnie) albo *Strong*, skalowany z rozmiarem |
| Look | **Brightness** | jasność od 20 do 100 % |
| Look | **When to show** | *Always*, *Not in Sport modes* (w trybach Sport miejsce na Horology lub M Hybrid) albo *Sport and above* |
| Safety | — | sygnały, stan renderera, inne aplikacje na zegarach, bezpieczniki |

Wysokość i rozmiar to uniformy shadera. Zmiana od razu przesuwa logo na zegarach, bez przebudowy warstwy.

![Większe logo wyżej (Height 360, Size 96)](docs/preview-big.png)

## Jak to działa

- **Jedna warstwa** typu effect na celu `panel`, w klasie content z z 90, nigdy exclusive. Ma jeden asset rgba8
  352×128 (logo w największym rozmiarze, `apps/szs_mlogo/logo_px.js`), który w pamięci renderera zajmuje około 0,34 MiB.
- **Shader** (`shader.js`) rysuje logo w prostokącie `u_box`, a poza nim zwraca piksel w pełni przezroczysty. Logo jest
  tylko pomniejszane: każdy piksel uśrednia 4 próbki dwuliniowe ważone alfą, bo KOMBI nie ma mipmap.
- **Budowa warstwy** to sekwencja z Horology Cluster sprawdzona w aucie (`output.js`): asset, ukryta warstwa,
  potwierdzenie ze statusu renderera, zapis, pokazanie z `u_alive` 1. Działa też dead-man switch: logo zawieszonej
  aplikacji samo gaśnie.
- **Ustępuje innym aplikacjom.** Logo jest najmniej ważne na zegarach. Gdy w statusie renderera pojawi się warstwa
  innej aplikacji na panelu lub HUD, albo ktoś chce HUD, logo znika od razu i wraca 5 s po ich zniknięciu.
  Horology Cluster i M Hybrid Cluster czekają, dopóki logo jest na zegarach (widzą panel zajęty), więc żeby z nich
  korzystać, ustaw When to show na *Not in Sport modes* albo wyłącz logo.
- Logo znika też, gdy BMW przejmie panel (wraca po 10 s), gdy jest plik `DISABLE` w folderze danych aplikacji
  (kill switch) albo po błędzie. 5 błędów w ciągu 10 s wyłącza logo do ponownego włączenia.
- Logo nie zakrywa żadnych wskazań BMW. Widżety KOMBI (bieg, kontrolki, Check Control) i tak są rysowane nad warstwami
  aplikacji.

## Status: niesprawdzone na aucie

Horology Cluster rysował na tym samym panelu tą samą sekwencją i działa w aucie. Ta aplikacja jako pierwsza z tych
polega jednak na **przezroczystości**, czyli na tym, że przez piksele z alfą 0 widać fabryczne zegary. To trzeba
potwierdzić w aucie, podobnie jak kolory i krawędzie logo na KOMBI.

## Instalacja

Dodaj to repo w MGU Store i zainstaluj **M Logo Overlay**. Potem: aplikacja → Home → *M logo on the cluster*, a
wysokość i rozmiar ustaw przyciskami − / +. Usuwanie: Store → M Logo Overlay → Remove. Nie zabijaj i nie restartuj
aplikacji ręcznie.

## Dla programistów

```bash
tools/check.sh                      # składnia Node 8, przypięty klient cluster-render, testy
python3 tools/make-logo.py          # tools/m-logo.png -> apps/szs_mlogo/logo_px.js
PLAYWRIGHT=<playwright/index.mjs> node tools/preview.mjs docs/preview.png [tło] [Height] [Size]
```

`tools/preview.mjs` uruchamia shader aplikacji w WebGL i nakłada wynik na tło.

## Logo i licencje

Logo M to znak towarowy BMW AG. Jest tu tylko po to, żeby właściciel auta BMW zobaczył je na własnych zegarach. To
nieoficjalna aplikacja, niezwiązana z BMW. Kod jest na licencji MIT (`LICENSE`, kit od pinguinooo/idrive7-apps), a
`cluster_render_client.js` na MPL 2.0 (`apps/szs_mlogo/NOTICE`).
