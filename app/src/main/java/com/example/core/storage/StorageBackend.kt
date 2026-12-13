package com.example.core.storage

import android.content.Context

interface StorageBackend {
    fun read(key: String): String?
    fun write(key: String, value: String): Boolean
    fun remove(key: String): Boolean
}

class SharedPreferencesStorage(
    context: Context,
    prefsName: String = DEFAULT_PREFS_NAME
) : StorageBackend {

    private val prefs = context.applicationContext.getSharedPreferences(prefsName, Context.MODE_PRIVATE)

    override fun read(key: String): String? = prefs.getString(key, null)

    override fun write(key: String, value: String): Boolean =
        prefs.edit().putString(key, value).commit()

    override fun remove(key: String): Boolean =
        prefs.edit().remove(key).commit()

    companion object {
        const val DEFAULT_PREFS_NAME = "bd_bus_sim_core_storage"
    }
}

class InMemoryStorage : StorageBackend {
    private val store = mutableMapOf<String, String>()

    override fun read(key: String): String? = store[key]

    override fun write(key: String, value: String): Boolean {
        store[key] = value
        return true
    }

    override fun remove(key: String): Boolean {
        store.remove(key)
        return true
    }
}
