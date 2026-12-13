package com.example.core.manager

import com.example.core.model.CurrencyType
import com.example.core.model.TransactionResult
import com.example.core.model.WalletBalance
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class WalletManager(
    initialBalance: WalletBalance = WalletBalance(),
    private val onBalanceChanged: (WalletBalance) -> Unit = {}
) {
    private val _balance = MutableStateFlow(initialBalance.sanitized())
    val balance: StateFlow<WalletBalance> = _balance.asStateFlow()

    fun loadBalance(savedBalance: WalletBalance) {
        _balance.value = savedBalance.sanitized()
    }

    fun canAffordCoins(amount: Long): Boolean =
        amount > 0L && _balance.value.coins >= amount

    fun canAffordDiamonds(amount: Long): Boolean =
        amount > 0L && _balance.value.diamonds >= amount

    fun addCoins(amount: Long): TransactionResult {
        if (amount <= 0L) {
            return TransactionResult.InvalidAmount(CurrencyType.COINS, amount)
        }
        val current = _balance.value
        val nextCoins = if (Long.MAX_VALUE - current.coins < amount) {
            Long.MAX_VALUE
        } else {
            current.coins + amount
        }
        val updated = current.copy(coins = nextCoins)
        _balance.value = updated
        onBalanceChanged(updated)
        return TransactionResult.Success(updated, CurrencyType.COINS, amount, isCredit = true)
    }

    fun spendCoins(amount: Long): TransactionResult {
        if (amount <= 0L) {
            return TransactionResult.InvalidAmount(CurrencyType.COINS, amount)
        }
        val current = _balance.value
        if (current.coins < amount) {
            return TransactionResult.InsufficientFunds(
                currency = CurrencyType.COINS,
                requested = amount,
                available = current.coins
            )
        }
        val updated = current.copy(coins = (current.coins - amount).coerceAtLeast(0L))
        _balance.value = updated
        onBalanceChanged(updated)
        return TransactionResult.Success(updated, CurrencyType.COINS, amount, isCredit = false)
    }

    fun addDiamonds(amount: Long): TransactionResult {
        if (amount <= 0L) {
            return TransactionResult.InvalidAmount(CurrencyType.DIAMONDS, amount)
        }
        val current = _balance.value
        val nextDiamonds = if (Long.MAX_VALUE - current.diamonds < amount) {
            Long.MAX_VALUE
        } else {
            current.diamonds + amount
        }
        val updated = current.copy(diamonds = nextDiamonds)
        _balance.value = updated
        onBalanceChanged(updated)
        return TransactionResult.Success(updated, CurrencyType.DIAMONDS, amount, isCredit = true)
    }

    fun spendDiamonds(amount: Long): TransactionResult {
        if (amount <= 0L) {
            return TransactionResult.InvalidAmount(CurrencyType.DIAMONDS, amount)
        }
        val current = _balance.value
        if (current.diamonds < amount) {
            return TransactionResult.InsufficientFunds(
                currency = CurrencyType.DIAMONDS,
                requested = amount,
                available = current.diamonds
            )
        }
        val updated = current.copy(diamonds = (current.diamonds - amount).coerceAtLeast(0L))
        _balance.value = updated
        onBalanceChanged(updated)
        return TransactionResult.Success(updated, CurrencyType.DIAMONDS, amount, isCredit = false)
    }
}
