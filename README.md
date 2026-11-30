# Setup Guide

> **Note:** Make sure you are in the `frontend` folder before running setup or development commands:
>
> ```bash
> cd frontend
> ```

1. Install dependencies (including `@webcontainer/api`, `@xterm/xterm`, and `@xterm/addon-fit` if not already in `package.json`):

   ```bash
   npm install
   ```

   If those packages are not yet in `package.json`, install them explicitly:

   ```bash
   npm install @webcontainer/api @xterm/xterm @xterm/addon-fit
   ```

2. Make sure your dev server and hosting platform return these headers on your app responses:

- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`

   Add them to `vite.config.js`:

   ```js
   import { defineConfig } from "vite";
   import react from "@vitejs/plugin-react";

   export default defineConfig({
     plugins: [react()],
     server: {
       headers: {
         "Cross-Origin-Opener-Policy": "same-origin",
         "Cross-Origin-Embedder-Policy": "require-corp",
       },
     },
     preview: {
       headers: {
         "Cross-Origin-Opener-Policy": "same-origin",
         "Cross-Origin-Embedder-Policy": "require-corp",
       },
     },
   });
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

4. In the app, wait until the preview status shows the workspace is ready.

   In the bottom terminal pane, run:

   ```bash
   npm run dev
   ```

   Edit `index.js` to see changes update in the preview."# capstone_webcontainer_mini_poc" 
