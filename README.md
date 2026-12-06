# Trener F2L 3D

Aplikacja do nauki F2L (First Two Layers), drugiego etapu metody CFOP. Każdy z 41 przypadków z tabeli GAN „3x3 CFOP” można obejrzeć jako animację 3D krok po kroku, ze strzałką pokazującą następny ruch, opisem ruchu i przebiegiem algorytmu.

Strona po pierwszym wdrożeniu: `https://<twój-login>.github.io/f2l-trainer/`

## Co potrafi

- **41 przypadków z tabeli GAN**, każdy z algorytmem z tabeli i alternatywą tam, gdzie tabela ją podaje.
- **Przygotuj układ**: najkrótsza droga z ułożonych dwóch warstw do pozycji treningowej, też jako animacja.
- **Rozpoznawanie**: miniatura jak w tabeli, położenie i orientacja narożnika oraz krawędzi, wskazówka dla grupy przypadków.
- **Przebieg algorytmu**: co się dzieje po każdej grupie ruchów, łącznie z przypadkami, przez które algorytm przechodzi (np. 4 → 21 → 40).
- **Odtwarzacz**: start/pauza, krok w przód i wstecz, tempo, pętla i tryb ćwiczenia z ukrytymi ruchami rozwiązania (przygotowanie układu zostaje widoczne, żeby dało się ułożyć pozycję na kostce).
- **Nawigacja**: adres `#przypadek-N`, losowanie, siatka wszystkich przypadków, oznaczanie opanowanych (zapisywane w `localStorage` przeglądarki).

## Uruchomienie lokalnie

Wymagany Node.js 22.12 lub nowszy (CI używa wersji z `.nvmrc`, czyli 24).

```bash
npm ci
npm run dev                    # serwer deweloperski Vite
npm test                       # testy jednostkowe (Vitest)
npm run build                  # build produkcyjny do dist/
npx playwright install chromium
npm run test:e2e               # testy e2e na zbudowanej stronie (vite preview)
```

Żeby użyć do testów e2e już zainstalowanego Chrome zamiast pobierać Chromium: `PW_CHROMIUM_PATH=/ścieżka/do/chrome npm run test:e2e`.

## Pipeline (GitHub Actions)

Plik `.github/workflows/deploy.yml`:

| Zdarzenie | Job `build` | Job `deploy` |
|---|---|---|
| pull request | testy jednostkowe → build → testy e2e | — |
| push na `main`, ręczne uruchomienie | testy jednostkowe → build → testy e2e → artefakt Pages | publikacja na GitHub Pages |

- Testy e2e działają na tym samym buildzie, który trafia na Pages.
- Deploy rusza tylko wtedy, gdy wszystkie testy przeszły.
- Uprawnienia `pages: write` i `id-token: write` ma tylko job `deploy`; reszta workflow ma `contents: read`.
- Wdrożenia nie przerywają się nawzajem (grupa `pages`), a nowe uruchomienia na pull requestach anulują starsze.
- Akcje są przypięte do SHA commitów, a Dependabot raz w tygodniu proponuje aktualizacje akcji i zależności npm.
- Gdy testy e2e się nie powiodą, raport Playwright trafia do artefaktów uruchomienia.

## Pierwsze wdrożenie

GitHub Pages na darmowym planie wymaga repozytorium publicznego. Z katalogu repozytorium:

```bash
gh repo create f2l-trainer --public --source=. --remote=origin
gh api -X POST "repos/{owner}/{repo}/pages" -f build_type=workflow   # Pages ze źródłem „GitHub Actions”
git push -u origin main
```

Bez `gh`: utwórz puste repozytorium na GitHubie, w Settings → Pages → Build and deployment ustaw Source na „GitHub Actions”, dodaj remote i wypchnij `main`. Adres strony pojawi się w podsumowaniu uruchomienia workflow (środowisko `github-pages`) i w Settings → Pages.

## Struktura

```
index.html              znaczniki strony
src/main.js             odtwarzacz, nawigacja, siatka przypadków
src/scene.js            kostka 3D (three.js): obroty warstw, strzałka następnego ruchu, obracanie widoku
src/cube/core.js        model kostki i parser notacji, bez renderowania
src/cube/f2l.js         analiza F2L: nazwy, rozpoznanie, przebieg algorytmu i przygotowania
src/data/cases.js       41 przypadków przepisanych z tabeli GAN
src/data/setups.json    najkrótsze przygotowania (generowane: npm run setups)
scripts/solver.js       przeszukiwanie IDA* z bazami wzorców
tests/unit/             Vitest: notacja, wszystkie algorytmy z tabeli, przygotowania
tests/e2e/              Playwright: kostka 3D zgodna z modelem, nawigacja, układ na telefonie
```

## Jak liczone są przygotowania

Przygotowanie to najkrótsza sekwencja ruchów ścianami (obrót o 180° liczy się jako jeden ruch), która z ułożonych dwóch warstw tworzy dany przypadek. Solver przeszukuje stany 12 elementów F2L (krzyż, cztery krawędzie środkowej warstwy, cztery narożniki) algorytmem IDA* z bazami wzorców. Ostatnia warstwa jest pomijana, bo w F2L nie ma znaczenia. Spośród równie krótkich wariantów wybierany jest najwygodniejszy, z przewagą ruchów R, U i F.

`npm run setups` liczy wszystko od nowa (kilka sekund) i zapisuje `src/data/setups.json`. Test jednostkowy sprawdza, że żadne przygotowanie nie da się skrócić.

## Notacja

R, U, F, L, D, B to ściany: prawa, górna, przednia, lewa, dolna, tylna. Apostrof (`R'`) oznacza obrót przeciwnie do ruchu wskazówek zegara, `2` obrót o 180°. Małe litery (`r`, `l`, `d`) obracają dwie warstwy naraz, a `x`, `y`, `z` całą kostkę. Kolory są jak w tabeli: biały krzyż na dole, żółta góra, niebieski przód, czerwona prawa ściana.

## Diagnostyka

Dopisanie `?debug` do adresu udostępnia w konsoli obiekt `window.__f2l` (stan odtwarzacza i porównanie kostki 3D z modelem). Korzystają z niego testy e2e.

## Źródło

Układy i algorytmy pochodzą z [tabeli GAN 3x3 CFOP (F2L)](https://cdn.shopify.com/s/files/1/0703/2389/6537/files/gancube-classroom-3x3cfop-2.webp?v=1740620242).
