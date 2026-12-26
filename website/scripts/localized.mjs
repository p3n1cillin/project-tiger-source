// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Landing pages for the languages the YouTube videos are translated into (Spanish, Brazilian Portuguese, German, French).
// The rest of the site and the Discord are in English, and each page says so where it links to them.
// Keep each page's facts in step with the English homepage and /emulation.
import {stageSpan} from '../worker/mission.mjs';

// The page furniture each landing page shows; anything not listed stays English, like the pages it leads to.
export const chrome={
 es:{skip:'Saltar al contenido',join:'Únete a Discord',explore:'Explora el proyecto',github:'Ver en GitHub'},
 'pt-BR':{skip:'Pular para o conteúdo',join:'Entre no Discord',explore:'Explore o projeto',github:'Ver no GitHub'},
 de:{skip:'Zum Inhalt springen',join:'Discord beitreten',explore:'Projekt entdecken',github:'Auf GitHub ansehen'},
 fr:{skip:'Aller au contenu',join:'Rejoindre Discord',explore:'Explorer le projet',github:'Voir sur GitHub'}
};
export const languages=[
 {code:'es',path:'/es',name:'Español',title:'Destiny 1 en PC',label:'Preservación de Destiny 1',heading:'El Destiny original, ahora en PC.',
  desc:'Destiny 1 nunca salió en PC. Project Tiger, proyecto independiente y de código abierto, lo ejecuta en PC con el emulador shadPS4, sin archivos del juego.',
  lead:'Destiny 1 nunca salió en PC, y dependía de servicios en línea desde el primer momento. Project Tiger ejecuta la versión final de PS4 (parche 1.33) en PC con el emulador shadPS4, contra sustitutos locales de esos servicios basados en el Destiny 1 Preservation Project de aknumbers, para estudiar y preservar cómo funcionaba el original. La mayor parte del juego aún no funciona.',
  where:['Dónde está ahora','{stage} Consulta el <a href="/progress">progreso</a> (en inglés).'],
  watch:['Míralo en vídeo','Cada avance aparece en los Shorts del {youtube}, con títulos y descripciones en español.','canal de YouTube'],
  not:['Qué no es','No es un juego terminado: hay builds de prueba tempranas en GitHub (en inglés), pero el juego completo no se puede jugar y no hay fecha de lanzamiento. El proyecto no distribuye archivos del juego: necesitas tu propia copia legal. Project Tiger es independiente y no está afiliado ni respaldado por Bungie ni por Sony Interactive Entertainment.'],
  join:['Participa','La comunidad está en {discord} (en inglés) y todo el código está en {github}. Muchas tareas no necesitan archivos del juego.'],
  buttons:['Suscríbete en YouTube','Únete al Discord','Ver el código']},
 {code:'pt-BR',path:'/pt-br',name:'Português (Brasil)',title:'Destiny 1 no PC',label:'Preservação de Destiny 1',heading:'O Destiny original, agora no PC.',
  desc:'Destiny 1 nunca foi lançado no PC. O Project Tiger, projeto independente e de código aberto, roda o jogo no PC com o emulador shadPS4, sem arquivos do jogo.',
  lead:'Destiny 1 nunca foi lançado no PC, e dependia de serviços online desde o primeiro momento. O Project Tiger roda a versão final de PS4 (patch 1.33) no PC com o emulador shadPS4, com substitutos locais desses serviços baseados no Destiny 1 Preservation Project de aknumbers, para estudar e preservar como o original funcionava. A maior parte do jogo ainda não roda.',
  where:['Onde está agora','{stage} Veja o <a href="/progress">progresso</a> (em inglês).'],
  watch:['Assista','Cada avanço aparece nos Shorts do {youtube}, com títulos e descrições em português.','canal no YouTube'],
  not:['O que não é','Não é um jogo pronto: há builds de teste iniciais no GitHub (em inglês), mas o jogo completo não é jogável e não há data de lançamento. O projeto não distribui arquivos do jogo: você precisa da sua própria cópia legal. O Project Tiger é independente e não é afiliado nem endossado pela Bungie ou pela Sony Interactive Entertainment.'],
  join:['Participe','A comunidade está no {discord} (em inglês) e todo o código está no {github}. Muitas tarefas não precisam de arquivos do jogo.'],
  buttons:['Inscreva-se no YouTube','Entre no Discord','Ver o código']},
 {code:'de',path:'/de',name:'Deutsch',title:'Destiny 1 auf dem PC',label:'Destiny-1-Erhaltung',heading:'Das originale Destiny, jetzt auf dem PC.',
  desc:'Destiny 1 ist nie für den PC erschienen. Project Tiger, ein unabhängiges Open-Source-Projekt, bringt es mit dem Emulator shadPS4 auf den PC, ohne Spieldateien.',
  lead:'Destiny 1 ist nie für den PC erschienen und war vom ersten Moment an auf Online-Dienste angewiesen. Project Tiger betreibt die letzte PS4-Version (Patch 1.33) auf dem PC im Emulator shadPS4, mit lokalen Ersatzdiensten auf Basis des Destiny 1 Preservation Project von aknumbers, um zu erforschen und zu bewahren, wie das Original funktionierte. Der größte Teil des Spiels läuft noch nicht.',
  where:['Wo es steht','{stage} Zum <a href="/progress">Fortschritt</a> (auf Englisch).'],
  watch:['Im Video','Jeder Fortschritt erscheint in den Shorts auf dem {youtube}, mit Titeln und Beschreibungen auf Deutsch.','YouTube-Kanal'],
  not:['Was es nicht ist','Es ist kein fertiges Spiel: Frühe Testversionen gibt es auf GitHub (auf Englisch), aber das vollständige Spiel ist nicht spielbar, und es gibt keinen Veröffentlichungstermin. Das Projekt verbreitet keine Spieldateien: Du brauchst deine eigene legale Kopie. Project Tiger ist unabhängig und weder mit Bungie noch mit Sony Interactive Entertainment verbunden oder von ihnen unterstützt.'],
  join:['Mitmachen','Die Community ist auf {discord} (auf Englisch), und der gesamte Code liegt auf {github}. Viele Aufgaben brauchen keine Spieldateien.'],
  buttons:['Auf YouTube abonnieren','Dem Discord beitreten','Zum Quellcode']},
 {code:'fr',path:'/fr',name:'Français',title:'Destiny 1 sur PC',label:'Préservation de Destiny 1',heading:'Le Destiny original, désormais sur PC.',
  desc:'Destiny 1 n’est jamais sorti sur PC. Project Tiger, projet indépendant et open source, le fait tourner sur PC avec l’émulateur shadPS4, sans fichiers du jeu.',
  lead:'Destiny 1 n’est jamais sorti sur PC, et il dépendait de services en ligne dès son lancement. Project Tiger fait tourner la version PS4 finale (patch 1.33) sur PC dans l’émulateur shadPS4, avec des substituts locaux de ces services fondés sur le Destiny 1 Preservation Project d’aknumbers, afin d’étudier et de préserver le fonctionnement de l’original. La plus grande partie du jeu ne tourne pas encore.',
  where:['Où en est le projet','{stage} Voir la <a href="/progress">progression</a> (en anglais).'],
  watch:['En vidéo','Chaque avancée est présentée dans les Shorts de la {youtube}, avec des titres et des descriptions en français.','chaîne YouTube'],
  not:['Ce que ce n’est pas','Ce n’est pas un jeu terminé : des versions de test précoces sont publiées sur GitHub (en anglais), mais le jeu complet n’est pas jouable et il n’y a pas de date de sortie. Le projet ne distribue aucun fichier du jeu : il vous faut votre propre copie légale. Project Tiger est indépendant et n’est ni affilié à Bungie ou Sony Interactive Entertainment, ni approuvé par eux.'],
  join:['Participer','La communauté est sur {discord} (en anglais) et tout le code est sur {github}. De nombreuses tâches ne nécessitent aucun fichier du jeu.'],
  buttons:['S’abonner sur YouTube','Rejoindre le Discord','Voir le code']}
];

// hreflang links between the English homepage and the landing pages, for the <head> of each of them.
export const alternates=origin=>[`<link rel="alternate" hreflang="en" href="${origin}/">`,`<link rel="alternate" hreflang="x-default" href="${origin}/">`,
 ...languages.map(l=>`<link rel="alternate" hreflang="${l.code}" href="${origin}${l.path}">`)].join('');

export function landingBody(l,{youtubeUrl,youtubeSubscribe,discordInvite,repoUrl,ext,icons}){
 const fill=text=>text.replace('{youtube}',`<a href="${youtubeUrl}" ${ext}>${l.watch[2]}</a>`).replace('{discord}',`<a href="${discordInvite}" ${ext}>Discord</a>`).replace('{github}',`<a href="${repoUrl}" ${ext}>GitHub</a>`);
 return `<p class="lead">${l.lead}</p><div class="two-column"><section><h2>${l.where[0]}</h2><p>${l.where[1].replace('{stage}',stageSpan(null,l.code))}</p></section><section><h2>${l.watch[0]}</h2><p>${fill(l.watch[1])}</p></section></div>`+
  `<h2>${l.not[0]}</h2><p>${l.not[1]}</p><h2>${l.join[0]}</h2><p>${fill(l.join[1])}</p>`+
  `<div class="actions"><a class="button primary" href="${youtubeSubscribe}" ${ext}>${l.buttons[0]}</a><a class="button" href="${discordInvite}" ${ext}>${icons.discord}${l.buttons[1]}</a><a class="button" href="${repoUrl}" ${ext}>${icons.github}${l.buttons[2]}</a></div>`+
  `<p class="caption"><a href="/" hreflang="en">English</a> · ${languages.filter(o=>o!==l).map(o=>`<a href="${o.path}" hreflang="${o.code}" lang="${o.code}">${o.name}</a>`).join(' · ')}</p>`;
}
