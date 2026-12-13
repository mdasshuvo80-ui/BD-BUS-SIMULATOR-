package com.example.core.storage

import com.example.core.model.AppLanguage
import com.example.core.model.BusCatalog
import com.example.core.model.GameSettings
import com.example.core.model.GraphicsQuality
import com.example.core.model.PlayerProfile
import com.example.core.model.SaveData
import com.example.core.model.SteeringControlMode
import com.example.core.model.WalletBalance

sealed interface LoadResult {
    val data: SaveData

    data class Loaded(override val data: SaveData) : LoadResult
    data class CreatedDefault(override val data: SaveData) : LoadResult
    data class RecoveredFromCorruption(
        override val data: SaveData,
        val reason: String
    ) : LoadResult
}

class SaveLoadManager(
    private val backend: StorageBackend,
    private val clockMs: () -> Long = { System.currentTimeMillis() }
) {
    fun load(): LoadResult {
        val raw = backend.read(KEY_SAVE_DATA)
        if (raw.isNullOrBlank()) {
            val fresh = SaveData(lastSavedEpochMs = clockMs())
            save(fresh)
            return LoadResult.CreatedDefault(fresh)
        }

        return try {
            val parsed = deserialize(raw)
            LoadResult.Loaded(parsed)
        } catch (e: Exception) {
            val recovered = SaveData(lastSavedEpochMs = clockMs())
            save(recovered)
            LoadResult.RecoveredFromCorruption(
                data = recovered,
                reason = e.message ?: "Corrupted save payload"
            )
        }
    }

    fun save(data: SaveData): Boolean {
        return try {
            val sanitized = SaveData(
                schemaVersion = SaveData.CURRENT_SCHEMA_VERSION,
                profile = data.profile.sanitized(),
                wallet = data.wallet.sanitized(),
                settings = data.settings.sanitized(),
                lastSavedEpochMs = clockMs()
            )
            backend.write(KEY_SAVE_DATA, serialize(sanitized))
        } catch (_: Exception) {
            false
        }
    }

    fun resetToDefaults(): SaveData {
        val fresh = SaveData(lastSavedEpochMs = clockMs())
        save(fresh)
        return fresh
    }

    private fun serialize(data: SaveData): String {
        val root = linkedMapOf<String, Any?>(
            "schemaVersion" to data.schemaVersion,
            "lastSavedEpochMs" to data.lastSavedEpochMs,
            "profile" to linkedMapOf<String, Any?>(
                "playerName" to data.profile.playerName,
                "level" to data.profile.level,
                "experiencePoints" to data.profile.experiencePoints,
                "avatarId" to data.profile.avatarId,
                "completedTrips" to data.profile.completedTrips,
                "totalDistanceKm" to data.profile.totalDistanceKm,
                "unlockedBuses" to data.profile.unlockedBuses.toList(),
                "activeBusId" to data.profile.activeBusId,
                "unlockedRoutes" to data.profile.unlockedRoutes.toList(),
                "unlockedAchievements" to data.profile.unlockedAchievements.toList()
            ),
            "wallet" to linkedMapOf<String, Any?>(
                "coins" to data.wallet.coins,
                "diamonds" to data.wallet.diamonds
            ),
            "settings" to linkedMapOf<String, Any?>(
                "graphicsQuality" to data.settings.graphicsQuality.name,
                "soundVolume" to data.settings.soundVolume.toDouble(),
                "musicVolume" to data.settings.musicVolume.toDouble(),
                "isMuted" to data.settings.isMuted,
                "language" to data.settings.language.name,
                "controlSensitivity" to data.settings.controlSensitivity.toDouble(),
                "steeringMode" to data.settings.steeringMode.name,
                "controlScale" to data.settings.controlScale.toDouble(),
                "controlOffsetY" to data.settings.controlOffsetY.toDouble(),
                "controlOpacity" to data.settings.controlOpacity.toDouble()
            )
        )
        return PureJson.stringify(root)
    }

    @Suppress("UNCHECKED_CAST")
    private fun deserialize(raw: String): SaveData {
        val root = PureJson.parseObject(raw)
        val profileMap = root["profile"] as? Map<String, Any?>
            ?: throw IllegalArgumentException("Missing profile section")
        val walletMap = root["wallet"] as? Map<String, Any?>
            ?: throw IllegalArgumentException("Missing wallet section")
        val settingsMap = root["settings"] as? Map<String, Any?>
            ?: throw IllegalArgumentException("Missing settings section")

        val coins = asLong(walletMap["coins"])
            ?: throw IllegalArgumentException("Missing coins")
        val diamonds = asLong(walletMap["diamonds"])
            ?: throw IllegalArgumentException("Missing diamonds")
        if (coins < 0L || diamonds < 0L) {
            throw IllegalArgumentException("Negative balance in save payload")
        }

        val level = asInt(profileMap["level"]) ?: PlayerProfile.DEFAULT_LEVEL
        if (level < 1) {
            throw IllegalArgumentException("Invalid level in save payload")
        }

        val profile = PlayerProfile(
            playerName = (profileMap["playerName"] as? String) ?: PlayerProfile.DEFAULT_PLAYER_NAME,
            level = level,
            experiencePoints = asInt(profileMap["experiencePoints"]) ?: 0,
            avatarId = (profileMap["avatarId"] as? String) ?: PlayerProfile.DEFAULT_AVATAR_ID,
            completedTrips = asInt(profileMap["completedTrips"]) ?: 0,
            totalDistanceKm = asDouble(profileMap["totalDistanceKm"]) ?: 0.0,
            unlockedBuses = readStringSet(profileMap["unlockedBuses"]),
            activeBusId = (profileMap["activeBusId"] as? String) ?: BusCatalog.STARTER_BUS_ID,
            unlockedRoutes = readStringSet(profileMap["unlockedRoutes"]),
            unlockedAchievements = readStringSet(profileMap["unlockedAchievements"])
        ).sanitized()

        val wallet = WalletBalance(
            coins = coins,
            diamonds = diamonds
        ).sanitized()

        val graphicsName = (settingsMap["graphicsQuality"] as? String) ?: GraphicsQuality.HIGH.name
        val graphics = GraphicsQuality.entries.firstOrNull { it.name == graphicsName }
            ?: GraphicsQuality.HIGH

        val languageName = (settingsMap["language"] as? String) ?: AppLanguage.ENGLISH.name
        val language = AppLanguage.entries.firstOrNull { it.name == languageName }
            ?: AppLanguage.ENGLISH

        val steeringModeName = (settingsMap["steeringMode"] as? String) ?: SteeringControlMode.BUTTONS.name
        val steeringMode = SteeringControlMode.entries.firstOrNull { it.name == steeringModeName }
            ?: SteeringControlMode.BUTTONS

        val settings = GameSettings(
            graphicsQuality = graphics,
            soundVolume = (asDouble(settingsMap["soundVolume"]) ?: 0.80).toFloat(),
            musicVolume = (asDouble(settingsMap["musicVolume"]) ?: 0.65).toFloat(),
            isMuted = (settingsMap["isMuted"] as? Boolean) ?: false,
            language = language,
            controlSensitivity = (asDouble(settingsMap["controlSensitivity"]) ?: 1.00).toFloat(),
            steeringMode = steeringMode,
            controlScale = (asDouble(settingsMap["controlScale"]) ?: 1.00).toFloat(),
            controlOffsetY = (asDouble(settingsMap["controlOffsetY"]) ?: 0.00).toFloat(),
            controlOpacity = (asDouble(settingsMap["controlOpacity"]) ?: 0.90).toFloat()
        ).sanitized()

        return SaveData(
            schemaVersion = asInt(root["schemaVersion"]) ?: SaveData.CURRENT_SCHEMA_VERSION,
            profile = profile,
            wallet = wallet,
            settings = settings,
            lastSavedEpochMs = asLong(root["lastSavedEpochMs"]) ?: 0L
        )
    }

    private fun readStringSet(rawList: Any?): Set<String> {
        val list = rawList as? List<*> ?: return emptySet()
        val result = linkedSetOf<String>()
        for (item in list) {
            val s = item as? String
            if (!s.isNullOrBlank()) result.add(s)
        }
        return result
    }

    private fun asLong(value: Any?): Long? = (value as? Number)?.toLong()
    private fun asInt(value: Any?): Int? = (value as? Number)?.toInt()
    private fun asDouble(value: Any?): Double? = (value as? Number)?.toDouble()

    companion object {
        const val KEY_SAVE_DATA = "bd_bus_sim_save_v1"
    }
}

private object PureJson {
    fun stringify(value: Any?): String = buildString {
        appendValue(this, value)
    }

    private fun appendValue(sb: StringBuilder, value: Any?) {
        when (value) {
            null -> sb.append("null")
            is Boolean -> sb.append(value)
            is Number -> sb.append(value.toString())
            is String -> appendString(sb, value)
            is Map<*, *> -> {
                sb.append('{')
                var first = true
                for ((k, v) in value) {
                    if (!first) sb.append(',')
                    first = false
                    appendString(sb, k.toString())
                    sb.append(':')
                    appendValue(sb, v)
                }
                sb.append('}')
            }
            is Iterable<*> -> {
                sb.append('[')
                var first = true
                for (item in value) {
                    if (!first) sb.append(',')
                    first = false
                    appendValue(sb, item)
                }
                sb.append(']')
            }
            else -> appendString(sb, value.toString())
        }
    }

    private fun appendString(sb: StringBuilder, str: String) {
        sb.append('"')
        for (ch in str) {
            when (ch) {
                '"' -> sb.append("\\\"")
                '\\' -> sb.append("\\\\")
                '\b' -> sb.append("\\b")
                '\u000C' -> sb.append("\\f")
                '\n' -> sb.append("\\n")
                '\r' -> sb.append("\\r")
                '\t' -> sb.append("\\t")
                else -> {
                    if (ch.code < 0x20) {
                        sb.append(String.format(java.util.Locale.US, "\\u%04x", ch.code))
                    } else {
                        sb.append(ch)
                    }
                }
            }
        }
        sb.append('"')
    }

    fun parseObject(json: String): Map<String, Any?> {
        val parser = Parser(json)
        val result = parser.parseValue()
        parser.skipWhitespace()
        if (!parser.isAtEnd()) {
            throw IllegalArgumentException("Unexpected trailing JSON content")
        }
        @Suppress("UNCHECKED_CAST")
        return result as? Map<String, Any?>
            ?: throw IllegalArgumentException("Expected JSON object")
    }

    private class Parser(private val src: String) {
        private var pos = 0

        fun isAtEnd(): Boolean = pos >= src.length

        fun skipWhitespace() {
            while (pos < src.length && src[pos].isWhitespace()) {
                pos++
            }
        }

        fun parseValue(): Any? {
            skipWhitespace()
            if (pos >= src.length) throw IllegalArgumentException("Unexpected end of JSON")
            return when (src[pos]) {
                '{' -> parseObjectInternal()
                '[' -> parseArrayInternal()
                '"' -> parseString()
                't', 'f' -> parseBoolean()
                'n' -> parseNull()
                '-', in '0'..'9' -> parseNumber()
                else -> throw IllegalArgumentException("Unexpected character '${src[pos]}' at $pos")
            }
        }

        private fun parseObjectInternal(): Map<String, Any?> {
            pos++ // '{'
            val map = linkedMapOf<String, Any?>()
            skipWhitespace()
            if (pos < src.length && src[pos] == '}') {
                pos++
                return map
            }
            while (true) {
                skipWhitespace()
                if (pos >= src.length || src[pos] != '"') {
                    throw IllegalArgumentException("Expected object key at $pos")
                }
                val key = parseString()
                skipWhitespace()
                if (pos >= src.length || src[pos] != ':') {
                    throw IllegalArgumentException("Expected ':' at $pos")
                }
                pos++
                map[key] = parseValue()
                skipWhitespace()
                if (pos >= src.length) throw IllegalArgumentException("Unterminated object")
                when (src[pos]) {
                    ',' -> pos++
                    '}' -> {
                        pos++
                        return map
                    }
                    else -> throw IllegalArgumentException("Expected ',' or '}' at $pos")
                }
            }
        }

        private fun parseArrayInternal(): List<Any?> {
            pos++ // '['
            val list = mutableListOf<Any?>()
            skipWhitespace()
            if (pos < src.length && src[pos] == ']') {
                pos++
                return list
            }
            while (true) {
                list.add(parseValue())
                skipWhitespace()
                if (pos >= src.length) throw IllegalArgumentException("Unterminated array")
                when (src[pos]) {
                    ',' -> pos++
                    ']' -> {
                        pos++
                        return list
                    }
                    else -> throw IllegalArgumentException("Expected ',' or ']' at $pos")
                }
            }
        }

        private fun parseString(): String {
            pos++ // '"'
            val sb = StringBuilder()
            while (pos < src.length) {
                val ch = src[pos++]
                when (ch) {
                    '"' -> return sb.toString()
                    '\\' -> {
                        if (pos >= src.length) throw IllegalArgumentException("Unterminated escape")
                        when (val esc = src[pos++]) {
                            '"' -> sb.append('"')
                            '\\' -> sb.append('\\')
                            '/' -> sb.append('/')
                            'b' -> sb.append('\b')
                            'f' -> sb.append('\u000C')
                            'n' -> sb.append('\n')
                            'r' -> sb.append('\r')
                            't' -> sb.append('\t')
                            'u' -> {
                                if (pos + 4 > src.length) throw IllegalArgumentException("Bad unicode escape")
                                val hex = src.substring(pos, pos + 4)
                                sb.append(hex.toInt(16).toChar())
                                pos += 4
                            }
                            else -> throw IllegalArgumentException("Invalid escape '\\$esc'")
                        }
                    }
                    else -> sb.append(ch)
                }
            }
            throw IllegalArgumentException("Unterminated string")
        }

        private fun parseBoolean(): Boolean {
            return if (src.startsWith("true", pos)) {
                pos += 4
                true
            } else if (src.startsWith("false", pos)) {
                pos += 5
                false
            } else {
                throw IllegalArgumentException("Invalid boolean at $pos")
            }
        }

        private fun parseNull(): Any? {
            if (src.startsWith("null", pos)) {
                pos += 4
                return null
            }
            throw IllegalArgumentException("Invalid null at $pos")
        }

        private fun parseNumber(): Number {
            val start = pos
            if (src[pos] == '-') pos++
            var isFloat = false
            while (pos < src.length) {
                val c = src[pos]
                if (c in '0'..'9') {
                    pos++
                } else if (c == '.' || c == 'e' || c == 'E' || c == '+' || c == '-') {
                    if (c == '-' && pos == start + 1) break
                    isFloat = true
                    pos++
                } else {
                    break
                }
            }
            val token = src.substring(start, pos)
            return if (isFloat) {
                token.toDouble()
            } else {
                token.toLong()
            }
        }
    }
}
