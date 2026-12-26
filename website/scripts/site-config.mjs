// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Central site configuration: public links and metadata shared by the page generator.
export const SITE={
 name:'Project Tiger',
 origin:'https://d1reimagined.com',
 tagline:'An independent, open-source effort to preserve the original Destiny and run it on PC, where it was never released.',
 // The open-source project repository.
 repoUrl:'https://github.com/p3n1cillin/project-tiger-source',
 // Site buttons use their own permanent invite so Discord's invite list shows website joins separately.
 discordInvite:'https://discord.gg/SktgRbWvDd',
 // d1reimagined.com/discord (for YouTube, GitHub and posts elsewhere) uses the original invite.
 discordShortLink:'https://discord.gg/Mdh9vEhyFG',
 youtubeUrl:'https://www.youtube.com/@d1reimagined',
 // Opens YouTube's subscribe prompt for signed-in viewers.
 youtubeSubscribe:'https://www.youtube.com/@d1reimagined?sub_confirmation=1',
 license:'open source'
};
export const discordConfigured=!SITE.discordInvite.includes('REPLACE-WITH-INVITE');
