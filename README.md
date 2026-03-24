# Knowledge Graph Tool

This is a React-based Single Page Application (SPA) for visualizing and interacting with Knowledge Graphs. It is built using Vite, TypeScript, Tailwind CSS, and D3.js.

## Prerequisites

- Node.js (v18 or higher recommended)
- npm (Node Package Manager)

## Build Procedures

### 1. Install Dependencies

Before running or building the application, you need to install all required dependencies. Run the following command in the root directory of the project:

```bash
npm install
```

### 2. Development Server

To start the local development server with hot-module replacement (HMR), run:

```bash
npm run dev
```

This will start the Vite development server. By default, it will be accessible at `http://localhost:5173` (or port `3000` depending on your environment configuration).

### 3. Production Build

To create a production-ready build of the application, run:

```bash
npm run build
```

This command performs two steps:
1. `tsc`: Runs the TypeScript compiler to check for type errors.
2. `vite build`: Bundles the application, minifies the code, and optimizes assets for production.

The compiled static files will be output to the `dist/` directory.

### 4. Preview Production Build

To locally preview the production build that was generated in the `dist/` directory, run:

```bash
npm run preview
```

This starts a local static web server that serves the files from the `dist/` directory, allowing you to verify that the production build works correctly before deployment.

## Deployment

Since this is a Client-Side SPA, deploying the application simply involves hosting the contents of the `dist/` directory on any static file hosting service (e.g., Vercel, Netlify, GitHub Pages, AWS S3, or the AI Studio platform).

No custom Node.js server is required to run the production build.
