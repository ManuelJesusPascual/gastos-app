package expo.modules.walletlistener

import java.text.Normalizer

// Misma lógica que src/domain/walletParser.ts (probada con Jest). Si cambias una, cambia la otra.

data class ParsedPayment(val amountCents: Long, val merchant: String)

object WalletParser {
  private const val NUM = """(?<!\d)(\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?!\d)"""
  private const val BARE = """(?<!\d)(\d{1,3}(?:[.,\s]\d{3})*[.,]\d{2})(?=\s+(?:con|with)\s)"""
  private val AMOUNT_RE = Regex("""€\s?$NUM|$NUM\s?(?:€|EUR)|$BARE""", RegexOption.IGNORE_CASE)
  private val GENERIC_TITLES = Regex("^(google wallet|google pay|wallet|pago|pago realizado|payment|compra)$", RegexOption.IGNORE_CASE)
  private val AT_RE = Regex("(?:en|at)\\s+(.+?)(?:\\s+(?:con|with)\\s|[.\\n]|$)", RegexOption.IGNORE_CASE)

  // En Java `\s` no incluye los espacios duros que Android pone entre el importe y «€» (en JS sí).
  private fun plainSpaces(s: String) = s.replace('\u00A0', ' ').replace('\u202F', ' ')

  fun parse(rawTitle: String, rawText: String): ParsedPayment? {
    val title = plainSpaces(rawTitle)
    val text = plainSpaces(rawText)
    val m = AMOUNT_RE.find("$title\n$text") ?: return null
    val raw = (m.groups[1]?.value ?: m.groups[2]?.value ?: m.groups[3]?.value ?: return null).replace(Regex("\\s"), ".")
    val cents = parseAmount(raw) ?: return null
    if (cents <= 0) return null

    var merchant = title.trim()
    if (merchant.isEmpty() || GENERIC_TITLES.matches(merchant) || AMOUNT_RE.containsMatchIn(merchant)) {
      merchant = AT_RE.find(text)?.groups?.get(1)?.value?.trim() ?: ""
    }
    if (merchant.isEmpty()) return null
    return ParsedPayment(cents, merchant)
  }

  /** Si el texto contiene un importe con «€» o «EUR». */
  fun hasEuroAmount(text: String): Boolean {
    val s = plainSpaces(text)
    return AMOUNT_RE.findAll(s).any { it.groups[1] != null || it.groups[2] != null }
  }

  fun parseAmount(input: String): Long? {
    var s = input.trim().replace(Regex("\\s|€"), "")
    if (s.isEmpty()) return null
    val lastComma = s.lastIndexOf(',')
    val lastDot = s.lastIndexOf('.')
    if (lastComma >= 0 && lastDot >= 0) {
      s = if (lastComma > lastDot) s.replace(".", "").replaceFirst(",", ".") else s.replace(",", "")
    } else if (lastComma >= 0) {
      s = s.replaceFirst(",", ".")
    } else if (lastDot >= 0 && Regex("^\\d{1,3}(\\.\\d{3})+$").matches(s)) {
      s = s.replace(".", "")
    }
    if (!Regex("^\\d+(\\.\\d{0,2})?$").matches(s)) return null
    val parts = s.split(".")
    val dec = ((parts.getOrNull(1) ?: "") + "00").substring(0, 2)
    return parts[0].toLong() * 100 + dec.toLong()
  }

  /** Clave de las reglas de comercios: minúsculas, sin acentos ni números de tienda. */
  fun merchantKey(merchant: String): String {
    return Normalizer.normalize(merchant, Normalizer.Form.NFD)
      .replace(Regex("[\\u0300-\\u036f]"), "")
      .lowercase()
      .replace(Regex("[*#]+.*$"), "")
      .replace(Regex("[^a-z0-9ñ ]+"), " ")
      .replace(Regex("\\b\\d+\\b"), " ")
      .replace(Regex("\\s+"), " ")
      .trim()
  }
}
