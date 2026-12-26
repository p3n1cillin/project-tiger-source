// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
export default {fetch(request){const url=new URL(request.url);return Response.redirect('https://d1reimagined.com'+url.pathname+url.search,301);}};
