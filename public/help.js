// User guide in three languages. A section is { id, title, body }, where body is a list of
// paragraphs (string) and bullet lists (array of strings). **bold** is supported.

const pl = [
  { id: 'what', title: 'Czym jest KumoDesk', body: [
    'KumoDesk pomaga zdecydować, **co grać i jak**, na podstawie Ichimoku na świecach dziennych. Sam niczego nie kupuje ani nie sprzedaje – nie łączy się z brokerem. Zlecenia składasz samodzielnie, a w aplikacji tylko je odnotowujesz.',
    'Narzędzie nie jest poradą inwestycyjną. Pokazuje stan rynku według jawnych reguł; decyzja i ryzyko są Twoje.',
  ] },
  { id: 'start', title: 'Pierwsze kroki', body: [
    [
      'Kliknij **Odśwież dane** w prawym górnym rogu. Pierwsze pobranie trwa około 2 minut.',
      'W **Ustawienia → Kapitał** wpisz kapitał początkowy, walutę rachunku i domyślne ryzyko na pozycję.',
      'W **Ustawienia → Ryzyko** ustaw limity: łączne ryzyko, ekspozycja na walutę, ryzyko pojedynczej pozycji.',
      'W **Ustawienia → Powiadomienia** wpisz serwer SMTP i wyślij wiadomość testową, jeśli chcesz dostawać raporty e-mailem.',
      'W **Ustawienia → Instrumenty** wyłącz kategorie, których nie grasz (np. spółki S&P 500) – jednym kliknięciem.',
    ],
    'Od tej chwili aplikacja sama pobiera dane po zamknięciu każdej grupy rynków i przelicza analizę.',
  ] },
  { id: 'modes', title: 'Dwa widoki: Pro i Basic', body: [
    'W prawym górnym rogu, obok języka, jest przełącznik **Basic / Pro**. Wybór jest zapamiętywany w przeglądarce.',
    [
      '**Pro** (domyślny) – pełny widok: kafelki rynku, lejek, siła walut, sesje, ranking i tabela wszystkich instrumentów.',
      '**Basic** – widok uproszczony. Jedno zdanie o tym, czy dziś w ogóle grać, oraz **najwyżej trzy instrumenty**: główny wybór i dwie alternatywy. Przy każdym: kupić czy sprzedać, krótkie uzasadnienie, ostatnia cena i stop.',
    ],
    'Basic pokazuje tylko instrumenty z decyzją „graj”, pomija te skorelowane z lepszym wyborem i te, na których masz już pozycję. Jeśli nic nie spełnia warunków, zobaczysz komunikat, że dziś nie ma nic do grania – to też jest informacja.',
    'Oba widoki korzystają z tej samej analizy. Basic niczego nie liczy inaczej, tylko pokazuje mniej.',
  ] },
  { id: 'routine', title: 'Codzienna praca', body: [
    [
      '**Po zamknięciu rynku** otwórz Dashboard (albo przeczytaj raport e-mail). Analiza używa wyłącznie zamkniętych świec dziennych.',
      'Sprawdź **tryb operacyjny** i Matrix Score: czy rynek w ogóle daje przewagę.',
      'Przejrzyj **Główny cel** i **Najlepsze setupy**. Kliknij instrument, aby zobaczyć wykres, plan i drogę przez lejek.',
      'Jeśli otwierasz pozycję u brokera, kliknij **Dodaj do otwartych pozycji** na stronie instrumentu.',
      '**W ciągu dnia** aplikacja co 4 godziny sprawdza otwarte pozycje na świecach H4 i mówi, co z nimi zrobić.',
      'Po zamknięciu pozycji u brokera kliknij **Zamknij pozycję** w Portfelu – wynik trafi do historii i statystyk kapitału.',
    ],
  ] },
  { id: 'dashboard', title: 'Jak czytać Dashboard', body: [
    '**Kafelki u góry** opisują cały rynek:',
    [
      '**Reżim rynku** – trendowy, rotacyjny albo konsolidacja. W konsolidacji wybicia często zawodzą.',
      '**Klimat** – risk-on (silne waluty carry: AUD, NZD, CAD) albo risk-off (silne bezpieczne: JPY, CHF, USD).',
      '**Tryb egzekucji** – ofensywny, selektywny lub defensywny. Wynika z Matrix Score.',
      '**Zgodność W1/D1** – jaka część sygnałów dziennych zgadza się z tygodniem.',
      '**Symetria** – jaka część sygnałów walutowych ma poparcie w całym koszyku walut.',
      '**Ryzyko portfela** – OK, UWAGA lub BLOKADA według Twoich limitów.',
      '**Matrix Score** – ocena 0–100: od 70 tryb ofensywny, od 45 selektywny, poniżej defensywny.',
    ],
    '**Lejek decyzyjny** pokazuje, ile instrumentów zostaje po każdym z dziewięciu etapów. Kliknij etap, aby tabela na dole pokazała, co na nim odpadło.',
    '**Siła walut** to średni wynik Ichimoku każdej waluty ze wszystkich jej par (od −10 do +10). Najlepsze pary to silna waluta przeciw słabej.',
    '**Przepływ sesji** pokazuje, która waluta była najsilniejsza i najsłabsza w ostatniej sesji Sydney, Tokio, Londynu i Nowego Jorku. To kontekst, nie sygnał.',
    '**Zagrożenia** zbierają ostrzeżenia: naruszony stop, odwrócony sygnał, przekroczone limity.',
  ] },
  { id: 'closed', title: 'Analiza tylko na zamkniętych świecach', body: [
    'Wszystkie oceny, klasy i decyzje liczone są **wyłącznie na zamkniętych świecach dziennych**. Świeca, która jeszcze trwa, nie jest brana pod uwagę – w ciągu dnia jej kształt się zmienia i sygnał mógłby pojawiać się i znikać.',
    'W praktyce oznacza to, że **dzisiejsza analiza opiera się na świecy z wczoraj** (ostatniej zamkniętej). Nowa analiza powstaje dopiero po końcu handlu danej grupy rynków, o godzinie ustawionej w grupach czasowych.',
    'Na stronie instrumentu nad wykresem są dwa przyciski:',
    [
      '**Wykres użyty do analizy** – dokładnie te świece, na których policzono ocenę. To on uzasadnia decyzję.',
      '**Wykres obecny** – to samo plus świeca, która jeszcze trwa (rysowana samym obrysem), ze świeżo pobranymi danymi. Służy do podglądu, co dzieje się teraz; nie zmienia ocen.',
    ],
    'Ta sama zasada dotyczy prowadzenia pozycji: zalecenia co 4 godziny liczone są na zamkniętych świecach H4.',
  ] },
  { id: 'grades', title: 'Wynik, klasy i decyzje', body: [
    'Każdy instrument dostaje **wynik Ichimoku od −10 do +10** na D1 i na W1. Składają się na niego: cena względem chmury (±3), Tenkan względem Kijun (±2), Chikou (±2), cena względem Kijun (±1), kolor chmury przyszłej (±1), nachylenie Kijun (±1).',
    '**Okazja 0–10** łączy wynik D1, zgodność z W1 i symetrię, minus kara za przegrzanie (cena daleko od Kijun).',
    [
      '**Klasa A** – setup główny: okazja co najmniej 8, W1 zgodny, cena i Chikou poza chmurą, czysta symetria, brak przegrzania, zgodnie z klimatem.',
      '**Klasa B** – setup warunkowy: okazja co najmniej 6,5, bez konfliktu interwałów.',
      '**Klasa C** – obserwacja: kierunek jest, jakość za słaba.',
      '**Klasa D** – brak transakcji.',
    ],
    'Decyzja: **GRAJ** (A zawsze, B gdy tryb nie jest defensywny), **OBSERWUJ** (C albo zablokowany portfel), **CZEKAJ** (D).',
    'Znak **≈** przy setupie oznacza korelację: gra tę samą walutę w tę samą stronę co lepszy setup. Nie dubluj ryzyka.',
  ] },
  { id: 'instrument', title: 'Strona instrumentu', body: [
    [
      '**Wykres Ichimoku** z przełącznikiem D1 / H4 (H4 pojawia się dla instrumentów z otwartą pozycją). Najedź kursorem, aby zobaczyć wartości.',
      '**Droga przez lejek** – dziewięć etapów ze statusem i powodem. Tu widać, dlaczego instrument odpadł albo przeszedł.',
      '**Plan** – warunek wejścia, poziom unieważnienia i proponowany stop, plus poziomy Tenkan, Kijun, chmury i ATR.',
      '**Wynik D1 w czasie** – jak długo trwa obecny kierunek.',
      '**Składowe wyniku** D1 i W1 – z czego dokładnie wynika ocena.',
    ],
  ] },
  { id: 'tools', title: 'Lista obserwacyjna, alerty, odtwarzanie i lista kontrolna', body: [
    'Cztery narzędzia pomagają przejść od „ciekawe” do „gram”, bez składania zleceń za Ciebie:',
    [
      '**Lista obserwacyjna** (u góry Dashboardu) ma trzy kolumny: **Rokuje**, **Sprawdzamy**, **Do grania**. Aplikacja sama dodaje najlepsze setupy i przesuwa je po każdej analizie; możesz też dodawać instrumenty ręcznie (przycisk „Obserwuj” na stronie instrumentu albo „+ Dodaj”), przeciągać karty i dopisywać notatki. Wpisy ruszane ręcznie automat tylko przesuwa do przodu, nigdy ich nie usuwa.',
      '**Alerty cenowe** (strona instrumentu): wybierz poziom – Kijun, Tenkan, krawędź chmury, stop z planu albo dowolną cenę, także klikając w wykres – a dostaniesz dzwonek, push i e-mail, gdy cena go przekroczy.',
      '**Odtwarzanie historii** (nad wykresem D1): wybierz punkt w przeszłości i przewijaj świeca po świecy lub z prędkością 1–10×. Wszystko po wybranej świecy jest ukryte, tak jak wtedy – dobre do ćwiczenia czytania chmury i sprawdzania, jak wyglądał sygnał w chwili, gdy się pojawił.',
      '**Lista kontrolna przed wejściem** (strona instrumentu i bilet pozycji): automatyczne kontrole danych, stopa, przegrzania, limitów i historii sygnałów oraz Twoje potwierdzenia (koszty, strata na stopie, wejście na kolejnej sesji, zasady wyłączenia).',
      '**Nauka** (osobna zakładka): samouczek i FAQ – R, wielkość pozycji, metryki, 12 pułapek backtestu i lista kontrolna.',
    ],
  ] },
  { id: 'ai', title: 'Agent AI i Live trading (eksperymentalne)', body: [
    'Dwie eksperymentalne funkcje, domyślnie wyłączone:',
    [
      '**Agent AI** (menu „AI”): asystent Claude albo ChatGPT, który czyta analizy KumoDesk, odpowiada na pytania i – w granicach poziomu kontroli – dodaje wpisy do listy obserwacyjnej, ustawia alerty cenowe i zapisuje pomysły transakcji. Poziomy: **tylko odczyt**, **z zatwierdzaniem** (każda zmiana czeka na Twoje „zatwierdź”), **automatyczny** (listy i alerty zmienia sam) i **samodzielny** (dodatkowo sam przyjmuje pomysły transakcji, ale tylko gdy lista kontrolna jest czysta, nie masz pozycji w instrumencie, ryzyko mieści się w limitach i nie wyczerpano dziennego limitu; dostajesz powiadomienie). Na niższych poziomach pomysły transakcji czekają na Twoją decyzję. Agent nigdy nie składa zleceń ani nie zmienia ustawień, kont i pozycji – zlecenie u brokera zawsze składasz Ty.',
      'Na Dashboardzie jest duży przycisk **„Użyj AI”** / **„Nie używaj AI”** – to Twój włącznik: gdy jest wyłączony, agent nic nie robi (żadnych przeglądów ani zmian). Pozostałe ustawienia robi superadministrator w **Ustawienia → AI**: dostawca, klucz API, model, poziom kontroli, dzienny limit zapytań i opcjonalny codzienny przegląd po pierwszej analizie. Abonament Claude albo ChatGPT Plus nie daje dostępu przez API – potrzebny jest osobny klucz API, rozliczany za zużycie. Klucz jest zapisany w bazie i nigdy nie wraca do przeglądarki.',
      '**Live trading** (menu, po włączeniu w **Ustawienia → Ogólne**): wpisujesz adres swojego brokera, a pozycja menu otwiera stronę z przyciskiem do brokera i gotowym poleceniem dla asystenta w przeglądarce (np. Claude w Chrome). Polecenie każe przygotować zlecenie i zatrzymać się przed ostatnim kliknięciem. KumoDesk niczego nie wykonuje ani nie steruje rozszerzeniem – to Ty zatwierdzasz zlecenie. Zacznij od rachunku demo. Broker możesz otworzyć w osobnym oknie obok KumoDesk i zamknąć je jednym kliknięciem po wykonaniu zlecenia; kursor i kliknięcia w tym oknie wykonuje samo rozszerzenie Chrome.',
      '**Skąd pochodzi pozycja**: przy każdej otwartej pozycji i transakcji jest znaczek – ✋ (otwarta ręcznie) albo 🤖 AI (otwarta z pomysłu agenta, przyciskiem „Otwórz pozycję” po wykonaniu zlecenia u brokera). W Kapitale widać osobno wyniki pozycji ręcznych i z pomysłów AI.',
    ],
  ] },
  { id: 'positions', title: 'Pozycje i prowadzenie na H4', body: [
    'Przycisk **Dodaj do otwartych pozycji** otwiera okno jak u brokera: kierunek, ryzyko w % kapitału i stop. Cena wejścia jest pobierana z API w chwili zapisu. **To tylko wpis na listę** – zlecenie u brokera składasz sam.',
    'Co 4 godziny (00, 04, 08, 12, 16, 20 UTC) aplikacja ocenia każdą pozycję na zamkniętych świecach H4:',
    [
      '**TRZYMAJ** – H4 i D1 wspierają pozycję.',
      '**PODCIĄGNIJ STOP** – pozycja jest co najmniej 1R na plusie; proponowany stop za Kijun H4.',
      '**ZREALIZUJ CZĘŚĆ** – trend trwa, ale cena jest mocno rozciągnięta.',
      '**ZACIEŚNIJ STOP** – H4 zamknął się po złej stronie Kijun albo sygnał dzienny wygasł.',
      '**ZMNIEJSZ POZYCJĘ** – H4 w pełni przeciw pozycji, choć D1 jeszcze ją wspiera.',
      '**ZAMKNIJ** – naruszony stop, odwrócony sygnał dzienny albo H4 przeciw bez wsparcia D1.',
    ],
    'Proponowany stop przesuwa się tylko w stronę zysku. Przycisk **Ustaw proponowany stop** zapisuje go w aplikacji – u brokera zmieniasz go sam.',
  ] },
  { id: 'capital', title: 'Zamykanie pozycji i kapitał', body: [
    'W Portfelu kliknij **Zamknij pozycję**. Cena wyjścia jest podpowiadana z API – popraw ją na faktyczną. Możesz też wpisać dokładny wynik kwotowy z rachunku.',
    'Wynik w **R** to zysk lub strata w jednostkach początkowego ryzyka: +2R oznacza zysk dwa razy większy niż ryzykowana kwota.',
    '**Ustawienia → Kapitał** pokazuje kapitał początkowy i obecny, zysk, średni wynik na zagranie, skuteczność, profit factor, maksymalne obsunięcie, krzywą kapitału i tabelę wszystkich zagrań.',
    'Wynik pieniężny liczony jest jako kapitał przed zagraniem × ryzyko % × wynik w R. Nie zawiera spreadów, prowizji ani swapów.',
  ] },
  { id: 'settings', title: 'Ustawienia w skrócie', body: [
    [
      '**Grupy czasowe** – każdy rynek kończy dzień o innej godzinie. Grupa ma godzinę końca handlu i strefę czasową; po niej aplikacja pobiera dane i analizuje instrumenty z tej grupy.',
      '**Instrumenty** – pogrupowane w kategorie, które włączasz i wyłączasz jednym kliknięciem. Własny instrument dodajesz, podając symbol źródła danych i grupę czasową.',
      '**Dane rynkowe** – wybór źródła (domyślnie Yahoo Finance, alternatywnie Twelve Data lub Stooq) i źródła zapasowego.',
      '**Ichimoku i ocena** – okresy 9 / 26 / 52 oraz progi oceny; tu też wyłączysz analizę H4 i sesji.',
      '**Powiadomienia** – SMTP, raport po analizie grupy, alerty o nowych setupach i o zmianie zalecenia dla pozycji.',
    ],
  ] },
  { id: 'bell', title: 'Dzwonek z powiadomieniami', body: [
    'Dzwonek w prawym górnym rogu zbiera te same zdarzenia, które trafiają do e-maili – działa także wtedy, gdy SMTP nie jest skonfigurowany. Czerwona liczba to nowe, nieprzeczytane powiadomienia.',
    [
      '**Analiza gotowa** – po automatycznej analizie każdej grupy rynków: tryb, Matrix Score i co jest do grania.',
      '**Nowy setup, awans lub utrata setupu** – gdy instrument wchodzi do klasy A/B, awansuje albo z niej wypada.',
      '**Zmiana reżimu lub trybu egzekucji** rynku.',
      '**Pozycje** – zmiana zalecenia H4 (np. zacieśnij stop, zamknij), odwrócony sygnał, naruszony stop.',
    ],
    'Kliknięcie powiadomienia otwiera instrument. Otwarcie dzwonka oznacza powiadomienia jako przeczytane; pełna lista jest w zakładce Historia.',
  ] },
  { id: 'scalable', title: 'Blok Scalable i własne listy instrumentów', body: [
    'W **Ustawienia → Instrumenty** jest kategoria **Scalable**: około 120 popularnych instrumentów dostępnych u brokera Scalable Capital – ETF-y, akcje europejskie i amerykańskie oraz kryptowaluty. Jest **domyślnie wyłączona**; włączasz ją jednym kliknięciem „Włącz wszystkie” albo pojedynczo.',
    'To wybór najpopularniejszych instrumentów, nie pełna oferta brokera. Scalable ma tysiące akcji i ETF-ów oraz setki tysięcy instrumentów pochodnych – analizowanie ich wszystkich codziennie przekracza limity darmowego źródła danych.',
    'Brakujące instrumenty dodasz przyciskiem **Importuj listę**: wklejasz symbole (jeden w linii, opcjonalnie z nazwą po średniku), wybierasz kategorię i grupę czasową. Każdy aktywny instrument to jedno zapytanie przy odświeżaniu, więc włączaj tylko to, co faktycznie grasz.',
    'Kryptowaluty mają własną grupę czasową: handel trwa całą dobę, więc świeca dzienna zamyka się o północy UTC, także w weekendy.',
  ] },
  { id: 'accounts', title: 'Logowanie, użytkownicy, udostępnianie i wiadomości', body: [
    'Przy **pierwszym uruchomieniu** aplikacja prosi o utworzenie konta administratora. Tym loginem i hasłem logujesz się później. Hasła są przechowywane wyłącznie jako skrót, a sesja trwa 30 dni.',
    [
      '**Administrator** zarządza kontami (**Ustawienia → Użytkownicy**) i ustawieniami serwera: danymi, instrumentami, grupami czasowymi, SMTP i wyglądem. Administratorów może być wielu.',
      '**Użytkownik** korzysta z analizy i prowadzi własny portfel, ale nie zmienia ustawień serwera.',
      '**Każde konto ma własne**: otwarte pozycje, historię zagrań, kapitał, limity ryzyka, powiadomienia o pozycjach i wiadomości. Analiza rynku jest wspólna.',
    ],
    '**Udostępnianie portfela:** w zakładce Portfel zaznacz „Udostępnij mój portfel” i wybierz osoby. Zobaczą Twoje otwarte pozycje, wyniki i wszystkie zagrania – tylko do odczytu. Odznaczenie natychmiast odbiera dostęp.',
    '**Udostępnianie pojedynczego zagrania:** w **Ustawienia → Kapitał**, na końcu wiersza zagrania, kliknij ikonę udostępniania, wybierz osobę i dopisz wiadomość. Odbiorca dostaje kartę zagrania w wiadomościach.',
    '**Wiadomości:** koperta obok dzwonka otwiera rozmowy z innymi użytkownikami; liczba przy kopercie to nieprzeczytane wiadomości.',
    '**Moje konto** (menu z Twoim loginem lub Ustawienia → Ogólne): adres e-mail do powiadomień o pozycjach i zmiana hasła. Zmiana hasła wylogowuje pozostałe urządzenia.',
    'Zapomniane hasło resetuje administrator w managerze użytkowników. Jeśli nie ma dostępu żaden administrator, hasło zmienia się z wiersza poleceń serwera – opis jest w README.',
  ] },
  { id: 'more', title: 'Bezpieczeństwo, skuteczność i dodatki', body: [
    [
      '**Weryfikacja dwuetapowa** – nowe konta konfigurują kod z aplikacji uwierzytelniającej zaraz po pierwszym logowaniu; pozostałe włączają go w Ustawienia → Ogólne. „Pamiętaj to urządzenie” pomija kod przez 90 dni. Zapisz kody zapasowe – każdy działa raz, gdy nie masz telefonu.',
      '**Zielone światło i wynik od sygnału** – w tabeli instrumentów widać, kiedy instrument dostał decyzję „graj” i ile dałoby wejście zaraz po sygnale zgodnie z planem (stop z planu; koniec na stopie albo gdy kierunek wygasa lub się odwraca).',
      '**Skuteczność algorytmu** – w Portfelu: w ilu przypadkach sygnał skończył się zyskiem, a w ilu stratą, osobno dla klas A i B. To test reguł na danych z ostatniego roku, bez spreadów i prowizji – nie obietnica.',
      '**Ceny na żywo** – otwarte pozycje pokazują bieżącą cenę i wynik, odświeżane co kilkanaście sekund. Analiza wyboru zagrań zostaje na zamkniętych świecach.',
      '**Grupy i załączniki** – administrator tworzy grupy czatu; do wiadomości można dołączyć plik do 5 MB, a grafiki otwierają się w podglądzie.',
      '**Powiadomienia push** – włączasz je osobno na każdym urządzeniu w Ustawienia → Ogólne; przeglądarka zapyta o zgodę. Wymagają otwierania aplikacji przez HTTPS.',
      '**Logi** – Ustawienia → Logi: logowania, pozycje, przebiegi analizy, błędy danych i zmiany ustawień, z filtrem rodzaju.',
      '**Motywy** – administrator wybiera motyw Zwykły, Anime, Cosplay albo Własny z wgranymi obrazkami.',
    ],
  ] },
  { id: 'limits', title: 'Ograniczenia, o których warto pamiętać', body: [
    [
      'Yahoo Finance to źródło nieoficjalne: może przestać działać lub zwrócić błędne dane. Przy podejrzanych świecach porównaj z wykresem brokera.',
      'Świeca dzienna walut z Yahoo kończy się o północy czasu londyńskiego, nie o 17:00 w Nowym Jorku.',
      'Metale to kontrakty terminowe (np. złoto GC=F), nie ceny spot.',
      'Ceny w aplikacji mogą różnić się od cen u Twojego brokera.',
      'Aplikacja ma własne logowanie, ale ruch nie jest szyfrowany – poza siecią lokalną wystawiaj ją tylko przez proxy z HTTPS.',
    ],
  ] },
];

const en = [
  { id: 'what', title: 'What KumoDesk is', body: [
    'KumoDesk helps you decide **what to trade and how**, using Ichimoku on daily candles. It never buys or sells anything – it is not connected to a broker. You place orders yourself and only log them in the app.',
    'The tool is not investment advice. It shows the state of the market according to explicit rules; the decision and the risk are yours.',
  ] },
  { id: 'start', title: 'Getting started', body: [
    [
      'Click **Refresh data** in the top right corner. The first download takes about 2 minutes.',
      'In **Settings → Capital** enter your starting capital, account currency and default risk per position.',
      'In **Settings → Risk** set the limits: total risk, per-currency exposure, per-position risk.',
      'In **Settings → Notifications** enter your SMTP server and send a test message if you want reports by e-mail.',
      'In **Settings → Instruments** switch off the categories you do not trade (e.g. S&P 500 stocks) – with one click.',
    ],
    'From then on the app downloads data after each market group closes and recalculates the analysis on its own.',
  ] },
  { id: 'modes', title: 'Two views: Pro and Basic', body: [
    'In the top right corner, next to the language, there is a **Basic / Pro** switch. The choice is remembered in your browser.',
    [
      '**Pro** (default) – the full view: market tiles, funnel, currency strength, sessions, ranking and the table of all instruments.',
      '**Basic** – the simplified view. One sentence on whether to trade at all today, and **at most three instruments**: the main pick and two alternatives. For each: buy or sell, a short reason, the last price and the stop.',
    ],
    'Basic shows only instruments with a “trade” decision, skips those correlated with a better pick and those you already hold. If nothing qualifies you will see that there is nothing to trade today – that is information too.',
    'Both views use the same analysis. Basic calculates nothing differently, it just shows less.',
  ] },
  { id: 'routine', title: 'Daily routine', body: [
    [
      '**After the market closes** open the Dashboard (or read the e-mail report). The analysis uses closed daily candles only.',
      'Check the **operating mode** and Matrix Score: does the market offer an edge at all.',
      'Go through the **Primary target** and **Best setups**. Click an instrument to see its chart, plan and path through the funnel.',
      'If you open a position at your broker, click **Add to open positions** on the instrument page.',
      '**During the day** the app checks open positions on H4 candles every 4 hours and tells you what to do with them.',
      'After closing a position at your broker, click **Close position** in Portfolio – the result goes into the history and capital statistics.',
    ],
  ] },
  { id: 'dashboard', title: 'Reading the Dashboard', body: [
    '**The tiles at the top** describe the whole market:',
    [
      '**Market regime** – trending, rotational or ranging. In a range, breakouts often fail.',
      '**Climate** – risk-on (strong carry currencies: AUD, NZD, CAD) or risk-off (strong safe havens: JPY, CHF, USD).',
      '**Execution mode** – offensive, selective or defensive. It follows from the Matrix Score.',
      '**W1/D1 alignment** – the share of daily signals that agree with the weekly chart.',
      '**Symmetry** – the share of currency signals backed by the whole currency basket.',
      '**Portfolio risk** – OK, CAUTION or BLOCK according to your limits.',
      '**Matrix Score** – a 0–100 rating: offensive from 70, selective from 45, defensive below.',
    ],
    'The **decision funnel** shows how many instruments are left after each of nine stages. Click a stage and the table at the bottom shows what dropped out there.',
    '**Currency strength** is the mean Ichimoku score of each currency across all its pairs (−10 to +10). The best pairs set a strong currency against a weak one.',
    '**Session flow** shows which currency was strongest and weakest in the latest Sydney, Tokyo, London and New York session. It is context, not a signal.',
    '**Threats** collect warnings: a breached stop, a reversed signal, exceeded limits.',
  ] },
  { id: 'closed', title: 'Analysis on closed candles only', body: [
    'All ratings, grades and decisions are calculated **on closed daily candles only**. A candle that is still in progress is ignored – its shape changes during the day and a signal could appear and disappear.',
    'In practice this means **today\'s analysis rests on yesterday\'s candle** (the last closed one). A new analysis is produced only after the end of trading for a market group, at the time set in the time groups.',
    'On the instrument page there are two buttons above the chart:',
    [
      '**Chart used for the analysis** – exactly the candles the rating was calculated on. This is the chart that justifies the decision.',
      '**Current chart** – the same plus the candle still in progress (drawn as an outline), with freshly downloaded data. It is for seeing what is happening now; it does not change the ratings.',
    ],
    'The same rule applies to position management: the advice every 4 hours is calculated on closed H4 candles.',
  ] },
  { id: 'grades', title: 'Score, grades and decisions', body: [
    'Every instrument gets an **Ichimoku score from −10 to +10** on D1 and on W1. It is made of: price vs the cloud (±3), Tenkan vs Kijun (±2), Chikou (±2), price vs Kijun (±1), future cloud colour (±1), Kijun slope (±1).',
    '**Opportunity 0–10** combines the D1 score, agreement with W1 and symmetry, minus a penalty for overextension (price far from Kijun).',
    [
      '**Grade A** – primary setup: opportunity at least 8, W1 agrees, price and Chikou clear of the cloud, clean symmetry, not overextended, in line with the climate.',
      '**Grade B** – conditional setup: opportunity at least 6.5, no timeframe conflict.',
      '**Grade C** – watch: there is a direction but quality is too weak.',
      '**Grade D** – no trade.',
    ],
    'Decision: **TRADE** (A always, B unless the mode is defensive), **WATCH** (C, or a blocked portfolio), **WAIT** (D).',
    'The **≈** mark next to a setup means correlation: it trades the same currency in the same direction as a better setup. Do not double the risk.',
  ] },
  { id: 'instrument', title: 'The instrument page', body: [
    [
      '**Ichimoku chart** with a D1 / H4 switch (H4 appears for instruments with an open position). Hover to read the values.',
      '**Path through the funnel** – nine stages with status and reason. This is where you see why an instrument dropped out or passed.',
      '**Plan** – entry trigger, invalidation level and suggested stop, plus Tenkan, Kijun, cloud and ATR levels.',
      '**D1 score over time** – how long the current direction has lasted.',
      '**Score components** for D1 and W1 – exactly what the rating is made of.',
    ],
  ] },
  { id: 'tools', title: 'Watch list, alerts, replay and the checklist', body: [
    'Four tools help you get from “interesting” to “I trade” without placing orders for you:',
    [
      'The **watch list** (top of the Dashboard) has three columns: **Promising**, **Verifying**, **Ready to trade**. The app adds the best setups itself and moves them after every analysis; you can also add instruments by hand (the “Watch” button on the instrument page or “+ Add”), drag cards and add notes. Entries you touch by hand are only moved forward by the automation, never removed.',
      '**Price alerts** (instrument page): pick a level – Kijun, Tenkan, a cloud edge, the plan’s stop or any price, also by clicking the chart – and you get the bell, push and e-mail when the price crosses it.',
      '**History replay** (above the D1 chart): pick a point in the past and play on candle by candle or at 1–10× speed. Everything after the chosen candle is hidden, as it was then – good for practising reading the cloud and for seeing how a signal looked when it appeared.',
      'The **pre-trade checklist** (instrument page and position ticket): automatic checks of the data, the stop, overextension, limits and signal history, plus your own confirmations (costs, loss at the stop, entering on the next session, shut-down rules).',
      '**Learn** (a separate tab): a tutorial and FAQ – R, position size, metrics, the 12 backtesting pitfalls and the checklist.',
    ],
  ] },
  { id: 'ai', title: 'AI agent and Live trading (experimental)', body: [
    'Two experimental features, off by default:',
    [
      'The **AI agent** (menu “AI”): a Claude or ChatGPT assistant that reads KumoDesk’s analyses, answers questions and – within its control level – adds watch-list entries, sets price alerts and records trade ideas. Levels: **read-only**, **with approval** (every change waits for your “approve”), **automatic** (it changes lists and alerts by itself) and **autonomous** (it also accepts trade ideas by itself, but only when the checklist is clean, you hold no position in the instrument, the risk fits your limits and the daily cap is not used up; you get a notification). On the lower levels trade ideas wait for your decision. The agent never places orders or changes settings, accounts or positions – you always place the order at your broker.',
      'On the Dashboard a big **“Use AI” / “Do not use AI”** button is your own switch: while it is off the agent does nothing (no reviews, no changes). The rest is set up by the super administrator in **Settings → AI**: provider, API key, model, control level, a daily request limit and an optional daily review after the first analysis. A Claude subscription or ChatGPT Plus does not give API access – you need a separate API key, billed by usage. The key is stored in the database and never comes back to the browser.',
      '**Live trading** (menu, once switched on in **Settings → General**): you enter your broker’s address, and the menu item opens a page with a button to the broker and a ready instruction for a browser assistant (e.g. Claude in Chrome). The instruction tells it to prepare the order and stop before the last click. KumoDesk executes nothing and does not control the extension – you confirm the order. Start with a demo account. You can open the broker in a separate window beside KumoDesk and close it with one click once the order is filled; the cursor movements and clicks in that window are done by the Chrome extension itself.',
      '**Where a position came from**: every open position and trade has a mark – ✋ (opened by hand) or 🤖 AI (opened from an agent idea, with the “Open position” button after the order was filled at the broker). Capital shows the results of by-hand positions and AI-idea positions separately.',
    ],
  ] },
  { id: 'positions', title: 'Positions and H4 management', body: [
    'The **Add to open positions** button opens a broker-style ticket: direction, risk in % of capital and a stop. The entry price is fetched from the API when you save. **This is only a list entry** – you place the order at your broker yourself.',
    'Every 4 hours (00, 04, 08, 12, 16, 20 UTC) the app rates each position on closed H4 candles:',
    [
      '**HOLD** – H4 and D1 support the position.',
      '**TRAIL STOP** – the position is at least 1R in profit; suggested stop behind the H4 Kijun.',
      '**TAKE PARTIAL PROFIT** – the trend continues but price is heavily stretched.',
      '**TIGHTEN STOP** – H4 closed on the wrong side of Kijun, or the daily signal faded.',
      '**REDUCE POSITION** – H4 fully against the position while D1 still supports it.',
      '**CLOSE** – stop breached, daily signal reversed, or H4 against without D1 support.',
    ],
    'A suggested stop only ever moves in your favour. The **Apply suggested stop** button saves it in the app – you change it at your broker yourself.',
  ] },
  { id: 'capital', title: 'Closing positions and capital', body: [
    'In Portfolio click **Close position**. The exit price is suggested from the API – correct it to your real fill. You can also enter the exact money result from your account.',
    'A result in **R** is profit or loss in units of the initial risk: +2R means a profit twice the amount risked.',
    '**Settings → Capital** shows starting and current capital, profit, average result per trade, win rate, profit factor, maximum drawdown, the equity curve and a table of every trade.',
    'The money result is calculated as capital before the trade × risk % × result in R. It does not include spreads, commissions or swaps.',
  ] },
  { id: 'settings', title: 'Settings in brief', body: [
    [
      '**Time groups** – every market ends its day at a different time. A group has an end-of-trading time and a time zone; after it the app downloads data and analyses the instruments in that group.',
      '**Instruments** – organised in categories you switch on and off with one click. Add your own instrument by giving its data-source symbol and a time group.',
      '**Market data** – choice of source (Yahoo Finance by default, alternatively Twelve Data or Stooq) and a fallback source.',
      '**Ichimoku & scoring** – the 9 / 26 / 52 periods and scoring thresholds; H4 and session analysis are switched off here too.',
      '**Notifications** – SMTP, a report after each group analysis, alerts on new setups and on changed advice for positions.',
    ],
  ] },
  { id: 'bell', title: 'The notification bell', body: [
    'The bell in the top right corner collects the same events that go out by e-mail – it also works when SMTP is not configured. The red number is the count of new, unread notifications.',
    [
      '**Analysis ready** – after the automatic analysis of each market group: mode, Matrix Score and what there is to trade.',
      '**New setup, upgrade or lost setup** – when an instrument enters grade A/B, moves up or drops out.',
      '**Change of market regime or execution mode**.',
      '**Positions** – changed H4 advice (e.g. tighten stop, close), a reversed signal, a breached stop.',
    ],
    'Clicking a notification opens the instrument. Opening the bell marks notifications as read; the full list is on the History page.',
  ] },
  { id: 'scalable', title: 'The Scalable block and your own instrument lists', body: [
    'In **Settings → Instruments** there is a **Scalable** category: about 120 popular instruments available at the broker Scalable Capital – ETFs, European and US stocks and cryptocurrencies. It is **switched off by default**; enable it with one click on “Enable all” or one instrument at a time.',
    'It is a selection of the most popular instruments, not the broker\'s full offering. Scalable lists thousands of stocks and ETFs and hundreds of thousands of derivatives – analysing all of them daily exceeds the limits of a free data source.',
    'Add missing instruments with **Import a list**: paste symbols (one per line, optionally with a name after a semicolon), choose a category and a time group. Every active instrument costs one request per refresh, so enable only what you actually trade.',
    'Cryptocurrencies have their own time group: they trade around the clock, so the daily candle closes at midnight UTC, weekends included.',
  ] },
  { id: 'accounts', title: 'Signing in, users, sharing and messages', body: [
    'On the **first launch** the app asks you to create the administrator account. You sign in with that username and password afterwards. Passwords are stored only as a hash and a session lasts 30 days.',
    [
      'An **administrator** manages accounts (**Settings → Users**) and server settings: data, instruments, time groups, SMTP and appearance. There can be several administrators.',
      'A **user** uses the analysis and keeps their own portfolio but cannot change server settings.',
      '**Every account has its own**: open positions, trade history, capital, risk limits, position notifications and messages. The market analysis is shared.',
    ],
    '**Sharing a portfolio:** on the Portfolio page tick “Share my portfolio” and choose people. They see your open positions, results and all trades – read-only. Unticking removes access immediately.',
    '**Sharing a single trade:** in **Settings → Capital**, at the end of a trade row, click the share icon, choose a person and add a message. The recipient gets the trade card in their messages.',
    '**Messages:** the envelope next to the bell opens conversations with other users; the number on the envelope counts unread messages.',
    '**My account** (the menu with your username, or Settings → General): the e-mail address for position notifications and the password change. Changing the password signs out your other devices.',
    'A forgotten password is reset by an administrator in the user manager. If no administrator can sign in, the password is changed from the server command line – see the README.',
  ] },
  { id: 'more', title: 'Security, accuracy and extras', body: [
    [
      '**Two-factor authentication** – new accounts set up a code from an authenticator app right after the first sign-in; others turn it on in Settings → General. “Remember this device” skips the code for 90 days. Store the recovery codes – each works once when you do not have your phone.',
      '**Green light and result since signal** – the instrument table shows when an instrument got its “trade” decision and what entering right after the signal would have returned (stop from the plan; ends at the stop or when the direction fades or reverses).',
      '**Algorithm accuracy** – on the Portfolio page: how often a signal ended in profit or loss, separately for grades A and B. It is a test of the rules on the last year of data, without spreads and commissions – not a promise.',
      '**Live prices** – open positions show the current price and result, refreshed every few seconds. Trade selection stays on closed candles.',
      '**Groups and attachments** – an administrator creates chat groups; a message can carry a file up to 5 MB and images open in a preview.',
      '**Push notifications** – turn them on per device in Settings → General; the browser asks for permission. They need the app to be opened over HTTPS.',
      '**Logs** – Settings → Logs: sign-ins, positions, analysis runs, data errors and settings changes, with a type filter.',
      '**Themes** – an administrator picks Normal, Anime, Cosplay or Custom with uploaded images.',
    ],
  ] },
  { id: 'limits', title: 'Limitations worth remembering', body: [
    [
      'Yahoo Finance is an unofficial source: it may stop working or return wrong data. If candles look suspicious, compare them with your broker\'s chart.',
      'Yahoo\'s daily currency candle ends at midnight London time, not at 17:00 New York.',
      'Metals are futures contracts (e.g. gold GC=F), not spot prices.',
      'Prices in the app may differ from prices at your broker.',
      'The app has its own sign-in, but traffic is not encrypted – outside your local network expose it only through a proxy with HTTPS.',
    ],
  ] },
];

const de = [
  { id: 'what', title: 'Was KumoDesk ist', body: [
    'KumoDesk hilft bei der Entscheidung, **was und wie gehandelt wird**, auf Basis von Ichimoku auf Tageskerzen. Es kauft und verkauft nichts – es ist mit keinem Broker verbunden. Orders geben Sie selbst auf und tragen sie in der App nur ein.',
    'Das Werkzeug ist keine Anlageberatung. Es zeigt den Marktzustand nach offenen Regeln; Entscheidung und Risiko liegen bei Ihnen.',
  ] },
  { id: 'start', title: 'Erste Schritte', body: [
    [
      'Klicken Sie oben rechts auf **Daten aktualisieren**. Der erste Abruf dauert etwa 2 Minuten.',
      'Tragen Sie unter **Einstellungen → Kapital** Startkapital, Kontowährung und Standardrisiko je Position ein.',
      'Legen Sie unter **Einstellungen → Risiko** die Limits fest: Gesamtrisiko, Exposure je Währung, Risiko je Position.',
      'Tragen Sie unter **Einstellungen → Benachrichtigungen** Ihren SMTP-Server ein und senden Sie eine Testnachricht, wenn Sie Berichte per E-Mail möchten.',
      'Schalten Sie unter **Einstellungen → Instrumente** die Kategorien aus, die Sie nicht handeln (z. B. S&P-500-Aktien) – mit einem Klick.',
    ],
    'Von da an lädt die App nach dem Schluss jeder Marktgruppe selbst die Daten und berechnet die Analyse neu.',
  ] },
  { id: 'modes', title: 'Zwei Ansichten: Pro und Basic', body: [
    'Oben rechts, neben der Sprache, befindet sich der Umschalter **Basic / Pro**. Die Wahl wird im Browser gespeichert.',
    [
      '**Pro** (Standard) – die volle Ansicht: Marktkacheln, Trichter, Währungsstärke, Sessions, Rangliste und die Tabelle aller Instrumente.',
      '**Basic** – die vereinfachte Ansicht. Ein Satz dazu, ob heute überhaupt gehandelt werden sollte, und **höchstens drei Instrumente**: die Hauptauswahl und zwei Alternativen. Zu jedem: kaufen oder verkaufen, eine kurze Begründung, der letzte Kurs und der Stopp.',
    ],
    'Basic zeigt nur Instrumente mit der Entscheidung „Handeln“, lässt jene aus, die mit einer besseren Auswahl korrelieren oder die Sie bereits halten. Erfüllt nichts die Bedingungen, sehen Sie den Hinweis, dass es heute nichts zu handeln gibt – auch das ist eine Information.',
    'Beide Ansichten nutzen dieselbe Analyse. Basic berechnet nichts anders, es zeigt nur weniger.',
  ] },
  { id: 'routine', title: 'Tägliche Arbeit', body: [
    [
      '**Nach Marktschluss** das Dashboard öffnen (oder den E-Mail-Bericht lesen). Die Analyse nutzt ausschließlich geschlossene Tageskerzen.',
      '**Betriebsmodus** und Matrix Score prüfen: Bietet der Markt überhaupt einen Vorteil?',
      '**Hauptziel** und **Beste Setups** durchgehen. Ein Klick auf ein Instrument zeigt Chart, Plan und den Weg durch den Trichter.',
      'Wenn Sie beim Broker eine Position eröffnen, klicken Sie auf der Instrumentenseite auf **Zu offenen Positionen hinzufügen**.',
      '**Tagsüber** prüft die App alle 4 Stunden die offenen Positionen auf H4-Kerzen und sagt, was damit zu tun ist.',
      'Nach dem Schließen einer Position beim Broker klicken Sie im Portfolio auf **Position schließen** – das Ergebnis geht in Historie und Kapitalstatistik ein.',
    ],
  ] },
  { id: 'dashboard', title: 'Das Dashboard lesen', body: [
    '**Die Kacheln oben** beschreiben den gesamten Markt:',
    [
      '**Marktregime** – Trend, Rotation oder Seitwärts. Im Seitwärtsmarkt scheitern Ausbrüche häufig.',
      '**Klima** – Risk-on (starke Carry-Währungen: AUD, NZD, CAD) oder Risk-off (starke sichere Häfen: JPY, CHF, USD).',
      '**Ausführungsmodus** – offensiv, selektiv oder defensiv. Er ergibt sich aus dem Matrix Score.',
      '**W1/D1-Einklang** – Anteil der Tagessignale, die mit dem Wochenchart übereinstimmen.',
      '**Symmetrie** – Anteil der Währungssignale, die vom gesamten Währungskorb gestützt werden.',
      '**Portfoliorisiko** – OK, ACHTUNG oder SPERRE gemäß Ihren Limits.',
      '**Matrix Score** – Bewertung 0–100: ab 70 offensiv, ab 45 selektiv, darunter defensiv.',
    ],
    'Der **Entscheidungstrichter** zeigt, wie viele Instrumente nach jeder der neun Stufen übrig bleiben. Ein Klick auf eine Stufe zeigt in der Tabelle unten, was dort ausgeschieden ist.',
    '**Währungsstärke** ist der mittlere Ichimoku-Wert jeder Währung über alle ihre Paare (−10 bis +10). Die besten Paare stellen eine starke Währung gegen eine schwache.',
    'Der **Session-Verlauf** zeigt, welche Währung in der letzten Sydney-, Tokio-, London- und New-York-Session am stärksten und am schwächsten war. Das ist Kontext, kein Signal.',
    '**Risiken** sammeln Warnungen: verletzter Stopp, gedrehtes Signal, überschrittene Limits.',
  ] },
  { id: 'closed', title: 'Analyse nur auf geschlossenen Kerzen', body: [
    'Alle Bewertungen, Klassen und Entscheidungen werden **ausschließlich auf geschlossenen Tageskerzen** berechnet. Eine noch laufende Kerze bleibt unberücksichtigt – ihre Form ändert sich im Tagesverlauf, ein Signal könnte erscheinen und wieder verschwinden.',
    'Praktisch heißt das: **Die heutige Analyse beruht auf der Kerze von gestern** (der letzten geschlossenen). Eine neue Analyse entsteht erst nach Handelsschluss der jeweiligen Marktgruppe, zur in den Zeitgruppen eingestellten Uhrzeit.',
    'Auf der Instrumentenseite gibt es über dem Chart zwei Schaltflächen:',
    [
      '**Chart der Analyse** – genau die Kerzen, auf denen die Bewertung berechnet wurde. Dieser Chart begründet die Entscheidung.',
      '**Aktueller Chart** – dasselbe plus die noch laufende Kerze (nur als Umriss gezeichnet), mit frisch geladenen Daten. Er dient der Ansicht des aktuellen Geschehens; die Bewertungen ändert er nicht.',
    ],
    'Dieselbe Regel gilt für die Positionsführung: Die Empfehlungen alle 4 Stunden werden auf geschlossenen H4-Kerzen berechnet.',
  ] },
  { id: 'grades', title: 'Wert, Klassen und Entscheidungen', body: [
    'Jedes Instrument erhält einen **Ichimoku-Wert von −10 bis +10** auf D1 und auf W1. Er setzt sich zusammen aus: Kurs zur Wolke (±3), Tenkan zu Kijun (±2), Chikou (±2), Kurs zu Kijun (±1), Farbe der künftigen Wolke (±1), Kijun-Neigung (±1).',
    '**Chance 0–10** verbindet den D1-Wert, den Einklang mit W1 und die Symmetrie, abzüglich einer Strafe für Überdehnung (Kurs weit vom Kijun).',
    [
      '**Klasse A** – Hauptsetup: Chance mindestens 8, W1 im Einklang, Kurs und Chikou außerhalb der Wolke, saubere Symmetrie, nicht überdehnt, passend zum Klima.',
      '**Klasse B** – bedingtes Setup: Chance mindestens 6,5, kein Zeitrahmenkonflikt.',
      '**Klasse C** – Beobachtung: Richtung vorhanden, Qualität zu schwach.',
      '**Klasse D** – kein Trade.',
    ],
    'Entscheidung: **HANDELN** (A immer, B außer im defensiven Modus), **BEOBACHTEN** (C oder gesperrtes Portfolio), **WARTEN** (D).',
    'Das Zeichen **≈** neben einem Setup bedeutet Korrelation: Es handelt dieselbe Währung in dieselbe Richtung wie ein besseres Setup. Risiko nicht verdoppeln.',
  ] },
  { id: 'instrument', title: 'Die Instrumentenseite', body: [
    [
      '**Ichimoku-Chart** mit Umschalter D1 / H4 (H4 erscheint bei Instrumenten mit offener Position). Mit der Maus darüberfahren, um Werte zu lesen.',
      '**Weg durch den Trichter** – neun Stufen mit Status und Grund. Hier sehen Sie, warum ein Instrument ausgeschieden ist oder bestanden hat.',
      '**Plan** – Einstiegsbedingung, Ungültigkeitsniveau und vorgeschlagener Stopp, dazu Tenkan, Kijun, Wolke und ATR.',
      '**D1-Wert im Zeitverlauf** – wie lange die aktuelle Richtung schon besteht.',
      '**Bestandteile des Werts** für D1 und W1 – woraus sich die Bewertung genau ergibt.',
    ],
  ] },
  { id: 'tools', title: 'Beobachtungsliste, Alarme, Wiedergabe und Checkliste', body: [
    'Vier Werkzeuge helfen Ihnen von „interessant“ zu „ich handle“, ohne Orders für Sie aufzugeben:',
    [
      'Die **Beobachtungsliste** (oben im Dashboard) hat drei Spalten: **Vielversprechend**, **In Prüfung**, **Zum Handeln**. Die App fügt die besten Setups selbst hinzu und verschiebt sie nach jeder Analyse; Sie können Instrumente auch von Hand hinzufügen (Schaltfläche „Beobachten“ auf der Instrumentenseite oder „+ Hinzufügen“), Karten ziehen und Notizen schreiben. Von Hand berührte Einträge schiebt die Automatik nur vorwärts, entfernt sie aber nie.',
      '**Preisalarme** (Instrumentenseite): wählen Sie ein Niveau – Kijun, Tenkan, eine Wolkenkante, den Stopp des Plans oder einen beliebigen Preis, auch per Klick in den Chart – und Sie erhalten Glocke, Push und E-Mail, wenn der Preis es kreuzt.',
      '**Verlauf abspielen** (über dem D1-Chart): wählen Sie einen Punkt in der Vergangenheit und spielen Sie Kerze für Kerze oder mit 1–10-facher Geschwindigkeit vor. Alles nach der gewählten Kerze ist verborgen, wie damals – gut zum Üben des Wolkenlesens und um zu sehen, wie ein Signal bei seinem Auftreten aussah.',
      'Die **Checkliste vor dem Einstieg** (Instrumentenseite und Positionsticket): automatische Prüfungen von Daten, Stopp, Überdehnung, Limits und Signalhistorie sowie Ihre eigenen Bestätigungen (Kosten, Verlust am Stopp, Einstieg in der nächsten Sitzung, Abschaltregeln).',
      '**Lernen** (eigener Reiter): Tutorial und FAQ – R, Positionsgröße, Kennzahlen, die 12 Backtest-Fallstricke und die Checkliste.',
    ],
  ] },
  { id: 'ai', title: 'KI-Agent und Live-Handel (experimentell)', body: [
    'Zwei experimentelle Funktionen, standardmäßig aus:',
    [
      'Der **KI-Agent** (Menü „KI“): ein Claude- oder ChatGPT-Assistent, der die Analysen von KumoDesk liest, Fragen beantwortet und – im Rahmen seiner Kontrollstufe – Einträge der Beobachtungsliste anlegt, Preisalarme setzt und Handelsideen festhält. Stufen: **nur lesen**, **mit Genehmigung** (jede Änderung wartet auf Ihr „Genehmigen“), **automatisch** (Listen und Alarme ändert er selbst) und **selbstständig** (er nimmt zusätzlich Handelsideen selbst an, aber nur wenn die Checkliste sauber ist, Sie im Instrument keine Position haben, das Risiko in Ihre Limits passt und das Tageslimit nicht aufgebraucht ist; Sie erhalten eine Benachrichtigung). Auf den unteren Stufen warten Handelsideen auf Ihre Entscheidung. Der Agent gibt nie Orders auf und ändert keine Einstellungen, Konten oder Positionen – die Order geben immer Sie bei Ihrem Broker auf.',
      'Im Dashboard ist die große Schaltfläche **„KI nutzen“ / „KI nicht nutzen“** Ihr eigener Schalter: solange er aus ist, tut der Agent nichts (keine Durchsichten, keine Änderungen). Den Rest richtet der Superadministrator unter **Einstellungen → KI** ein: Anbieter, API-Schlüssel, Modell, Kontrollstufe, ein Tageslimit für Anfragen und eine optionale tägliche Durchsicht nach der ersten Analyse. Ein Claude-Abo oder ChatGPT Plus gibt keinen API-Zugang – nötig ist ein eigener API-Schlüssel, abgerechnet nach Verbrauch. Der Schlüssel liegt in der Datenbank und kommt nie zum Browser zurück.',
      '**Live-Handel** (Menü, nach dem Einschalten unter **Einstellungen → Allgemein**): Sie tragen die Adresse Ihres Brokers ein, und der Menüpunkt öffnet eine Seite mit einer Schaltfläche zum Broker und einer fertigen Anweisung für einen Browser-Assistenten (z. B. Claude in Chrome). Die Anweisung lässt ihn die Order vorbereiten und vor dem letzten Klick anhalten. KumoDesk führt nichts aus und steuert die Erweiterung nicht – Sie bestätigen die Order. Beginnen Sie mit einem Demokonto. Den Broker können Sie in einem eigenen Fenster neben KumoDesk öffnen und nach der Ausführung der Order mit einem Klick schließen; Mausbewegungen und Klicks darin führt die Chrome-Erweiterung selbst aus.',
      '**Woher eine Position stammt**: bei jeder offenen Position und jedem Trade steht ein Zeichen – ✋ (von Hand eröffnet) oder 🤖 KI (aus einer Idee des Agenten eröffnet, mit „Position eröffnen“ nach der Ausführung beim Broker). Im Kapital sehen Sie die Ergebnisse von Hand- und KI-Ideen-Positionen getrennt.',
    ],
  ] },
  { id: 'positions', title: 'Positionen und Führung auf H4', body: [
    'Die Schaltfläche **Zu offenen Positionen hinzufügen** öffnet ein Ticket wie beim Broker: Richtung, Risiko in % des Kapitals und Stopp. Der Einstiegskurs wird beim Speichern aus der API abgerufen. **Das ist nur ein Listeneintrag** – die Order beim Broker geben Sie selbst auf.',
    'Alle 4 Stunden (00, 04, 08, 12, 16, 20 UTC) bewertet die App jede Position auf geschlossenen H4-Kerzen:',
    [
      '**HALTEN** – H4 und D1 stützen die Position.',
      '**STOPP NACHZIEHEN** – die Position liegt mindestens 1R im Gewinn; vorgeschlagener Stopp hinter dem H4-Kijun.',
      '**TEILGEWINN MITNEHMEN** – der Trend läuft, aber der Kurs ist stark überdehnt.',
      '**STOPP ENGER SETZEN** – H4 hat auf der falschen Seite des Kijun geschlossen oder das Tagessignal ist erloschen.',
      '**POSITION VERKLEINERN** – H4 voll gegen die Position, während D1 sie noch stützt.',
      '**SCHLIESSEN** – Stopp verletzt, Tagessignal gedreht oder H4 dagegen ohne D1-Unterstützung.',
    ],
    'Ein vorgeschlagener Stopp bewegt sich nur in Gewinnrichtung. **Vorgeschlagenen Stopp übernehmen** speichert ihn in der App – beim Broker ändern Sie ihn selbst.',
  ] },
  { id: 'capital', title: 'Positionen schließen und Kapital', body: [
    'Klicken Sie im Portfolio auf **Position schließen**. Der Ausstiegskurs wird aus der API vorgeschlagen – korrigieren Sie ihn auf den tatsächlichen Kurs. Sie können auch das genaue Ergebnis Ihres Kontos als Betrag eintragen.',
    'Ein Ergebnis in **R** ist Gewinn oder Verlust in Einheiten des Anfangsrisikos: +2R bedeutet einen Gewinn in doppelter Höhe des riskierten Betrags.',
    '**Einstellungen → Kapital** zeigt Start- und aktuelles Kapital, Gewinn, Durchschnitt je Trade, Trefferquote, Profitfaktor, maximalen Drawdown, die Kapitalkurve und eine Tabelle aller Trades.',
    'Das Ergebnis in Geld wird als Kapital vor dem Trade × Risiko % × Ergebnis in R berechnet. Spreads, Kommissionen und Swaps sind nicht enthalten.',
  ] },
  { id: 'settings', title: 'Einstellungen im Überblick', body: [
    [
      '**Zeitgruppen** – jeder Markt beendet seinen Tag zu einer anderen Zeit. Eine Gruppe hat Handelsschluss und Zeitzone; danach lädt die App Daten und analysiert die Instrumente dieser Gruppe.',
      '**Instrumente** – in Kategorien geordnet, die Sie mit einem Klick ein- und ausschalten. Ein eigenes Instrument fügen Sie mit dem Symbol der Datenquelle und einer Zeitgruppe hinzu.',
      '**Marktdaten** – Wahl der Quelle (standardmäßig Yahoo Finance, alternativ Twelve Data oder Stooq) und einer Ersatzquelle.',
      '**Ichimoku & Bewertung** – die Perioden 9 / 26 / 52 und die Bewertungsschwellen; hier schalten Sie auch H4- und Session-Analyse aus.',
      '**Benachrichtigungen** – SMTP, Bericht nach jeder Gruppenanalyse, Alarme zu neuen Setups und zu geänderten Empfehlungen für Positionen.',
    ],
  ] },
  { id: 'bell', title: 'Die Glocke mit Benachrichtigungen', body: [
    'Die Glocke oben rechts sammelt dieselben Ereignisse, die per E-Mail verschickt werden – sie funktioniert auch ohne konfiguriertes SMTP. Die rote Zahl zeigt neue, ungelesene Benachrichtigungen.',
    [
      '**Analyse fertig** – nach der automatischen Analyse jeder Marktgruppe: Modus, Matrix Score und was handelbar ist.',
      '**Neues Setup, Aufstieg oder verlorenes Setup** – wenn ein Instrument in Klasse A/B eintritt, aufsteigt oder herausfällt.',
      '**Wechsel des Marktregimes oder des Ausführungsmodus**.',
      '**Positionen** – geänderte H4-Empfehlung (z. B. Stopp enger setzen, schließen), gedrehtes Signal, verletzter Stopp.',
    ],
    'Ein Klick auf eine Benachrichtigung öffnet das Instrument. Das Öffnen der Glocke markiert Benachrichtigungen als gelesen; die vollständige Liste steht unter Verlauf.',
  ] },
  { id: 'scalable', title: 'Der Scalable-Block und eigene Instrumentenlisten', body: [
    'Unter **Einstellungen → Instrumente** gibt es die Kategorie **Scalable**: rund 120 beliebte Instrumente, die beim Broker Scalable Capital verfügbar sind – ETFs, europäische und US-Aktien sowie Kryptowährungen. Sie ist **standardmäßig ausgeschaltet**; aktivieren Sie sie mit einem Klick auf „Alle aktivieren“ oder einzeln.',
    'Es ist eine Auswahl der beliebtesten Instrumente, nicht das gesamte Angebot des Brokers. Scalable führt Tausende Aktien und ETFs sowie Hunderttausende Derivate – alle täglich zu analysieren übersteigt die Limits einer kostenlosen Datenquelle.',
    'Fehlende Instrumente fügen Sie über **Liste importieren** hinzu: Symbole einfügen (eines je Zeile, optional mit Namen nach einem Semikolon), Kategorie und Zeitgruppe wählen. Jedes aktive Instrument kostet eine Anfrage je Aktualisierung – aktivieren Sie nur, was Sie tatsächlich handeln.',
    'Kryptowährungen haben eine eigene Zeitgruppe: Sie werden rund um die Uhr gehandelt, daher schließt die Tageskerze um Mitternacht UTC, auch am Wochenende.',
  ] },
  { id: 'accounts', title: 'Anmeldung, Benutzer, Teilen und Nachrichten', body: [
    'Beim **ersten Start** fordert die App Sie auf, das Administratorkonto anzulegen. Mit diesem Benutzernamen und Passwort melden Sie sich später an. Passwörter werden nur als Hash gespeichert, eine Sitzung gilt 30 Tage.',
    [
      'Ein **Administrator** verwaltet Konten (**Einstellungen → Benutzer**) und Servereinstellungen: Daten, Instrumente, Zeitgruppen, SMTP und Aussehen. Es kann mehrere Administratoren geben.',
      'Ein **Benutzer** nutzt die Analyse und führt ein eigenes Portfolio, kann aber keine Servereinstellungen ändern.',
      '**Jedes Konto hat eigene**: offene Positionen, Trade-Historie, Kapital, Risikolimits, Positionsbenachrichtigungen und Nachrichten. Die Marktanalyse ist gemeinsam.',
    ],
    '**Portfolio teilen:** Auf der Portfolio-Seite „Mein Portfolio teilen“ ankreuzen und Personen wählen. Sie sehen Ihre offenen Positionen, Ergebnisse und alle Trades – nur lesend. Das Entfernen des Hakens entzieht den Zugriff sofort.',
    '**Einzelnen Trade teilen:** Unter **Einstellungen → Kapital** am Ende einer Trade-Zeile auf das Teilen-Symbol klicken, Person wählen und eine Nachricht ergänzen. Der Empfänger erhält die Trade-Karte in seinen Nachrichten.',
    '**Nachrichten:** Der Umschlag neben der Glocke öffnet Unterhaltungen mit anderen Benutzern; die Zahl am Umschlag zeigt ungelesene Nachrichten.',
    '**Mein Konto** (Menü mit Ihrem Benutzernamen oder Einstellungen → Allgemein): E-Mail-Adresse für Positionsbenachrichtigungen und Passwortänderung. Eine Passwortänderung meldet Ihre anderen Geräte ab.',
    'Ein vergessenes Passwort setzt ein Administrator in der Benutzerverwaltung zurück. Kann sich kein Administrator anmelden, wird das Passwort über die Kommandozeile des Servers geändert – siehe README.',
  ] },
  { id: 'more', title: 'Sicherheit, Trefferquote und Extras', body: [
    [
      '**Zwei-Faktor-Authentifizierung** – neue Konten richten direkt nach der ersten Anmeldung einen Code aus einer Authenticator-App ein; andere aktivieren ihn unter Einstellungen → Allgemein. „Dieses Gerät merken“ überspringt den Code 90 Tage. Bewahren Sie die Wiederherstellungscodes auf – jeder funktioniert einmal, wenn das Telefon fehlt.',
      '**Grünes Licht und Ergebnis seit Signal** – die Instrumententabelle zeigt, wann ein Instrument die Entscheidung „Handeln“ bekam und was ein Einstieg direkt nach dem Signal gebracht hätte (Stopp aus dem Plan; Ende am Stopp oder wenn die Richtung erlischt oder dreht).',
      '**Trefferquote des Algorithmus** – auf der Portfolio-Seite: wie oft ein Signal mit Gewinn oder Verlust endete, getrennt für die Klassen A und B. Das ist ein Test der Regeln auf den Daten des letzten Jahres, ohne Spreads und Kommissionen – kein Versprechen.',
      '**Live-Kurse** – offene Positionen zeigen aktuellen Kurs und Ergebnis, alle paar Sekunden aktualisiert. Die Auswahl der Trades bleibt auf geschlossenen Kerzen.',
      '**Gruppen und Anhänge** – ein Administrator legt Chatgruppen an; einer Nachricht kann eine Datei bis 5 MB beiliegen, Bilder öffnen sich in einer Vorschau.',
      '**Push-Benachrichtigungen** – je Gerät unter Einstellungen → Allgemein aktivieren; der Browser fragt nach der Erlaubnis. Sie erfordern den Aufruf der App über HTTPS.',
      '**Protokolle** – Einstellungen → Protokolle: Anmeldungen, Positionen, Analyseläufe, Datenfehler und Einstellungsänderungen, mit Filter nach Art.',
      '**Themen** – ein Administrator wählt Normal, Anime, Cosplay oder Eigenes mit hochgeladenen Bildern.',
    ],
  ] },
  { id: 'limits', title: 'Einschränkungen, die man kennen sollte', body: [
    [
      'Yahoo Finance ist eine inoffizielle Quelle: Sie kann ausfallen oder falsche Daten liefern. Bei verdächtigen Kerzen mit dem Chart Ihres Brokers vergleichen.',
      'Die Tageskerze für Währungen bei Yahoo endet um Mitternacht Londoner Zeit, nicht um 17:00 Uhr in New York.',
      'Metalle sind Terminkontrakte (z. B. Gold GC=F), keine Spotpreise.',
      'Kurse in der App können von den Kursen Ihres Brokers abweichen.',
      'Die App hat eine eigene Anmeldung, aber der Verkehr ist nicht verschlüsselt – außerhalb des lokalen Netzes nur über einen Proxy mit HTTPS bereitstellen.',
    ],
  ] },
];

export const HELP = { pl, de, en };
