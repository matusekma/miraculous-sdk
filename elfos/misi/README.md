# ElfOS — North Pole Design Challenge

## Overview

### The Challenge

Santa's workshop has grown enormously, and the old paper-based management system is no longer sufficient. Santa needs a modern operating system to help elves organize their work, collaborate, monitor operations, and stay informed.

Your mission is to design and build **ElfOS**: a modern, intuitive, and visually impressive digital platform for the North Pole.

## Required Deliverables

### Product Identity

Create a logo, color palette, typography, and overall visual identity.

### Main Dashboard

Design the main screen, providing elves with a clear overview of their work environment and the information they need to perform their daily activities.

### Functional Module

Design one additional module of your choice that addresses a specific need within Santa's organization. Define its purpose, key features, and user interactions.

For example, the module could manage toy production and track manufacturing progress.

### Interactive Prototype

Build a working, browser-based prototype featuring:

- The main dashboard
- The additional module
- Navigation
- At least two meaningful interactions

Mock data is perfectly fine; no backend is required.

### 3-Minute Video Pitch

Create a video of **no more than 3 minutes** that presents your idea, explains the concept, and demonstrates the final prototype. Briefly introduce the AI tools and technologies used during development.

## Submission Requirements

Submit the following:

- **Prototype URL** — a publicly accessible link to the running application.
- **Video URL** — a link to the 3-minute pitch and prototype demonstration.

The prototype must be accessible to the jury without special permissions or accounts.

**Deadline: 5 PM sharp**

Submit by email to: [zsofia.stepanne.kolozsvari@sap.com](mailto:zsofia.stepanne.kolozsvari@sap.com)

Only the team's last submission will be considered.

## Rules

- **AI tools:** Use any AI tools you like. Creativity in using AI is encouraged.
- **Technology:** Any design tools, frameworks, or programming languages are allowed.
- **Implementation:** No backend, authentication, or database is required. Mock data is perfectly fine.

## Evaluation Criteria

| Criterion | Weight |
| --- | ---: |
| Design & User Experience | 30% |
| Creativity & Innovation | 30% |
| Prototype Implementation & AI Usage | 30% |
| Presentation | 10% |
| **Total** | **100%** |

## The Jury

- Jan Ruzarowsy — Managing Director, SAP Slovakia
- Agnes Gyovai — User Experience Design Manager
- Csaba Hereb — Representing the organizers

## The Goal

Do not build another ordinary enterprise application. Surprise the jury with something creative, delightful, and worthy of the North Pole. Let AI power your imagination. Ho ho ho!

## Local prototype

ElfOS is a session-only React + TypeScript command-observatory prototype. It uses two city maps, authored SVG/CSS artwork, deterministic local mock data, and no backend or account.

**Node:** 20.19 or newer.

```sh
cd elfos
npm install
npm run dev
```

Quality checks:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

See [docs/architecture.md](docs/architecture.md), [docs/design.md](docs/design.md), and [docs/validation.md](docs/validation.md) for the simulation, interaction, and validation details. The separate `sleighandseek/` challenge remains independent and unchanged.
