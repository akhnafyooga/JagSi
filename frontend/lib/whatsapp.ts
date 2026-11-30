/**
 * Builds a wa.me link for a saved phone number.
 *
 * wa.me wants the full international number as digits only, so Indonesian
 * local numbers are rewritten: "0812-3456-7890" and "812..." become
 * "62812...". Returns null when the number is too short to be real.
 */
export function whatsappLink(phone: string | null | undefined, message?: string): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  else if (digits.startsWith('8')) digits = '62' + digits;
  if (digits.length < 9 || digits.length > 15) return null;
  return 'https://wa.me/' + digits + (message ? '?text=' + encodeURIComponent(message) : '');
}
