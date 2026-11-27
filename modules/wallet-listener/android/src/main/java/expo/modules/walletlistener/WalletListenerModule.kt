package expo.modules.walletlistener

import android.content.Intent
import android.provider.Settings
import androidx.core.os.bundleOf
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

class WalletListenerModule : Module() {
  companion object {
    /** El servicio avisa aquí de cada captura mientras la app está abierta. */
    val captureObservers: MutableSet<(CaptureResult) -> Unit> = mutableSetOf()

    fun notifyCapture(result: CaptureResult) {
      captureObservers.toList().forEach { it(result) }
    }
  }

  private var observer: ((CaptureResult) -> Unit)? = null

  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("WalletListener")

    Events("onCapture")

    Function("isPermissionGranted") {
      val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners") ?: ""
      enabled.split(":").any { it.startsWith(context.packageName + "/") }
    }

    Function("isServiceConnected") { WalletNotificationService.connected }

    Function("requestRebind") { WalletNotificationService.requestRebind(context) }

    Function("openPermissionSettings") {
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    OnStartObserving("onCapture") {
      val weak = WeakReference(this@WalletListenerModule)
      val obs: (CaptureResult) -> Unit = { r ->
        weak.get()?.sendEvent(
          "onCapture",
          bundleOf(
            "captureId" to r.captureId,
            "amountCents" to r.amountCents,
            "merchant" to r.merchant,
            "status" to r.status,
            "transactionId" to r.transactionId,
          ),
        )
      }
      captureObservers.add(obs)
      observer = obs
    }

    OnStopObserving("onCapture") {
      observer?.let { captureObservers.remove(it) }
      observer = null
    }
  }
}
