// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Writes wrangler.deploy.jsonc (git-ignored): wrangler.jsonc with the real D1 database id, which is not in the repository.
// The id comes from WEBSITE_DATABASE_ID, or from the git-ignored deployment.local.json ({"database_id":"..."}).
import {readFile,writeFile} from 'node:fs/promises';
const at=file=>new URL('../'+file,import.meta.url),placeholder='00000000-0000-0000-0000-000000000000';
const id=process.env.WEBSITE_DATABASE_ID||await readFile(at('deployment.local.json'),'utf8').then(text=>JSON.parse(text).database_id,error=>{if(error.code!=='ENOENT')throw error;});
if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id||'')||id===placeholder){console.error('Set WEBSITE_DATABASE_ID, or write {"database_id":"..."} to website/deployment.local.json (npx wrangler d1 list shows the id).');process.exit(1);}
const config=await readFile(at('wrangler.jsonc'),'utf8');
if(!config.includes(placeholder))throw new Error('wrangler.jsonc has no database_id placeholder');
await writeFile(at('wrangler.deploy.jsonc'),config.replace(placeholder,id));
