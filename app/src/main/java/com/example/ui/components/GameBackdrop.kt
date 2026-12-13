package com.example.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import com.example.R
import com.example.ui.theme.DeepNavy
import com.example.ui.theme.MidnightBlue

@Composable
fun GameBackdrop(
    modifier: Modifier = Modifier,
    dimAlpha: Float = 0.72f,
    content: @Composable BoxScope.() -> Unit
) {
    Box(modifier = modifier.fillMaxSize().background(DeepNavy)) {
        Image(
            painter = painterResource(id = R.drawable.bg_sunset_highway),
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize(),
            alpha = 1f - dimAlpha * 0.45f
        )
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.horizontalGradient(
                        colors = listOf(
                            DeepNavy.copy(alpha = 0.92f),
                            MidnightBlue.copy(alpha = dimAlpha),
                            DeepNavy.copy(alpha = 0.88f)
                        )
                    )
                )
        )
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            DeepNavy.copy(alpha = 0.65f),
                            Color.Transparent,
                            DeepNavy.copy(alpha = 0.85f)
                        )
                    )
                )
        )
        content()
    }
}
