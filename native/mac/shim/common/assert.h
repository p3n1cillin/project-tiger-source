// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include <cerrno>
#include "common/logging/log.h"
[[noreturn]] void d1m_stop(const std::string& text);
#define ASSERT(c) do { if (!(c)) [[unlikely]] d1m_stop("assertion failed: " #c); } while (0)
#define ASSERT_MSG(c, ...) do { if (!(c)) [[unlikely]] d1m_stop(fmt::format(__VA_ARGS__)); } while (0)
#define UNREACHABLE() d1m_stop("unreachable code")
#define UNREACHABLE_MSG(...) d1m_stop(fmt::format(__VA_ARGS__))
