# poc-station

Problem-based playground lab for testing proof-of-concept solutions and patterns. This lab is built with Angular and Angular Material.

Deployed at: https://poc-station.netlify.app/

Netlify serves the Angular app through a SPA fallback configured in `public/_redirects`, so direct visits and page refreshes on nested routes load the app correctly.

## Development server

Install dependencies and start the development server:

```bash
npm install
ng serve
```

Open `http://localhost:4200/`. The application reloads automatically when source files change.

## Workspace

The home page is a lab directory for experiments. Select **Reorder table entries** to open the interactive PoC:

- **Option 1** moves the shared set of 40 service requests up or down using adjacent-row controls.
- **Option 2** sets a request's exact position using an inline input, simulates a two-second database update, and saves the reordered list in browser local storage. Both options share the same saved order.
- **Option 3** reorders by dragging rows. It suits lists visible together; very large or paged datasets should store rank values server-side so each move does not rewrite the entire order.
- **Option 3.1** adds search, sorting, and an ordering-mode toggle. In ordering mode, users can move rows with accessible up/down buttons or keep using drag and drop.

Angular Material is installed and configured with a Material 3 theme and Roboto typography in `src/material-theme.scss`.

## Source structure

The app is organized by feature. `src/app/features/reorder-table/` contains the shared navigation layout, the option pages, local-storage data access, and the request model. Add another table-ordering approach under `pages/` and attach it as a child route of the feature layout.

## Build and tests

Build the application:

```bash
ng build
```

Run unit tests:

```bash
ng test
```

Generate components and other lab code with the Angular CLI, for example `ng generate component component-name`.
