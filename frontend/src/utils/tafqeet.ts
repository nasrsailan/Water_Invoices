// دالة تحويل الأرقام إلى نصوص عربية (تفقيط)
export function tafqeet(amount: number | string): string {
  const num = Number(amount);
  if (isNaN(num) || num === 0) return 'صفر ريال لا غير';

  const ones = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];
  const tens = ['', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const twenties = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const hundreds = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

  function convertGroup(n: number): string {
    let result = '';
    const h = Math.floor(n / 100);
    const rem = n % 100;
    const t = Math.floor(rem / 10);
    const o = rem % 10;

    if (h > 0) {
      result += hundreds[h];
    }

    if (rem > 0) {
      if (result) result += ' و';
      if (rem <= 10) {
        result += ones[rem];
      } else if (rem >= 11 && rem <= 19) {
        result += tens[rem - 10];
      } else {
        if (o > 0) {
          result += ones[o] + ' و' + twenties[t];
        } else {
          result += twenties[t];
        }
      }
    }
    return result;
  }

  const intPart = Math.floor(Math.abs(num));
  const decPart = Math.round((Math.abs(num) - intPart) * 100);

  let text = '';
  const millions = Math.floor(intPart / 1000000);
  const thousands = Math.floor((intPart % 1000000) / 1000);
  const remainder = intPart % 1000;

  if (millions > 0) {
    if (millions === 1) text += 'مليون';
    else if (millions === 2) text += 'مليونان';
    else if (millions >= 3 && millions <= 10) text += convertGroup(millions) + ' ملايين';
    else text += convertGroup(millions) + ' مليون';
  }

  if (thousands > 0) {
    if (text) text += ' و';
    if (thousands === 1) text += 'ألف';
    else if (thousands === 2) text += 'ألفان';
    else if (thousands >= 3 && thousands <= 10) text += convertGroup(thousands) + ' آلاف';
    else text += convertGroup(thousands) + ' ألف';
  }

  if (remainder > 0) {
    if (text) text += ' و';
    text += convertGroup(remainder);
  }

  if (!text) text = 'صفر';
  text = 'فقط ' + text + ' ريال';

  if (decPart > 0) {
    text += ' و' + convertGroup(decPart) + ' فلس';
  }

  text += ' لا غير';
  return text;
}
