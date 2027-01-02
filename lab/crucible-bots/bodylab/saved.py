# SPDX-License-Identifier: GPL-2.0-or-later
"""What a tool wrote down for its next start."""
import json


def saved(path):
    """Its contents, {} when there is none or a crash of the PC left it damaged (a file full of zeros kept the bots out of every match)."""
    try:
        with open(path, encoding='utf-8') as f:
            got = json.load(f)
    except (OSError, ValueError):
        return {}
    return got if isinstance(got, dict) else {}
