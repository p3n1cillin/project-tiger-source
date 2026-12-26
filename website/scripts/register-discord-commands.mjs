// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Registers the bot's global slash commands (every command in worker/discord-bot.mjs) with Discord. A PUT replaces the whole list. Run once, and again after changing them.
// Usage: node scripts/register-discord-commands.mjs <application-id>
// It asks for the bot token without echoing it; the token is used once and never stored.
import {commands} from '../worker/discord-bot.mjs';

const appId=process.argv[2];
if(!/^\d{17,20}$/.test(appId||''))throw new Error('Pass the application ID from the Discord Developer Portal (General Information).');

function askHidden(question){
 return new Promise(resolve=>{
  process.stdout.write(question);
  const input=process.stdin;let value='';
  input.setRawMode?.(true);input.resume();input.setEncoding('utf8');
  input.on('data',function onData(ch){
   if(ch==='\r'||ch==='\n'||ch==='\u0004'){input.setRawMode?.(false);input.pause();input.removeListener('data',onData);process.stdout.write('\n');resolve(value.trim());}
   else if(ch==='\u0003')process.exit(1);
   else if(ch==='\u007f'||ch==='\b')value=value.slice(0,-1);
   else value+=ch;
  });
 });
}

const token=await askHidden('Bot token (Developer Portal → Bot → Reset Token), input hidden: ');
const response=await fetch(`https://discord.com/api/v10/applications/${appId}/commands`,{method:'PUT',headers:{Authorization:`Bot ${token}`,'Content-Type':'application/json'},body:JSON.stringify(commands)});
if(!response.ok)throw new Error(`Discord refused the commands (${response.status}): ${(await response.text()).slice(0,300)}`);
console.log(`Registered ${commands.length} commands: ${commands.map(c=>'/'+c.name).join(', ')}.`);
