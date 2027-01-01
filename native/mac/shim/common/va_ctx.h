// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include "common/types.h"
namespace Common {
struct VaList { u32 gp_offset, fp_offset; void* overflow_arg_area; void* reg_save_area; };
struct VaRegSave { u64 gp[6]; __int128 fp[8]; };
struct VaCtx { VaRegSave reg_save_area; VaList va_list; };
void LoadGuestVaCtx(VaCtx& ctx);
}
