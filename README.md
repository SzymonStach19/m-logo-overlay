# M Logo Overlay (`szs_mlogo`)

Aplikacja dla iDrive 7 (MGU), która **dorysowuje logo M na fabrycznych zegarach** (KOMBI). Jest dla hybryd plug-in,
w których logo M nie da się zakodować, a budowałem ją z myślą o X5 xDrive45e (G05). Poza logo wszystko zostaje
oryginałem BMW.

![Logo M na zegarach](docs/preview.png)

## Gdzie jest logo

Od wersji 0.2.0 logo ma **własne miejsce: tam, gdzie BMW pokazuje strzałkę skrętu**. Dzięki temu widżet BMW (muzyka,
komputer pokładowy, zasięg) zostaje na zegarach obok logo, i z mapą BMW, i z Waze. Gdy trwa trasa, logo zastępuje
strzałkę BMW albo robi jej miejsce, jak wolisz (ustawienie *BMW's turn arrow*).

To miejsce daje część **M Logo Place**, którą Store instaluje razem z aplikacją. To program `cluster-render` (ten, który
rysuje na zegarach dla wszystkich aplikacji) w wersji 0.10.0, nauczony tego jednego miejsca. Szczegóły:
[`native/szs-logo-slot`](native/szs-logo-slot/README.md).

Gdy w aucie działa inna wersja `cluster-render`, logo jest jak dawniej: nad mapą Waze, a bez Waze na całych zegarach. Na
całych zegarach BMW chowa swój widżet, więc jeśli jest dla Ciebie ważniejszy niż logo, ustaw *BMW's widget* na *Keep it*.

## Ustawienia (ekran centralny)

| Strona | Ustawienie | Co robi |
|---|---|---|
| Home | **M logo on the cluster** | włącza i wyłącza logo (domyślnie wyłączone) |
| Home | **Height** | wysokość logo, czyli o ile jego środek jest nad dolną krawędzią zegarów, od 20 do 700 px co 10 px (domyślnie 550) |
| Home | **Left / right** | przesunięcie logo w poziomie od środka zegarów, od −800 do +800 px co 10 px (domyślnie 0, czyli środek) |
| Home | **Size** | wysokość logo od 24 do 124 px (domyślnie 40) |
| Look | **Brightness** | jasność od 20 do 100 % |
| Look | **Shadow** | cień za logo: *Off*, *Light* (domyślnie: miękki cień w prawo i w dół) albo *Strong* (ciemna poświata dookoła, jak przy znaczku eDrive BMW) |
| Look | **When to show** | *Always*, *Not in Sport modes* albo *Sport and above* |
| Look | **BMW's turn arrow** | podczas trasy: *Logo instead* (domyślnie: logo w miejscu strzałki) albo *Keep it* (logo robi jej miejsce) |
| Look | **BMW's widget** | gdy logo nie ma własnego miejsca: *Logo first* (domyślnie) albo *Keep it* (logo tylko tam, gdzie widżet zostaje) |
| Safety | — | sygnały, miejsce logo, bezpieczniki |

Height i Left / right są zapisywane we własnym pliku aplikacji (`place.json`), a nie w ustawieniach iDrive: kit robi
z każdego ustawienia liczbowego listę w menu BMW (wiersz na wartość), a lista 73 wartości w 0.1.2 psuła pokrętło
w aplikacji. Zmieniasz je przyciskami − / + na Home, a logo przesuwa się od razu.

![Większe logo niżej (Height 360, Size 96)](docs/preview-big.png)

## Co ma pierwszeństwo przed logo

- **Ostrzeżenie BMW o pasach** używa tego samego miejsca co strzałka. Gdy BMW chce je pokazać, logo znika i wraca samo,
  kiedy ostrzeżenie zniknie.
- **Horology Cluster i M Hybrid Cluster**, czyli aplikacje z całymi własnymi zegarami: logo znika i wraca 5 s po nich.
  Małe wskaźniki (na przykład z Eco Quest) zostają obok logo.
- Plik `DISABLE` w folderze danych aplikacji wyłącza logo, a 5 błędów w ciągu 10 s wyłącza je do ponownego włączenia.

## Status

0.1.x działa w aucie (X5 xDrive45e). W 0.2.0 logo w miejscu strzałki, razem z widżetem i mapą BMW, było widać w aucie
w próbie bez trasy. Całość z trasą, Waze i ostrzeżeniem o pasach jest sprawdzona na komputerze, w aucie jeszcze nie.

## Instalacja i usuwanie

Dodaj to repo w MGU Store i zainstaluj **M Logo Overlay**. Potem: aplikacja → Home → *M logo on the cluster*. Jeśli masz
włączone logo M w Eco Quest, wyłącz je tam, żeby nie było dwóch.

Usuwanie: Store → M Logo Overlay → Remove, a potem M Logo Place → Remove, które przywraca zwykły `cluster-render`. Nie
zabijaj i nie restartuj aplikacji ręcznie.

## Dla programistów

```bash
tools/check.sh                      # składnia Node 8, przypięty klient cluster-render, testy
python3 tools/make-logo.py          # tools/m-logo.png -> apps/szs_mlogo/logo_px.js
node tools/preview.js <plik.png> [Height] [Size] [off|light|strong] [Left / right]
```

Logo to jeden mały obrazek (`apps/szs_mlogo/mlogo.js`), który aplikacja wysyła do `cluster-render` (`output.js`), a miejsce
wybiera `spot.js`.

## Logo i licencje

Logo M to znak towarowy BMW AG. Jest tu tylko po to, żeby właściciel auta BMW zobaczył je na własnych zegarach. To
nieoficjalna aplikacja, niezwiązana z BMW. Kod jest na licencji MIT (`LICENSE`, kit od pinguinooo/idrive7-apps),
`cluster_render_client.js` na MPL 2.0 (`apps/szs_mlogo/NOTICE`), a `native/szs-logo-slot` na GPL 3.0 lub nowszej, bo
zawiera zmieniony `cluster-render` Roberta Nisipeanu (`native/szs-logo-slot/package/NOTICE`, źródła w `source/`).
