# Topovlieger

Leer topografie met een vliegtuig: vlieg naar de gevraagde stad, provincie, rivier, zee of het gevraagde land en land erop.

**Spelen:** https://l3and3r.github.io/topovlieger/

- Nederland, Europa en alle andere werelddelen
- Oefenen, tijdrace en vrij verkennen
- Van boven, achter het vliegtuig of uit de cockpit
- Punten, badges, uitdagingen en acht vliegtuigen
- Met zijn tweeën op twee apparaten, tegen elkaar of samen
- Werkt op telefoon, tablet en laptop, ook zonder internet

## Techniek

Gewone HTML en JavaScript, zonder bouwstap of server. Scores staan in de browser van de speler. Apparaten met dezelfde code verbinden rechtstreeks met elkaar via WebRTC. Ze vinden elkaar via openbare Nostr-servers (met Trystero); die zien alleen versleutelde berichten en IP-adressen, geen spelgegevens.

Lokaal draaien: `python3 -m http.server` in deze map en dan `http://localhost:8000` openen.

Pas je bestanden aan, verhoog dan ook het versienummer `V` in `sw.js`. Anders blijven spelers de oude versie zien.

## Bronnen

Kaartgegevens © [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright) (ODbL). Zie `LICENTIES.txt` voor alle bronnen.
