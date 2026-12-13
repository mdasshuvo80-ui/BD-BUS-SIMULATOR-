package com.example.core.model

enum class CurrencyType {
    COINS,
    DIAMONDS
}

data class WalletBalance(
    val coins: Long = INITIAL_COINS,
    val diamonds: Long = INITIAL_DIAMONDS
) {
    fun sanitized(): WalletBalance = copy(
        coins = coins.coerceAtLeast(0L),
        diamonds = diamonds.coerceAtLeast(0L)
    )

    companion object {
        const val INITIAL_COINS = 12_500L
        const val INITIAL_DIAMONDS = 50L
    }
}

sealed interface TransactionResult {
    data class Success(
        val updatedBalance: WalletBalance,
        val currency: CurrencyType,
        val amount: Long,
        val isCredit: Boolean
    ) : TransactionResult

    data class InvalidAmount(
        val currency: CurrencyType,
        val amount: Long
    ) : TransactionResult

    data class InsufficientFunds(
        val currency: CurrencyType,
        val requested: Long,
        val available: Long
    ) : TransactionResult
}
