<p align="right"><strong>English</strong> | <a href="README.ja.md">日本語</a></p>

<div align="center">

# AED Navi North Osaka

**[Open the bilingual browser demo](https://jsmitty78.github.io/AED/)**

**A bilingual, mobile-first AED finder for Ibaraki, Suita, and Takatsuki.**

[![CI](https://github.com/Jsmitty78/AED/actions/workflows/ci.yml/badge.svg)](https://github.com/Jsmitty78/AED/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=111827)
![MapLibre](https://img.shields.io/badge/MapLibre_GL-interactive_map-396CB2)
![Languages](https://img.shields.io/badge/interface-Japanese_%2B_English-0F766E)

</div>

## The problem

In an emergency, finding an AED is not enough. A useful interface must also show whether the device is likely to be accessible, where it is inside the building, how to reach it quickly, and when to call emergency services.

AED Navi North Osaka explores that full decision flow in a fast, phone-friendly interface. It is a prototype, not an official emergency service.

## What it demonstrates

- Interactive vector map with optional 3D building view
- Search and filtering across Ibaraki, Suita, and Takatsuki
- Current-location sorting using the Haversine distance formula
- Clear **24-hour**, **limited-hours**, and **confirm-access** states
- Building placement and entrance/floor details when official data provides them
- Google Maps and Apple Maps walking directions
- Japanese and English emergency copy
- Direct 119 call link
- Repeating guidance sound and vibration in emergency mode
- A clearly labeled future EMS/drone concept, separated from working features

## Product decisions

| Decision | Reason |
|---|---|
| Access status is always visible | A nearby AED may be unusable if the building is closed |
| Unknown access is labeled honestly | Missing data should not look verified |
| 119 remains the primary emergency action | The prototype must not imply that software replaces emergency services |
| Facility placement is shown | "Inside the building" is often not enough information |
| Japanese and English appear together | The interface is designed for both local residents and visitors |

## Technical design

```mermaid
flowchart TD
    Data["Official-source AED metadata"] --> Filter["Search and city filters"]
    Location["Device geolocation"] --> Distance["Distance calculation"]
    Filter --> Sort["Nearest-location sorting"]
    Distance --> Sort
    Sort --> Map["MapLibre interface"]
    Map --> Action["Walking directions or 119"]
```

| Area | Implementation |
|---|---|
| UI | React with a mobile-first responsive layout |
| Build | Vite |
| Mapping | MapLibre GL with OpenFreeMap tiles |
| Location | Browser Geolocation API |
| Navigation | Google Maps and Apple Maps deep links |
| Feedback | Web Audio API and vibration when supported |
| Testing | Node's built-in test runner plus production build validation |

## Data and safety

Ibaraki entries are based on the city's public AED facility list. Takatsuki entries are based on the city's AED facility page. Suita directs users to the Japan Foundation for Emergency Medicine national AED registry, so entries without a facility-specific official source remain marked **Confirm access**.

The data model tests that every listed location has coordinates, source metadata, placement text, and a valid access state. This repository uses no patient data.

> This prototype must not replace calling **119**, checking an official AED registry, or confirming access at the facility. AED locations and opening hours can change.

## Run locally

```bash
git clone https://github.com/Jsmitty78/AED.git
cd AED
npm ci
npm run dev
```

Open the local URL printed by Vite.

## Validate

```bash
npm run check
```

The check command runs the data tests and creates a production build.

## Repository layout

```text
src/main.jsx          map, search, directions, emergency flow, UI
src/aedData.js        source-aware AED location model and distance utilities
src/aedData.test.js   metadata and nearest-location tests
src/styles.css        responsive interface and emergency-mode styling
```

## Current limitations

- Coverage is limited to a prototype dataset for three North Osaka cities
- Access status can become outdated as facilities change their hours
- Geolocation depends on browser permission and device accuracy
- No offline routing or official emergency-service integration
- The dispatch/drone section is a future concept, not a functioning control

## Next steps

1. Add a documented update pipeline for municipal and national registry data
2. Expand test coverage for filtering, URL generation, and emergency states
3. Add offline caching for critical facility metadata
4. Conduct usability tests with Japanese and international residents
5. Pursue official data and emergency-service partnerships before any real deployment
