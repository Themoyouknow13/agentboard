# AgentBoard

A browser whiteboard for sketching AI agent flowcharts: routers, tool calls, memory, approvals and the arrows between them.

## Features

- Shapes for agent diagrams: rectangle, rounded pill, diamond (router), hexagon (memory), sticky note and group frame, plus freehand-to-shape.
- Connectors with editable labels, routing, snapping and a minimap.
- Properties panel, context menu, zoom/pan, and a command palette (Ctrl/Cmd + K).
- Starter templates and a sample agent flow.
- Export as Mermaid, JSON or SVG, and re-import JSON.
- Share a board through a link (the board is encoded in the URL hash) or sync boards to a GitHub gist.
- Engine modules (geometry, routing, layout, binding, serialization, share URL, gist sync) have unit tests.

## Run it

```bash
npm install
npm run dev     # Vite dev server
npm test        # Vitest
npm run build
```

Built with React 19, Vite, Tailwind CSS 4 and Zustand. The `desktop/` folder contains a Windows (WebView2) wrapper project.