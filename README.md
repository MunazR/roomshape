# Roomshape

Roomshape is an interactive furniture layout studio for Avalon Dogpatch unit #00C-379. Switch between 3D Orbit and the north-up 2D plan to drag, rotate, hide, and duplicate pieces. Save a layout to keep it in the current browser, or use **Add apartment** to build a new plan or import/export JSON.

## Run locally

Use Node.js 24 and npm. Unzip the source, open a terminal in the project folder, and run:

```sh
cd app
npm ci
npm run dev
```

Open the local URL Vite prints (normally http://localhost:5173).

The production workflow is `npm run build` followed by `npm start` (port 4173, or set `PORT`). Run `npm test` on Node 24 to check plan geometry, JSON validation, and layout helpers.

GitHub Pages serves the built app from the root of `main`. To refresh it from the repository root after installing dependencies:

```sh
(cd app && npm run build)
cp -R app/dist/. .
```

Remove superseded bundles from `assets/`, then commit the updated static files, including `.nojekyll`.

## Add an apartment

Register an `ApartmentPlan` in `app/src/data/apartments/index.ts`, or export a plan in the app to get a JSON template. Geometry is measured in feet, with +X to the right and +Z toward the top in the 2D view. Wall openings use distances from each wall's start. Catalog dimensions are defined in inches.

In the room builder, position rooms using the X and Z coordinates of their lower-left corners. Shared walls get a door automatically; use **Add door or window** to place an opening at a specific offset. To compare apartments, leave **Include my furniture set** checked or add the set later from the sidebar. Piece dimensions can be changed in the inspector.

Red outlines flag when furniture overlaps another piece or a built-in fixture, or crosses a wall. A computer chair can tuck partway under the desk without a warning. These are horizontal footprint warnings; they do not model height clearance or door swings. **Reset**, next to **Save layout**, restores the default layout after confirmation and can be undone for ten seconds or until the next edit or save. Undo restores the working layout and the last save separately.

Avalon's listing supplies the advertised 784 sq ft and the public floor-plan reference. The model uses that reference and the provided room dimensions; it is an approximation, not a survey or a guarantee of furniture clearance.
