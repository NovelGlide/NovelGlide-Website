const MASK = "***";

export class EmailMasker {
  // The address as the app shows it (String.maskEmailAddress in the Flutter
  // app): the first character of the local part, the mask, its last
  // character, then the whole domain, so the reader can tell which address it
  // is without the page showing it in full. Text with no usable "@" is the mask.
  maskEmail(email: string): string {
    const at = email.lastIndexOf("@");
    if (at <= 0 || at === email.length - 1) {
      return MASK;
    }
    const local = email.slice(0, at);
    const tail = local.length > 1 ? local.slice(-1) : "";
    return `${local[0]}${MASK}${tail}${email.slice(at)}`;
  }
}
