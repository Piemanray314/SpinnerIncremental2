import { copyFileSync, existsSync } from 'node:fs'
// Package the verified Functions bundle inside the Pages output artifact. This
// also works when the existing Git pipeline deploys only dist, not source files.
if (!existsSync('dist/index.html') || !existsSync('.cloud-build/index.js')) throw new Error('Build the app and Pages Functions before emitting the Pages worker.')
copyFileSync('.cloud-build/index.js', 'dist/_worker.js')
