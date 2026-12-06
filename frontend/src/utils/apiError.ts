import { AxiosError } from 'axios';

/**
 * استخراج رسالة خطأ واضحة باللغة العربية من استجابة خادم Django REST Framework
 */
export function getApiErrorMessage(error: unknown, fallbackMessage = 'حدث خطأ أثناء معالجة الطلب.'): string {
  if (!error) return fallbackMessage;

  const axiosError = error as AxiosError<{
    detail?: string;
    error?: string;
    message?: string;
    non_field_errors?: string[];
    [key: string]: unknown;
  }>;

  const data = axiosError.response?.data;
  if (!data) {
    if (axiosError.message === 'Network Error') {
      return 'تعذر الاتصال بالخادم. يرجى التحقق من تشغيل الخادم أو اتصال الإنترنت.';
    }
    return axiosError.message || fallbackMessage;
  }

  if (typeof data === 'string') return data;
  if (data.detail) return String(data.detail);
  if (data.error) return String(data.error);
  if (data.message) return String(data.message);
  if (Array.isArray(data.non_field_errors) && data.non_field_errors.length > 0) {
    return String(data.non_field_errors[0]);
  }

  // معالجة أخطاء التحقق من الحقول: e.g. { amount: ['مبلغ السند غير صحيح'] }
  if (typeof data === 'object') {
    const firstKey = Object.keys(data)[0];
    if (firstKey) {
      const val = data[firstKey];
      if (Array.isArray(val) && val.length > 0) {
        return typeof val[0] === 'string' ? val[0] : String(val[0]);
      }
      if (typeof val === 'string') {
        return val;
      }
    }
  }

  return fallbackMessage;
}
