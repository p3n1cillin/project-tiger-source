// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include <string>
#include <fmt/format.h>
void d1m_say(const std::string& text);
#define LOG_CRITICAL(cls, ...) d1m_say(fmt::format(__VA_ARGS__))
#define LOG_ERROR(cls, ...) d1m_say(fmt::format(__VA_ARGS__))
#define LOG_WARNING(cls, ...) d1m_say(fmt::format(__VA_ARGS__))
#define LOG_INFO(cls, ...) d1m_say(fmt::format(__VA_ARGS__))
