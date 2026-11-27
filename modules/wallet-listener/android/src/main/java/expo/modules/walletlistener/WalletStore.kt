package expo.modules.walletlistener

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

data class CaptureResult(
  val captureId: String,
  val amountCents: Long?,
  val merchant: String?,
  val status: String,
  val transactionId: String?,
  val categoryName: String?,
)

/**
 * Acceso directo a la base de la app (files/SQLite/gastos.db, la misma que abre expo-sqlite).
 * La base está en modo WAL, así que el servicio puede escribir aunque la app la tenga abierta.
 */
class WalletStore private constructor(private val db: SQLiteDatabase) : AutoCloseable {
  companion object {
    const val DB_NAME = "gastos.db"

    fun open(context: Context): WalletStore? {
      val file = File(File(context.filesDir, "SQLite"), DB_NAME)
      if (!file.exists()) return null
      // Sin ENABLE_WRITE_AHEAD_LOGGING, Android puede cambiar el modo de diario de la base que usa la app.
      val db = SQLiteDatabase.openDatabase(file.path, null, SQLiteDatabase.OPEN_READWRITE or SQLiteDatabase.ENABLE_WRITE_AHEAD_LOGGING)
      db.rawQuery("PRAGMA busy_timeout = 3000", null).use { it.moveToFirst() }
      return WalletStore(db)
    }

    fun localIso(millis: Long): String = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).format(Date(millis))
  }

  override fun close() = db.close()

  fun setting(key: String, default: String): String =
    db.rawQuery("SELECT value FROM settings WHERE key = ?", arrayOf(key)).use { c -> if (c.moveToFirst()) c.getString(0) else default }

  /** Mismo importe, comercio y minuto: es el mismo pago. */
  fun isDuplicate(amountCents: Long, merchant: String, capturedAt: String): Boolean =
    db.rawQuery(
      "SELECT 1 FROM captures WHERE amount_cents = ? AND merchant = ? AND substr(captured_at, 1, 16) = ? LIMIT 1",
      arrayOf(amountCents.toString(), merchant, capturedAt.substring(0, 16)),
    ).use { it.moveToFirst() }

  fun insertCapture(
    rawText: String,
    amountCents: Long?,
    merchant: String?,
    capturedAt: String,
    source: String = WalletNotificationService.SOURCE_WALLET,
  ): String {
    val id = UUID.randomUUID().toString()
    db.insertOrThrow(
      "captures",
      null,
      ContentValues().apply {
        put("id", id)
        put("source", source)
        put("raw_text", rawText)
        if (amountCents != null) put("amount_cents", amountCents) else putNull("amount_cents")
        if (merchant != null) put("merchant", merchant) else putNull("merchant")
        put("captured_at", capturedAt)
        put("status", "pending")
        putNull("transaction_id")
      },
    )
    return id
  }

  /** Regla segura del comercio: categoría de gasto activa con auto_save. Devuelve (id, nombre). */
  fun autoSaveCategory(merchant: String): Pair<String, String>? =
    db.rawQuery(
      """
      SELECT c.id, c.name FROM merchant_rules r JOIN categories c ON c.id = r.category_id
      WHERE r.pattern = ? AND r.auto_save = 1 AND c.archived = 0 AND c.kind = 'expense' LIMIT 1
      """.trimIndent(),
      arrayOf(WalletParser.merchantKey(merchant)),
    ).use { c -> if (c.moveToFirst()) c.getString(0) to c.getString(1) else null }

  /** Crea el gasto y enlaza la captura, en una transacción. */
  fun saveExpense(captureId: String, amountCents: Long, merchant: String, categoryId: String, occurredAt: String): String? {
    val accountId = db.rawQuery("SELECT id FROM accounts WHERE archived = 0 ORDER BY created_at LIMIT 1", null)
      .use { c -> if (c.moveToFirst()) c.getString(0) else null } ?: return null
    val txId = UUID.randomUUID().toString()
    val now = localIso(System.currentTimeMillis())
    db.beginTransaction()
    try {
      db.insertOrThrow(
        "transactions",
        null,
        ContentValues().apply {
          put("id", txId)
          put("account_id", accountId)
          put("category_id", categoryId)
          put("kind", "expense")
          put("amount_cents", amountCents)
          put("occurred_at", occurredAt)
          put("concept", merchant)
          putNull("note")
          put("source", "wallet")
          putNull("recurrence_id")
          put("created_at", now)
          put("updated_at", now)
          putNull("deleted_at")
        },
      )
      db.update("captures", ContentValues().apply { put("status", "saved"); put("transaction_id", txId) }, "id = ?", arrayOf(captureId))
      db.setTransactionSuccessful()
    } finally {
      db.endTransaction()
    }
    return txId
  }

  /** «Deshacer» del aviso: borra el gasto (borrado suave) y descarta la captura. */
  fun undo(captureId: String, transactionId: String) {
    val now = localIso(System.currentTimeMillis())
    db.beginTransaction()
    try {
      db.update("transactions", ContentValues().apply { put("deleted_at", now) }, "id = ?", arrayOf(transactionId))
      db.update("captures", ContentValues().apply { put("status", "dismissed") }, "id = ?", arrayOf(captureId))
      db.setTransactionSuccessful()
    } finally {
      db.endTransaction()
    }
  }
}
