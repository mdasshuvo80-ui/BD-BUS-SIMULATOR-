package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import com.example.core.model.AppLanguage

private val BDBusDarkColorScheme = darkColorScheme(
    primary = AzurePrimary,
    onPrimary = TextPrimary,
    primaryContainer = ElevatedSteel,
    onPrimaryContainer = SkyGlow,
    secondary = BangladeshEmerald,
    onSecondary = TextPrimary,
    tertiary = GoldCoin,
    onTertiary = DeepNavy,
    background = DeepNavy,
    onBackground = TextPrimary,
    surface = MidnightBlue,
    onSurface = TextPrimary,
    surfaceVariant = PanelNavy,
    onSurfaceVariant = TextSecondary,
    outline = BorderBlue,
    error = ErrorCoral,
    onError = DeepNavy
)

private val BDBusShapes = Shapes(
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(20.dp)
)

@Composable
fun BDBusSimulatorTheme(
    language: AppLanguage = AppLanguage.ENGLISH,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = BDBusDarkColorScheme,
        typography = typographyForLanguage(language),
        shapes = BDBusShapes,
        content = content
    )
}
