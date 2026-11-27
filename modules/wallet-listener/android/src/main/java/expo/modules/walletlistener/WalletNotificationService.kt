package expo.modules.walletlistener

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import java.text.NumberFormat
import java.util.Locale

/**
 * Recibe los avisos de Google Wallet (e ignora los demás) y los convierte en gastos.
 * Solo crea gastos: los ingresos se anotan siempre a mano.
 */
class WalletNotificationService : NotificationListenerService() {
  companion object {
    private const val TAG = "WalletListener"
    private val WALLET_PACKAGES = setOf("com.google.android.apps.walletnfcrel")
    /** En algunos móviles el aviso de pago lo publica Google Play Services. Solo se registra en modo de prueba. */
    private const val PLAY_SERVICES = "com.google.android.gms"
    const val SOURCE_WALLET = "google_wallet"
    const val SOURCE_PLAY_SERVICES = "play_services"
    const val CHANNEL_ID = "pagos-wallet"
    const val APP_SCHEME = "gastosapp"

    /** Si Android tiene el servicio enlazado ahora mismo. Corre en el mismo proceso que la app. */
    @Volatile
    var connected = false
      private set

    /**
     * Pide a Android que vuelva a enlazar el servicio. Tras instalar una versión nueva encima o si el
     * sistema lo cierra, Android puede dejarlo sin enlazar aunque el permiso siga dado.
     */
    fun requestRebind(context: Context) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        NotificationListenerService.requestRebind(ComponentName(context, WalletNotificationService::class.java))
      }
    }
  }

  override fun onListenerConnected() {
    connected = true
  }

  override fun onListenerDisconnected() {
    connected = false
    requestRebind(applicationContext)
  }

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    val fromWallet = sbn.packageName in WALLET_PACKAGES
    if (!fromWallet && sbn.packageName != PLAY_SERVICES) return
    if (sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
    val extras = sbn.notification.extras
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
    val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString() ?: ""
    try {
      handle(applicationContext, title, text, sbn.postTime, fromWallet)
    } catch (e: Exception) {
      Log.e(TAG, "No se pudo procesar el aviso de ${sbn.packageName}", e)
    }
  }

  private fun handle(context: Context, title: String, text: String, postTime: Long, fromWallet: Boolean) {
    val store = WalletStore.open(context) ?: return
    store.use { s ->
      if (s.setting("wallet_enabled", "0") != "1") return
      val testMode = s.setting("wallet_test_mode", "0") == "1"
      val mode = s.setting("wallet_mode", "auto")
      val capturedAt = WalletStore.localIso(postTime)
      val raw = "$title\n$text"

      // Play Services: solo diagnóstico. Nunca crea gastos, para no duplicar los avisos de Wallet.
      if (!fromWallet) {
        if (testMode && WalletParser.hasEuroAmount(raw)) s.insertCapture(raw, null, null, capturedAt, SOURCE_PLAY_SERVICES)
        return
      }

      val parsed = WalletParser.parse(title, text)
      if (parsed == null) {
        // En modo de prueba se guarda tal cual para ajustar el lector a tu tarjeta.
        if (testMode) s.insertCapture(raw, null, null, capturedAt)
        return
      }
      if (s.isDuplicate(parsed.amountCents, parsed.merchant, capturedAt)) return

      val captureId = s.insertCapture(raw, parsed.amountCents, parsed.merchant, capturedAt)
      val rule = if (mode == "auto") s.autoSaveCategory(parsed.merchant) else null
      val txId = rule?.let { s.saveExpense(captureId, parsed.amountCents, parsed.merchant, it.first, capturedAt) }

      val result = CaptureResult(captureId, parsed.amountCents, parsed.merchant, if (txId != null) "saved" else "pending", txId, rule?.second)
      showNotification(context, result)
      WalletListenerModule.notifyCapture(result)
    }
  }

  private fun formatEuros(cents: Long): String {
    val nf = NumberFormat.getNumberInstance(Locale.forLanguageTag("es-ES")).apply {
      minimumFractionDigits = 2
      maximumFractionDigits = 2
      isGroupingUsed = true
    }
    return nf.format(cents / 100.0) + " €"
  }

  private fun showNotification(context: Context, r: CaptureResult) {
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      nm.createNotificationChannel(NotificationChannel(CHANNEL_ID, "Pagos con Google Wallet", NotificationManager.IMPORTANCE_DEFAULT))
    }
    val amount = formatEuros(r.amountCents ?: 0)
    val notificationId = r.captureId.hashCode()
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

    val openUri = if (r.status == "saved") "$APP_SCHEME://movimiento/${r.transactionId}" else "$APP_SCHEME://nuevo?captureId=${r.captureId}"
    val open = Intent(Intent.ACTION_VIEW, Uri.parse(openUri)).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val openPending = PendingIntent.getActivity(context, notificationId, open, flags)

    @Suppress("DEPRECATION")
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, CHANNEL_ID) else Notification.Builder(context)
    builder
      .setSmallIcon(context.applicationInfo.icon)
      .setContentIntent(openPending)
      .setAutoCancel(true)

    if (r.status == "saved") {
      builder.setContentTitle("$amount en ${r.merchant} · ${r.categoryName}").setContentText("Guardado automáticamente")
      val undo = Intent(context, UndoReceiver::class.java)
        .putExtra(UndoReceiver.EXTRA_CAPTURE_ID, r.captureId)
        .putExtra(UndoReceiver.EXTRA_TRANSACTION_ID, r.transactionId)
        .putExtra(UndoReceiver.EXTRA_NOTIFICATION_ID, notificationId)
      val undoPending = PendingIntent.getBroadcast(context, notificationId, undo, flags)
      @Suppress("DEPRECATION")
      builder.addAction(Notification.Action.Builder(null, "Deshacer", undoPending).build())
    } else {
      builder.setContentTitle("Pago de $amount en ${r.merchant}").setContentText("Toca para elegir la categoría y guardarlo")
    }
    try {
      nm.notify(notificationId, builder.build())
    } catch (e: SecurityException) {
      Log.w(TAG, "Sin permiso para mostrar avisos", e)
    }
  }
}
