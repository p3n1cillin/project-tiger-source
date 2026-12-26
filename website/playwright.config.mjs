// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {defineConfig} from '@playwright/test';
// On Windows the checks use installed Chrome; elsewhere (Linux, CI) they use Playwright's bundled Chromium.
const windows=process.platform==='win32';
export default defineConfig({testDir:'./browser-tests',timeout:90000,fullyParallel:false,workers:1,reporter:'list',outputDir:(process.env.D1_QA_OUTPUT||'test-results/qa')+'/browser-results',use:{baseURL:'https://d1reimagined.com',trace:'retain-on-failure'},projects:[{name:'chromium',use:{browserName:'chromium',...(process.env.CI||!windows?{}:{channel:'chrome'})}},{name:'firefox',use:{browserName:'firefox'}},{name:'webkit',use:{browserName:'webkit'}}],webServer:{command:'node scripts/preview.mjs',url:'http://127.0.0.1:8767',reuseExistingServer:!process.env.CI,timeout:30000}});
