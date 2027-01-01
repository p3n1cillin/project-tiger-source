// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "common/types.h"
namespace Core {
struct GuestTscScale { u64 frac_multiplier, integer_part; };
GuestTscScale GetGuestTscScale();
}
