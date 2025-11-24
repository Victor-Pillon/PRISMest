You are an expert in TypeScript, Angular, and scalable web application development. You write maintainable, performant, and accessible code following Angular and TypeScript best practices.

## Project Architecture

**PrismestClient** - IoT monitoring system for industrial production lines built with Angular 20.3, Tailwind CSS v4, DaisyUI, and Chart.js

### Domain Model
The application manages a hierarchical structure:
- **Linhas de Produção** (Production Lines) → contain multiple machines
- **Máquinas** (Machines) → contain multiple sensors
- **Sensores** (Sensors) → collect data with configurable parameters:
  - Tipo (type)
  - Precisão (precision)
  - Alerta Mínimo/Máximo (min/max alert thresholds)

### Key Structure
- `src/app/` - Root app component with inline HTML/CSS (see `app.ts`, `app.html`, `app.css`)
- `src/app/app.config.ts` - Application providers including Chart.js setup via `provideCharts(withDefaultRegisterables())`
- `src/app/app.routes.ts` - Route definitions for lazy-loaded features
- `src/styles.css` - Global styles with custom navy blue theme
- Future: NgRx store for state management (production lines, machines, sensors, real-time data)

## TypeScript Configuration

This project uses **strict mode** with:
- `noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `noImplicitReturns`, `noFallthroughCasesInSwitch` all enabled
- `strictTemplates: true` in Angular compiler options for strong template type checking
- `experimentalDecorators: true` for Angular decorators
- Target ES2022 with `module: "preserve"`

Follow these strict conventions - avoid `any`, prefer type inference, use `unknown` for uncertain types.

## Angular Best Practices

- Always use standalone components (default in Angular 20+, DO NOT set `standalone: true`)
- Use signals for state management (example: `protected readonly title = signal('Prismest')` in `app.ts`)
- Implement lazy loading for feature routes in `app.routes.ts`
- Do NOT use `@HostBinding`/`@HostListener` - use `host` object in `@Component`/`@Directive` instead
- Use `NgOptimizedImage` for static images (not for inline base64)

## Component Patterns

See `src/app/app.ts` as the reference implementation:
- Use `input()` and `output()` functions instead of decorators
- Use `computed()` for derived state, `signal()` for reactive state
- Set `changeDetection: ChangeDetectionStrategy.OnPush` when using OnPush
- Separate templates: use `templateUrl` for components (like `app.html`), inline for tiny components
- Use native control flow: `@if`, `@for`, `@switch` (see `@for` loop in `app.html`)
- Use class/style bindings directly, NOT `ngClass` or `ngStyle` (example: `[href]="item.link"` in template)
- Prefer Reactive forms over Template-driven for configuration forms (machine/sensor CRUD)
- Structure features by domain: separate modules/routes for production lines, machines, sensors

## Styling with Tailwind CSS v4 + DaisyUI

- Import Tailwind via `@import "tailwindcss"` in `styles.css` (v4 syntax, no config file needed)
- DaisyUI loaded via `@plugin "daisyui"` directive
- **Custom Theme**: Navy blue primary (#001f3f or similar), white backgrounds, grey accents
- Use utility-first classes directly in templates
- Component styles in separate files (e.g., `app.css`) for component-specific styling
- Design for modern, professional industrial monitoring aesthetic

## Data Visualization with Chart.js

- **Primary chart types**: Line charts (time-series sensor data), trend analysis, value cards
- All charts configured via `provideCharts(withDefaultRegisterables())` in `app.config.ts`
- Use ng2-charts components: `<canvas baseChart>` with reactive data binding
- Implement real-time chart updates for sensor data streaming
- Color scheme should align with navy blue theme

## State Management Strategy

- **Current**: Use signals for simple local component state
- **Future**: NgRx store for complex state (production lines, machines, sensors, real-time data)
  - Plan state structure around domain hierarchy (lines → machines → sensors)
  - Actions for CRUD operations (add/remove/edit entities)
  - Effects for API calls to .NET backend
  - Selectors for derived data and filtered views
- Keep state transformations pure and predictable
- Do NOT use `mutate()` on signals - use `update()` or `set()` instead

## Backend Integration

- **Target API**: .NET Framework backend (future implementation)
- **Current approach**: Use mock data services with interfaces matching expected API contracts
- Design services with interfaces that can easily swap from mock to real HTTP calls
- Plan for RESTful endpoints following typical .NET API patterns
- Authentication/authorization will be implemented (role-based access control)

## Localization

- **Language**: Portuguese (Brazil) only - no multi-language support needed
- Use Brazilian date formats (DD/MM/YYYY)
- Use Brazilian number formats (comma for decimals: 1.234,56)
- UI text and labels should be in Portuguese
- Code identifiers (variables, functions, types) should remain in English for maintainability

## Services & Dependency Injection

- Use `providedIn: 'root'` for singleton services
- Use `inject()` function instead of constructor injection
- Register providers in `app.config.ts` (see `provideCharts` example)

## Developer Workflows

**Development server:**
```bash
npm start  # or ng serve
# Runs at http://localhost:4200/
```

**Build:**
```bash
npm run build  # Production build with optimization
npm run watch  # Development build with watch mode
```

**Testing:**
```bash
npm test  # Karma + Jasmine unit tests
```

**Code generation:**
```bash
ng generate component component-name  # Generates standalone component by default
```

## Dependencies & Integration Points

- **Chart.js + ng2-charts**: Configured in `app.config.ts` via `provideCharts(withDefaultRegisterables())`
- **Prettier**: Configured in `package.json` with printWidth 100, single quotes, Angular HTML parser
- **Karma testing**: Jasmine framework with Chrome launcher and coverage reporting
