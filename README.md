# Roomshape

Roomshape is an interactive furniture layout studio for Avalon Dogpatch unit #00C-379. Switch between 3D Orbit and the north-up 2D plan to drag, rotate, hide, and duplicate pieces. Save a layout to keep it in the current browser, or use **Add apartment** to build a new plan or import/export JSON.

## Run locally

```sh
npm ci
npm run dev
```

The production workflow is `npm run build` followed by `npm start` (port 4173, or set `PORT`). Run `npm test` on Node 24 to check plan geometry, JSON validation, and layout helpers.

## Add an apartment

Register an `ApartmentPlan` in `src/data/apartments/index.ts`, or export a plan in the app to get a JSON template. Geometry is measured in feet, with +X to the right and +Z toward the top in the 2D view. Wall openings use distances from each wall's start. Catalog dimensions are defined in inches.

Avalon's listing supplies the advertised 784 sq ft and the public floor-plan reference. The model uses that reference and the provided room dimensions; it is an approximation, not a survey or a guarantee of furniture clearance.
