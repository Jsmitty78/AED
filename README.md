# AED Navi North Osaka

Mobile-first AED finder prototype for Ibaraki, Suita, and Takatsuki in Osaka, Japan.

## Features

- Smooth vector map with optional 3D building view
- Clear 24-hour, limited-hours, and confirmation-needed markers
- Exact building placement and floor/entrance details where official data provides them
- Current-location nearest-AED sorting
- Google Maps and Apple Maps walking directions
- Emergency mode with a repeating guidance sound and vibration
- Direct 119 call button
- Clearly separated future EMS/drone dispatch concept, not a fake dispatch control
- Japanese and English emergency copy

## Data safety

Ibaraki entries are based on the city's public AED facility list. Takatsuki entries are based on the city's AED facility page. Suita directs users to the Japan Foundation for Emergency Medicine national AED registry, so entries without a facility-specific official source remain marked **Confirm access**.

This is a prototype and must not replace calling 119 or checking an official AED registry.

## Run locally

```bash
npm install
npm run dev
```

## Validate

```bash
npm run check
```

## Import into Lovable

Push this directory to a GitHub repository owned by the target account, then use **Import from GitHub** in the paid Lovable workspace.
