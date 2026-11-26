function toWesternDigits(input: string) {
  return input.replace(/[٠-٩۰-۹]/g, (digit) =>
    String.fromCharCode(digit.charCodeAt(0) >= 0x6f0 ? digit.charCodeAt(0) - 0x6f0 + 48 : digit.charCodeAt(0) - 0x660 + 48),
  );
}

export function normalizePhone(input: string) {
  const digits = toWesternDigits(input).replace(/\D/g, "");
  const international = digits.startsWith("00") ? digits.slice(2) : digits;

  if (/^01[0125]\d{8}$/.test(international)) {
    return `+20${international.slice(1)}`;
  }
  if (/^201[0125]\d{8}$/.test(international)) {
    return `+${international}`;
  }
  if (/^1[0125]\d{8}$/.test(international)) {
    return `+20${international}`;
  }

  if (/^05[024568]\d{7}$/.test(international)) {
    return `+971${international.slice(1)}`;
  }
  if (/^9715[024568]\d{7}$/.test(international)) {
    return `+${international}`;
  }
  if (/^5[024568]\d{7}$/.test(international)) {
    return `+971${international}`;
  }

  return null;
}

export function getStudentLoginEmail(phone: string) {
  return `student-${phone.replace(/\D/g, "")}@students.mega-tech.invalid`;
}
