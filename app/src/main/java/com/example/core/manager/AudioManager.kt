package com.example.core.manager

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import com.example.core.model.GameSettings
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

data class AudioState(
    val masterVolume: Float = 1.0f,
    val musicVolume: Float = 0.65f,
    val sfxVolume: Float = 0.80f,
    val isMuted: Boolean = false,
    val isMusicPlaying: Boolean = false
) {
    val effectiveMusicVolume: Float
        get() = if (isMuted) 0f else (masterVolume * musicVolume).coerceIn(0f, 1f)

    val effectiveSfxVolume: Float
        get() = if (isMuted) 0f else (masterVolume * sfxVolume).coerceIn(0f, 1f)
}

interface AudioController {
    val state: StateFlow<AudioState>

    fun initialize(settings: GameSettings)
    fun setMasterVolume(volume: Float)
    fun setMusicVolume(volume: Float)
    fun setSfxVolume(volume: Float)
    fun setMuted(muted: Boolean)
    fun applySettings(settings: GameSettings)
    fun playUiClick()
    fun playSuccessChime()
    fun playErrorTone()
    fun toggleMusicPreview()
    fun stopMusic()
    fun release()
}

/**
 * Reusable procedural Android AudioTrack manager.
 * Synthesizes clean tones without external or copyrighted audio assets.
 */
class AndroidAudioManager : AudioController {

    private val _state = MutableStateFlow(AudioState())
    override val state: StateFlow<AudioState> = _state.asStateFlow()

    private val executor: ExecutorService = Executors.newSingleThreadExecutor()
    @Volatile
    private var released = false
    @Volatile
    private var musicLoopActive = false
    private var activeMusicTrack: AudioTrack? = null

    override fun initialize(settings: GameSettings) {
        applySettings(settings)
    }

    override fun setMasterVolume(volume: Float) {
        _state.value = _state.value.copy(masterVolume = volume.coerceIn(0f, 1f))
    }

    override fun setMusicVolume(volume: Float) {
        _state.value = _state.value.copy(musicVolume = volume.coerceIn(0f, 1f))
    }

    override fun setSfxVolume(volume: Float) {
        _state.value = _state.value.copy(sfxVolume = volume.coerceIn(0f, 1f))
    }

    override fun setMuted(muted: Boolean) {
        _state.value = _state.value.copy(isMuted = muted)
        if (muted && musicLoopActive) {
            stopMusic()
        }
    }

    override fun applySettings(settings: GameSettings) {
        _state.value = _state.value.copy(
            musicVolume = settings.musicVolume.coerceIn(0f, 1f),
            sfxVolume = settings.soundVolume.coerceIn(0f, 1f),
            isMuted = settings.isMuted
        )
        if (settings.isMuted && musicLoopActive) {
            stopMusic()
        }
    }

    override fun playUiClick() {
        val gain = _state.value.effectiveSfxVolume
        if (gain <= 0.001f || released) return
        playToneAsync(frequencyHz = 760.0, durationMs = 45, volume = gain * 0.25f)
    }

    override fun playSuccessChime() {
        val gain = _state.value.effectiveSfxVolume
        if (gain <= 0.001f || released) return
        playChordSequenceAsync(
            notes = listOf(587.33 to 70, 880.0 to 120),
            volume = gain * 0.30f
        )
    }

    override fun playErrorTone() {
        val gain = _state.value.effectiveSfxVolume
        if (gain <= 0.001f || released) return
        playChordSequenceAsync(
            notes = listOf(240.0 to 90, 185.0 to 130),
            volume = gain * 0.32f
        )
    }

    override fun toggleMusicPreview() {
        if (musicLoopActive) {
            stopMusic()
            return
        }
        val gain = _state.value.effectiveMusicVolume
        if (gain <= 0.001f || released) return

        musicLoopActive = true
        _state.value = _state.value.copy(isMusicPlaying = true)
        try {
            executor.execute {
                try {
                    val sampleRate = 22050
                    val chordNotes = listOf(261.63, 329.63, 392.00, 329.63) // Soft C major arpeggio
                    val samplesPerNote = (sampleRate * 0.45).toInt()
                    val totalSamples = samplesPerNote * chordNotes.size
                    val buffer = ShortArray(totalSamples)

                    chordNotes.forEachIndexed { idx, freq ->
                        val offset = idx * samplesPerNote
                        for (i in 0 until samplesPerNote) {
                            val t = i.toDouble() / sampleRate
                            val env = sin(PI * i / samplesPerNote) * 0.85
                            val wave = sin(2.0 * PI * freq * t) * 0.7 +
                                sin(2.0 * PI * (freq * 0.5) * t) * 0.3
                            val vol = _state.value.effectiveMusicVolume
                            val sample = (wave * env * vol * 0.22 * Short.MAX_VALUE).toInt()
                                .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
                            buffer[offset + i] = sample.toShort()
                        }
                    }

                    val minBuf = AudioTrack.getMinBufferSize(
                        sampleRate,
                        AudioFormat.CHANNEL_OUT_MONO,
                        AudioFormat.ENCODING_PCM_16BIT
                    ).coerceAtLeast(totalSamples * 2)

                    val track = AudioTrack.Builder()
                        .setAudioAttributes(
                            AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_GAME)
                                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                                .build()
                        )
                        .setAudioFormat(
                            AudioFormat.Builder()
                                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                                .setSampleRate(sampleRate)
                                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                                .build()
                        )
                        .setBufferSizeInBytes(minBuf)
                        .setTransferMode(AudioTrack.MODE_STREAM)
                        .build()

                    activeMusicTrack = track
                    track.play()
                    while (musicLoopActive && !released && _state.value.effectiveMusicVolume > 0.001f) {
                        track.write(buffer, 0, buffer.size)
                    }
                    track.stop()
                    track.release()
                } catch (_: Throwable) {
                    // Safe fallback on environments without audio hardware (e.g., Robolectric JVM)
                } finally {
                    activeMusicTrack = null
                    musicLoopActive = false
                    _state.value = _state.value.copy(isMusicPlaying = false)
                }
            }
        } catch (_: Throwable) {
            musicLoopActive = false
            _state.value = _state.value.copy(isMusicPlaying = false)
        }
    }

    override fun stopMusic() {
        musicLoopActive = false
        _state.value = _state.value.copy(isMusicPlaying = false)
        try {
            activeMusicTrack?.pause()
            activeMusicTrack?.flush()
        } catch (_: Throwable) {
            // Ignore cleanup errors
        }
    }

    override fun release() {
        released = true
        stopMusic()
        executor.shutdownNow()
    }

    private fun playToneAsync(frequencyHz: Double, durationMs: Int, volume: Float) {
        playChordSequenceAsync(listOf(frequencyHz to durationMs), volume)
    }

    private fun playChordSequenceAsync(notes: List<Pair<Double, Int>>, volume: Float) {
        try {
            executor.execute {
                try {
                    val sampleRate = 22050
                    val totalSamples = notes.sumOf { (sampleRate * it.second) / 1000 }
                    if (totalSamples <= 0) return@execute
                    val buffer = ShortArray(totalSamples)
                    var cursor = 0
                    for ((freq, ms) in notes) {
                        val count = (sampleRate * ms) / 1000
                        for (i in 0 until count) {
                            val t = i.toDouble() / sampleRate
                            val envelope = exp(-4.0 * i / count.coerceAtLeast(1))
                            val sample = (sin(2.0 * PI * freq * t) * envelope * volume * Short.MAX_VALUE)
                                .toInt()
                                .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
                            buffer[cursor++] = sample.toShort()
                        }
                    }

                    val minBuf = AudioTrack.getMinBufferSize(
                        sampleRate,
                        AudioFormat.CHANNEL_OUT_MONO,
                        AudioFormat.ENCODING_PCM_16BIT
                    ).coerceAtLeast(buffer.size * 2)

                    val track = AudioTrack.Builder()
                        .setAudioAttributes(
                            AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_GAME)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                .build()
                        )
                        .setAudioFormat(
                            AudioFormat.Builder()
                                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                                .setSampleRate(sampleRate)
                                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                                .build()
                        )
                        .setBufferSizeInBytes(minBuf)
                        .setTransferMode(AudioTrack.MODE_STATIC)
                        .build()

                    track.write(buffer, 0, buffer.size)
                    track.play()
                    Thread.sleep(notes.sumOf { it.second }.toLong() + 30L)
                    track.stop()
                    track.release()
                } catch (_: Throwable) {
                    // Safe fallback when AudioTrack is unavailable
                }
            }
        } catch (_: Throwable) {
            // Ignore rejected task after shutdown
        }
    }
}

class NoOpAudioManager : AudioController {
    private val _state = MutableStateFlow(AudioState())
    override val state: StateFlow<AudioState> = _state.asStateFlow()

    override fun initialize(settings: GameSettings) = applySettings(settings)
    override fun setMasterVolume(volume: Float) {
        _state.value = _state.value.copy(masterVolume = volume.coerceIn(0f, 1f))
    }
    override fun setMusicVolume(volume: Float) {
        _state.value = _state.value.copy(musicVolume = volume.coerceIn(0f, 1f))
    }
    override fun setSfxVolume(volume: Float) {
        _state.value = _state.value.copy(sfxVolume = volume.coerceIn(0f, 1f))
    }
    override fun setMuted(muted: Boolean) {
        _state.value = _state.value.copy(isMuted = muted)
        if (muted) _state.value = _state.value.copy(isMusicPlaying = false)
    }
    override fun applySettings(settings: GameSettings) {
        _state.value = _state.value.copy(
            musicVolume = settings.musicVolume.coerceIn(0f, 1f),
            sfxVolume = settings.soundVolume.coerceIn(0f, 1f),
            isMuted = settings.isMuted,
            isMusicPlaying = if (settings.isMuted) false else _state.value.isMusicPlaying
        )
    }
    override fun playUiClick() = Unit
    override fun playSuccessChime() = Unit
    override fun playErrorTone() = Unit
    override fun toggleMusicPreview() {
        val next = !_state.value.isMusicPlaying && !_state.value.isMuted
        _state.value = _state.value.copy(isMusicPlaying = next)
    }
    override fun stopMusic() {
        _state.value = _state.value.copy(isMusicPlaying = false)
    }
    override fun release() = Unit
}
