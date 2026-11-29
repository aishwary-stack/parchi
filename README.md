# Parchi

Multilingual order slips for service counters.

## Run the counter

Run `docker compose up --build` in this directory, then open http://localhost:3000. The labelled bakery sample works without keys. For live speech and translation, set SARVAM_API_KEY on the server. Two physical phones require a shared, reachable HTTPS deployment and persistent storage.

## Browser demo on Vercel

Import this repository. Set Root Directory to demo, Framework Preset to Other, leave the build command empty and serve the root of that directory. The demo stores orders in one browser and supports separate station tabs. After changing source, run node build-demo.js from the repository root and commit the regenerated demo/index.html.

## Check the handoff

With Node 24, run `node handoff-test.js`.
