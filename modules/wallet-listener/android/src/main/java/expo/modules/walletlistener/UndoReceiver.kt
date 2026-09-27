package expo.modules.walletlistener

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Botón «Deshacer» del aviso de un gasto guardado automáticamente. */
class UndoReceiver : BroadcastReceiver() {
  companion object {
    const val EXTRA_CAPTURE_ID = "captureId"
    const val EXTRA_TRANSACTION_ID = "transactionId"
    const val EXTRA_NOTIFICATION_ID = "notificationId"
  }

  override fun onReceive(context: Context, intent: Intent) {
    val captureId = intent.getStringExtra(EXTRA_CAPTURE_ID) ?: return
    val txId = intent.getStringExtra(EXTRA_TRANSACTION_ID) ?: return
    WalletStore.open(context)?.use { it.undo(captureId, txId) }
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    nm.cancel(intent.getIntExtra(EXTRA_NOTIFICATION_ID, 0))
  }
}
