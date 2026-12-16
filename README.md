<div align="center">
  <img src="./docs/images/app_logo.png" alt="SRM AP Campus Navigator Logo" width="160" />
  <h1>SRM AP Campus Navigator</h1>
  <p><strong>An offline-first native Android navigation app and interactive Web 2D/3D Architectural Campus Navigator (React, Three.js, Express/WebSocket) for SRM University–AP</strong></p>
</div>

---

## 🌟 Overview

**SRM AP Campus Navigator** comprises two synchronized platforms for students, faculty, staff, and campus visitors at **SRM University–AP**:

1. **Interactive Web 2D & 3D Campus Navigator (`web/` + `server/`):**
   - **Stylized 2D Game Map (`CampusMap2D`):** Crisp isometric-inspired 2D vector canvas with Day/Night themes, interactive building/room selection, and live A* pedestrian routing.
   - **Three.js 3D Architectural Campus (`CampusMap3D`):** Authentic procedural 3D models of every major block, including:
     - **V Block & Homi J. Bhabha Block:** Full space-frame canopy roof, skybridges, vertical beige ribbed panels, teal-blue curtain glass, pale mint spandrels, and landscaped central courtyard.
     - **CV Raman Block (12F + Central Library):** Authentic raw architectural concrete grey (`#828C94`) 12-story monolith with West shear wall (dual louvers & `"CV RAMAN BLOCK"` sign), full-height corner glass spine, punched vertical window slots on North/South/East facades, monumental central portal & upper sky-atrium void, 12F Central Library panoramic ribbon glazing, and attached 6F concrete frame wing.
     - **NAB — New Academic Block (12F / 9F / 7F):** Symmetrical 3-arc stepped masterplan (1st Arc 12F center apex, 2nd Arc 9F middle wings, 3rd Arc 7F outer wings) with twin green lightwells, stepped terraces, and V-Block color & facade styling.
     - **SR Block (9F), X-Lab (7F), JC Bose Block (5F):** Modern academic pavilions with authentic solar glazing.
     - **Hostel Towers:** **Ganga (26F)**, **Brahmaputra (26F)**, **Saraswathi (26F)**, **Vedavathi (15F)**, **Teesta (15F)** (all with terracotta ochre facades & crisp white floor slab eyebrows), plus **Krishna, Godavari, Narmada, Yamuna, Kaveri (9F)** and **Annapurna Mess (2F)**.
     - **Gate 1 (Main Entrance):** 22m stepped dark charcoal tower spire with gold SRM emblem & lettering, 38m wide canopy with teak wood soffit, fluted cream limestone outer piers, central glazed guardhouse, sliding security gates, and foreground SRM monument planter on SRM College Rd.
     - **Flag Park, Landmarks & Parking Area:** 32m monumental flagpole with animated Indian National Flag, sloped seating berms, opposite-facing triangular sitting areas, circular ring lamp posts, extended perimeter walkways, **Basketball Court**, **V-Block / JC Bose roadside green median**, **Vedavathi oval water fountain** with central rock & 6 animated swimming ducks, **Annapurna Mess Lawn** with stepped stairs & paths, and **SRM-AP Parking Lot**.
   - **Interaction, Mobile & Navigation Controls:**
     - **Live GPS Navigation (2D & 3D):** Bottom-dock GPS recenter button, pulsing user location beacon with directional heading arrow, path-following 2D routing, and high-visibility 3D glowing `TubeGeometry` route ribbon with directional chevrons and destination beacon.
     - **Mobile Touch & Responsive HUD:** Full 1-finger orbit, 2-finger pinch-zoom, and 2-finger pan in 3D, map-only zoom lock (`user-scalable=no` + `touch-none`), and a compact mobile top bar with a collapsible filters/actions dropdown.
     - **Dynamic Floor Selector & User Contributions:** Block-specific `L1..LN` floor selector (no `GF`) and `+ Add New` button in Search to submit new Faculty, Labs, or Equipment directly to the database.
     - **Hide / Unhide Labels:** Dedicated toggle button to hide all block/building pills, destination markers, and area badges across both 2D and 3D views.
     - **Ctrl + Cursor Movement Panning:** Hold `Ctrl` and move the mouse over the map to pan the viewport smoothly in the cursor direction in both 2D and 3D.
     - **Walk Mode (1st POV & 3rd POV):** Interactive route walkthrough with camera-only 1st/3rd person POV switching, on-screen **D-pad** (`Front`, `Back`, `Left`, `Right`), and **keyboard Arrow / WASD** controls along the path.
   - **Live Campus Backend (`server/`):** Express + WebSocket (`ws`) API with optional PostgreSQL persistence (`server/db.ts`, `server/storage.ts`).

2. **Native Android App (`app/`):**
   - Built with **Kotlin**, **Jetpack Compose**, **OpenGL ES 3.0**, **Room (SQLite FTS5)**, and **Material 3** with offline-first A* routing, multi-floor indoor wayfinding, verified faculty directory (581 profiles), and First-Person / 90° Overhead 3D navigation.

---

## 📱 Key Features

### 🎮 Offline First-Person & 90° Overhead 3D Campus Navigation
- **Immersive 3D Street-Level Experience:** Navigates the campus from a genuine first-person eye height of **1.6 metres** above ground.
- **90° Top-Down Overhead Plan Framing:** Direct top-down $90^\circ$ pitch camera inspection allowing users to view building layouts, academic blocks, room positions, and quad courtyards from an architectural plan angle.
- **Procedural 3D Environment:** Converts real-world vector GIS geometry into a 3D campus model in real time:
  - **Buildings:** Procedurally extruded walls ($H = \text{levels} \times 3.8\text{m}$) with ear-clipping triangulated roofs and architectural shading.
  - **Walkways & Roads:** Smooth 3D path ribbons ($W = 3.2\text{m}$) generated from topological routing graph edges, slightly elevated above ground to prevent Z-fighting.
  - **Ground Plane:** Seamless campus terrain spanning the entire campus core ($1.2\text{km} \times 1.2\text{km}$).
  - **3D Navigation Ribbon:** Active A* route polyline projected as an electric blue chevron strip directly on the 3D walkway ahead of the user.
- **Dynamic Camera Synchronization:**
  - **GPS Tracking:** Camera smoothly tracks user GPS fixes using positional linear interpolation (`lerp`).
  - **Route-Aware Heading:** Camera auto-orients along the forward walking direction of the active navigation segment.
  - **Manual Look-Around, Orbit & Recenter:** Touch drag gestures allow inspecting surroundings with an automatic 3.5s realign timer snapping back to the walking heading.
- **Zero External 3D Run-times:** Completely offline, powered by native Android OpenGL ES 3.0 shaders with zero external rendering API keys or cloud dependencies.
- **Seamless 2D $\leftrightarrow$ 3D Mode Switching:** Switch between the 2D overview map and the 3D viewport with 1 tap, preserving active route calculation, progress, and destination highlight.

---

### 👨‍🏫 Verified SRM AP Faculty Directory & Realistic Place Dossiers
- **581 Verified Faculty Profiles Ingested:** Complete university faculty profiles extracted directly from the official SRM AP portals:
  - **SEAS Computer Science & Engineering:** 202 faculty members.
  - **Paari School of Business (Management):** 33 faculty members.
  - **University-Wide Disciplines:** 346 faculty members across sciences, engineering, and humanities.
- **Door-Level Physical Dossier Sheet (`FacultyDossierSheet`):**
  - Displays professor's full name, designation, department, PhD/academic alma mater, and official `@srmap.edu.in` email.
  - **Physical Anchor:** Displays exact academic block (SR, CV Raman, Homi Bhabha) and floor level.
  - **One-Tap Actions:** Direct email launcher, **Directions to Block**, and **90° Top-Down Camera View**.
- **Shareable Campus Deep Links (`srmap://place?...`):**
  - Every faculty profile, room, and amenity features a one-tap deep link copy button.
  - Allows students to share locations via WhatsApp, Discord, or SMS that launch the app straight into the dossier sheet.

---

### 🚰 Verified Micro-Amenities Discovery
- **Floor-by-Floor Essential Services:** Verified campus amenities cataloged and anchored to building coordinates:
  - **Drinking Water Stations (RO Purifiers):** Per floor across Homi Bhabha (L1, L2, L3), V-Block (L1, L2), SR Block, CV Raman, and Hostels.
  - **Food & Coffee:** Campus cafeteria, Nescafe kiosk, and night canteen.
  - **ATMs & Banking:** On-campus ATM and student banking desks.
  - **Reprography & Printing:** Xerox and printing centers with operating hours.
  - **Health & Clinic:** University Health Center and 24/7 emergency response hub.
  - **Campus Gates & Transit:** Main Entrance Gate 1, North Gate 2, and student bus pickup points.

---

### 🏢 Room-Level Spatial Intelligence & Block-Level Inspection
- **Precise QGIS Point Ingestion:** Over **580 verified spatial door coordinates** extracted directly from QGIS point shapefiles for academic buildings:
  - **SR1 / OE1 Block:** Classrooms (e.g., `S201`, `S203`), faculty cabins (`C21`–`C29`, `C2 10`–`C2 24`), and Dean Academic Office.
  - **V-Block:** Classrooms, lecture halls, Quantum Open & Closed Research Laboratories.
  - **X-Lab Complex:** AI & Machine Learning labs, Mechanical prototyping/fabrication facilities, and main auditorium `AUD-1`.
  - **CV Raman Block:** 12-storey landmark tower containing classrooms, faculty suites, Central University Library (Floor 12), and Wellness Centre.
  - **Homi J. Bhabha Block:** Advanced science and research facilities across 7 levels.
- **Interactive Block Inspection:** Tapping any building polygon opens an interactive categorized bottom sheet:
  - **Overview (All):** Complete summary count of facilities in the block.
  - **Classrooms:** Classrooms with room numbers, floor indicators, capacity, and descriptions.
  - **Faculty:** Faculty members residing in the block, showing designations, departments, and email contacts.
  - **Labs & Equipment:** Specialized research facilities and instrument listings.
  - **Locate on Map:** Tap any item in the block list to immediately zoom in and highlight its exact spatial door pin.

---

### 🧭 Multi-Floor Indoor Wayfinding & Floor Explorer
- **Interactive Floor Explorer:** Dedicated floor-by-floor browser supporting blocks up to 12 floors (CV Raman Tower, SR Block, V-Block, X-Lab, Homi J. Bhabha).
- **Floor-Level Search Badges:** Search results display clear floor chips (e.g., `Floor 2`, `Floor 4`).
- **Vertical Step Navigation:** Navigating to an indoor location guides the user from their outdoor GPS coordinates to the block entrance, followed by explicit vertical instructions (staircase/elevator and floor door).

---

### 🔍 Unified Omni-Search & Filter Chips
- **Multi-Stage Scoring Pipeline:** Blazing-fast multi-tiered search ranking (Exact matches $\rightarrow$ Prefix matches $\rightarrow$ Word-boundary tokens $\rightarrow$ Substring matches).
- **Quick-Filter Chips:** One-tap filtering across:
  - `ALL`, `ACADEMIC`, `HOSTELS`, `FACULTY`, `ROOMS`, `LABS`, `AMENITIES`, `WATER`, `FOOD`, `ATM`, `PRINT`.
- **Recent Searches:** Offline history with 1-tap re-search and clear history options.
- **Sub-Millisecond Search:** In-memory cached index combined with SQLite `Room` persistence.

---

### 🗺️ High-Precision Campus Map & MapTiler Basemaps
- **Real-World GIS Boundaries:** Direct vector rendering of verified university GIS polygons (`buildings.geojson`, `paths.geojson`, `roads.geojson`).
- **5 Basemap Styles:** One-tap toggle between **Vector Default**, **Satellite**, **Hybrid**, **Topographic**, and **Outdoor** MapTiler layers.
- **Fluid Camera Interaction:** Multi-touch pinch-to-zoom, pan, floating zoom buttons, compass north re-alignment, and recenter-to-user triggers.

---

### 🚶 A* Pedestrian Navigation & Dynamic Progress Slicing
- **Topological Pedestrian Routing:** A* algorithm routed exclusively along surveyed pedestrian footpaths and roads.
- **Dual-State Dynamic Polyline:**
  - **Traversed Route:** Rendered in muted slate grey (`#64748B`) behind user.
  - **Remaining Route:** Rendered in vivid electric blue (`#0284C7`) ahead of user.
- **Turn-by-Turn Bottom Sheet:** Displays remaining distance, estimated walking time, and live step cues.
- **Auto-Recalculation & Arrival:** Automatically re-routes if the user deviates >25 meters, and signals arrival when within 12 meters.

---

## 🎨 Material 3 Design System

Built strictly following modern Material 3 guidelines and a custom SRM AP color palette:

| Token Name | Light Hex | Dark Hex | Role |
|---|---|---|---|
| **Midnight Navy** | `#172B4D` | `#111C2E` | Primary App Bar & Header Elements |
| **Deep Teal** | `#0F766E` | `#5EEAD4` | Primary Actions & Brand Accents |
| **SRM Crimson** | `#A61B35` | `#E11D48` | Action Highlights & University Accent |
| **Accent Water** | `#0284C7` | `#38BDF8` | Drinking water stations & RO coolers |
| **Accent Food** | `#F59E0B` | `#FBBF24` | Cafeterias, dining stalls & coffee kiosks |
| **Accent Health** | `#DC2626` | `#EF4444` | Health clinic & emergency facilities |
| **Accent Print** | `#7C3AED` | `#A78BFA` | Reprography & printing centers |
| **Accent Faculty** | `#2563EB` | `#60A5FA` | Faculty profiles & academic cabins |
| **Cloud White / Slate** | `#F5F7FA` | `#0B1220` | Surface & Scaffold Backgrounds |
| **Slate Grey** | `#64748B` | `#94A3B8` | Secondary Text & Traversed Routes |
| **Border Grey** | `#E2E8F0` | `#1E293B` | Card Outlines & Dividers |

---

## 🏗️ Architecture & Project Structure

The project follows Clean Architecture and MVVM patterns:

```
com.srmap.campusnavigator/
├── core/
│   ├── designsystem/          # Material 3 colors, typography, theme, and reusable buttons/cards
│   ├── geometry3d/            # LocalCoordinateConverter (ENU), PolygonTriangulator, MeshData
│   │                          # BuildingMeshGenerator, RoadMeshGenerator, GroundMeshGenerator
│   ├── location/              # CampusLocationClient, GpsFilterEngine, Kalman filter
│   └── rendering3d/           # Campus3DRenderer (OpenGL ES 3.0), GpuMesh, Shaders
├── data/
│   ├── datasource/            # StaticCampusDataSource, VerifiedAmenitiesDataSource, VerifiedFacultyDataSource
│   ├── geojson/               # GeoJsonAssetParser (real-world vector boundaries)
│   ├── local/                 # Room Database, DAOs, Entities, FTS5 Search Index
│   ├── maptiler/              # MapTiler API and Style configuration
│   └── repository/            # CampusRepository, SearchRepository implementations
├── domain/
│   ├── building3d/            # Architectural building specifications (CV Raman, SR Block, Academic Complex)
│   ├── graph/                 # CampusGraph, GraphNode, GraphEdge
│   ├── models/                # CampusBuilding, CampusAmenity, GeoPoint, UnifiedSearchResult, PedestrianRoute
│   ├── navigation3d/          # FirstPersonCameraController, CameraPose (First-Person & 90° Overhead)
│   └── routing/               # PedestrianRoutingEngine (A*), PedestrianMapMatcher
└── presentation/
    ├── bottomsheet/           # BuildingDetailsSheet, RoomDetailsSheet, RouteNavigationSheet, FacultyDossierSheet
    ├── components/            # ExploreTopBar, SearchBar, CategoryChips, SearchResultCards
    ├── floorexplorer/         # FloorExplorerSheet (F1–F12 multi-floor viewer)
    ├── map/                   # InteractiveCampusCanvasMap (2D Viewport)
    ├── navigation3d/          # FirstPersonNavigationScreen (3D Viewport & HUD)
    ├── search/                # SearchScreen, CategoryFilter, SearchHistory
    └── viewmodel/             # CampusViewModel, SearchViewModel, NavigationViewModel
```

---

## 🛠️ Tech Stack & Requirements

- **Language:** Kotlin 1.9.24
- **UI Toolkit:** Jetpack Compose (BOM 2024.05.00) + Material 3
- **3D Graphics:** Native Android OpenGL ES 3.0
- **Local Persistence:** Room 2.6.1 + SQLite FTS5
- **Location Services:** Google Play Services Location 21.2.0
- **Build System:** Gradle 8.7 (Kotlin DSL) with OpenJDK 17/21
- **Target SDK:** Android 14/15/16 (API 34)
- **Minimum SDK:** Android 8.0 Oreo (API 26)

---

## 🚀 Building & Running

### Web 2D & 3D Campus Navigator (`web/` + `server/`)
```powershell
# 1. Install dependencies (root + web)
npm install
npm --prefix web install

# 2. Run Web Frontend + Backend together in development
npm run dev

# Or run Web Frontend only (Vite dev server)
npm --prefix web run dev

# 3. Production build & TypeScript verification (web + server)
npm run build
```

### Android App (`app/`)
#### Prerequisites
- Android Studio Iguana / Jellyfish / Ladybug or newer.
- Android SDK 34 installed.
- Connected Android device or emulator with USB debugging enabled.

### Build via Command Line
```powershell
# 1. Run unit tests
.\gradlew testDebugUnitTest

# 2. Compile Kotlin sources
.\gradlew compileDebugKotlin

# 3. Assemble Debug APK
.\gradlew assembleDebug

# 4. Install onto connected Android device
.\gradlew installDebug
```

---

## 📊 Routing Benchmarks

Verified in automated unit test suite (`ComprehensiveAuditTest.kt`):

| Origin | Destination | Route Distance | Estimated Time | Routing Path |
|---|---|---|---|---|
| **Kaveri** | **Annapurna Mess** | 178.7 m | 137 s | Direct south via Hostel Central Avenue |
| **Godavari** | **Annapurna Mess** | 141.2 m | 108 s | Direct south via Hostel Central Avenue |
| **Krishna** | **Annapurna Mess** | 105.0 m | 80 s | Direct via South Courtyard |
| **Yamuna** | **Annapurna Mess** | 165.7 m | 127 s | Direct south via East Concourse |
| **Narmada** | **Annapurna Mess** | 145.9 m | 112 s | Direct south via East Concourse |
| **SR Block** | **Homi J. Bhabha Block** | ~270 m | 208 s | Via Campus Core Walkway |

---

## 📚 Technical Documentation & Reports

Detailed technical specifications and GIS audit reports:
- [First-Person 3D Navigation Architecture & Specification](docs/ARCHITECTURE_AND_FEATURES.md)
- [Room-Level Search Architecture & Ingestion Guide](docs/ROOM_LEVEL_SEARCH_ARCHITECTURE.md)
- [GIS Dataset Profiling & Audit Report](artifacts/gis_dataset_audit.md)
- [Campus Geometry & Pedestrian Network Report](docs/CAMPUS_GEOMETRY_AND_PEDESTRIAN_NETWORK_REPORT.md)
- [Production Readiness Audit](docs/PRODUCTION_READINESS_REPORT.md)
- [Routing Validation & Algorithm Parity](docs/ROUTING_VALIDATION_REPORT.md)

---

## 📝 Recent Campus & UI Updates
- **Database, Caching & Search (`campus_blocks` & `campus_destinations`)**: Added `campus_blocks` table (`GET /api/blocks` with `Cache-Control`), `seed_campus_blocks.ts`, bulk `UNNEST` N+1 fix in `seed_qgis_rooms.ts`, PostgreSQL search/sort indexes in `server/db.ts`, Desktop & Mobile **Search Block** with skeleton loading, and 404 error pages.
- **Mobile-First Glassmorphic UI & 2D Top-Down View (`web/`)**: Added mobile-only glassmorphic bottom dock (`Search Faculty`, `Search Block`, circular `3D/2D` toggle, `Timeline`, `Recenter`, `Walk` with `1st POV` / `3rd POV` + D-pad), smooth animated 3D-to-2D top-down camera transition, and stripped `(15F)`/`(36F)` floor tags from building labels.
- **Pedestrian Network (`paths.geojson`)**: Added `Gate 1 Flag Park Connector`, `CV Raman - Sports Ground Connector`, `Ganga West Crosswalk`, `Ganga Vedavathi Crosswalk`, `SRM College Rd Crosswalk 1 & 2`, and `North Plaza Crosswalk 3 & 4`.
- **Next.js + Three.js Upgrade (`web-next/`)**: Added Next.js 16 App Router frontend with `transpilePackages: ["three"]`, `/api/destinations` Neon PostgreSQL route handler, and responsive Desktop & Mobile UI/UX (`touch-action: none` map canvas, mobile category dropdown, bottom-sheet detail card).
- **Sports Complex & Food Court**: Added Tennis Area, Cricket Warm-Up Area, 2 Volleyball Courts, 3 Cricket Practice Nets, Food Court (Domino's, Belgian Waffle, Paradise, Baskin Robbins, Total Fresh), Cricket Pitch circle, and Football Ground with 8 evening/night floodlights in `SportsAndFoodCourtGenerator.ts`.
- **Flag Park Redesign**: Updated `FlagAndParkingGenerator.ts` with the octagonal Flag Plaza, interior walkway grid, 4 diamond spine islands with flanking bays & lamp posts, 2 diagonal cross-paths, sculpted grass berms, and perimeter trees.
- **QGIS Room & Cabin Seeding**: Added `server/scripts/seed_qgis_rooms.ts` to import all 581 QGIS point locations from `srmap_rooms_all.geojson` into Neon `campus_destinations`, keeping only Dr. Murali Krishna Enduri's faculty details.
- **Vedavathi Fountain & Ganga Hostel**: Repositioned the Vedavathi fountain to `(59.0, -42.0)` and fixed Ganga Hostel podium z-fighting.

---

## 📄 License & Attribution
- Developed for **SRM University–AP, Andhra Pradesh**.
- Map geometry & pedestrian vectors © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL).
- Basemap styles powered by [MapTiler Cloud](https://www.maptiler.com/).
