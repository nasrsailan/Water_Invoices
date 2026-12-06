"""
PaymentService - خدمة المدفوعات والتسويات المالية
فصل منطق الأعمال والعمليات المالية عن نماذج البيانات (Models) والواجهات (Views):
- تسجيل المدفوعات وتوزيعها آلياً
- تسوية الفواتير حسب الأقدمية (FIFO)
- إدارة الرصيد الفائض واسترداد العجز (LIFO)
- إعادة حساب وتحديث حالات الفواتير
"""
from decimal import Decimal
from django.db import models, transaction
from django.core.exceptions import ValidationError
from billing.models import Invoice
from customers.models import Customer, CustomerAccount


class PaymentService:

    @staticmethod
    def get_or_create_locked_account(customer):
        """جلب أو إنشاء حساب العميل مع القفل للذرية المالية لمنع سباق التزامن"""
        account, _ = CustomerAccount.objects.select_for_update().get_or_create(customer=customer)
        return account

    @staticmethod
    def recalculate_invoice_status(invoice_or_id):
        """
        إعادة حساب وتحديث حالة الفاتورة بناءً على مجموع المدفوعات المسجلة لها
        Unpaid -> إذا لم يُسدد شيء
        Partial -> إذا سُدد جزء من المبلغ
        Paid -> إذا سُدد كامل المبلغ أو زاد عنه
        """
        if not invoice_or_id:
            return None

        invoice_id = invoice_or_id.pk if hasattr(invoice_or_id, 'pk') else invoice_or_id
        inv = Invoice.objects.filter(pk=invoice_id).first()
        if not inv:
            return None

        total_paid = inv.payments.aggregate(total=models.Sum('amount'))['total'] or Decimal('0')
        total_paid_dec = Decimal(str(total_paid))

        if total_paid_dec >= inv.total_amount:
            new_status = 'Paid'
        elif total_paid_dec > 0:
            new_status = 'Partial'
        else:
            new_status = 'Unpaid'

        if inv.status != new_status:
            inv.status = new_status
            inv.save(update_fields=['status'])

        if hasattr(invoice_or_id, 'status'):
            invoice_or_id.status = new_status

        return new_status

    @classmethod
    def apply_balance_to_invoices(cls, customer, account=None, source_payment=None):
        """
        توزيع الرصيد الفائض للمشترك لسداد الفواتير غير المسددة حسب الأقدمية (FIFO).
        تتم المعاملة بالكامل داخل transaction.atomic مع قفل السجلات لمنع تضارب التزامن.
        """
        if not customer:
            return 0

        from .models import Payment

        with transaction.atomic():
            if account is None:
                account, _ = CustomerAccount.objects.select_for_update().get_or_create(customer=customer)
            else:
                account = CustomerAccount.objects.select_for_update().get(pk=account.pk)

            if account.balance <= 0:
                return 0

            # جلب الفواتير غير المسددة أو المسددة جزئياً مرتبة حسب الأقدمية
            unpaid_invoices = Invoice.objects.select_for_update().filter(
                customer=customer,
                status__in=['Unpaid', 'Partial']
            ).order_by('issue_date', 'id')

            applied_count = 0
            for inv in unpaid_invoices:
                if account.balance <= 0:
                    break

                paid_so_far = inv.payments.aggregate(total=models.Sum('amount'))['total'] or Decimal('0')
                paid_so_far_dec = Decimal(str(paid_so_far))
                remaining = inv.total_amount - paid_so_far_dec
                if remaining <= 0:
                    if inv.status != 'Paid':
                        inv.status = 'Paid'
                        inv.save(update_fields=['status'])
                    continue

                pay_amount = min(account.balance, remaining)

                # إنشاء سند سداد من الرصيد مرتبط بالفاتورة وبالسند الأصلي
                Payment.objects.create(
                    customer=customer,
                    invoice=inv,
                    amount=pay_amount,
                    payment_method='Balance',
                    source_payment=source_payment,
                    note=f'سداد آلي من رصيد الحساب للفاتورة #{inv.invoice_number}'
                )

                account.balance -= pay_amount
                account.save(update_fields=['balance'])

                # تحديث حالة الفاتورة
                new_paid = paid_so_far_dec + pay_amount
                if new_paid >= inv.total_amount:
                    inv.status = 'Paid'
                else:
                    inv.status = 'Partial'
                inv.save(update_fields=['status'])
                applied_count += 1

            return applied_count

    @classmethod
    def reclaim_deficit_from_balance_payments(cls, customer, deficit):
        """
        استرداد العجز المالي بالتعاقب العكسي (LIFO) من أحدث سندات السداد من الرصيد (Balance)
        لإلغاء التسويات غير المغطاة نقدياً وإعادة فتح الفواتير المرتبطة بها.
        """
        if not customer or deficit <= 0:
            return Decimal('0')

        from .models import Payment

        with transaction.atomic():
            balance_payments = Payment.objects.select_for_update().filter(
                customer=customer,
                payment_method='Balance'
            ).exclude(invoice__isnull=True).order_by('-payment_date', '-id')

            reclaimed_total = Decimal('0')
            deficit_dec = Decimal(str(deficit))

            for bp in list(balance_payments):
                if deficit_dec <= 0:
                    break

                inv = bp.invoice
                if bp.amount <= deficit_dec:
                    reclaim_amt = bp.amount
                    deficit_dec -= reclaim_amt
                    reclaimed_total += reclaim_amt
                    bp.delete(refund_to_balance=False)
                else:
                    reclaim_amt = deficit_dec
                    bp.amount -= reclaim_amt
                    bp.save(update_fields=['amount'])
                    reclaimed_total += reclaim_amt
                    deficit_dec = Decimal('0')
                    if inv:
                        cls.recalculate_invoice_status(inv)

            return reclaimed_total

    @classmethod
    def process_payment_save(cls, payment, is_new=True):
        """
        معالجة الآثار المالية المترتبة على حفظ السند (تسوية الفواتير أو ترحيل الفائض للرصيد).
        """
        if not is_new or not payment.customer:
            return

        with transaction.atomic():
            account = cls.get_or_create_locked_account(payment.customer)

            # 1. إذا تم تحديد فاتورة معينة
            if payment.invoice:
                inv = Invoice.objects.select_for_update().get(pk=payment.invoice.pk)
                total_paid = inv.payments.aggregate(total=models.Sum('amount'))['total'] or Decimal('0')
                total_paid_dec = Decimal(str(total_paid))

                # إذا تجاوز المدفوع قيمة الفاتورة، ترحيل الفائض للرصيد
                if total_paid_dec > inv.total_amount:
                    inv.status = 'Paid'
                    paid_before_this = total_paid_dec - payment.amount
                    remaining_before = max(inv.total_amount - paid_before_this, Decimal('0'))
                    surplus = payment.amount - remaining_before
                    if surplus > 0 and payment.payment_method != 'Balance':
                        account.balance += surplus
                        account.save(update_fields=['balance'])
                        # فحص ما إذا كان هناك فواتير أخرى غير مسددة لسدادها من هذا الفائض
                        cls.apply_balance_to_invoices(payment.customer, account, source_payment=payment)
                elif total_paid_dec == inv.total_amount:
                    inv.status = 'Paid'
                elif total_paid_dec > 0:
                    inv.status = 'Partial'
                else:
                    inv.status = 'Unpaid'

                inv.save(update_fields=['status'])

            # 2. في حال لم يتم تحديد فاتورة (إيداع حر على الحساب)
            else:
                if payment.payment_method != 'Balance':
                    account.balance += payment.amount
                    account.save(update_fields=['balance'])
                    # توزيع المبلغ تلقائياً على الفواتير حسب الأقدمية
                    cls.apply_balance_to_invoices(payment.customer, account, source_payment=payment)

    @classmethod
    def process_payment_delete(cls, payment, refund_to_balance=True, *args, **kwargs):
        """
        معالجة إلغاء السند بذرية تامة:
        - حذف السندات المشتقة الناتجة عنه إن وجدت
        - حساب الفائض الذي أضيف إلى الرصيد
        - حذف السند من قاعدة البيانات
        - إعادة حساب حالة الفاتورة
        - تعديل رصيد العميل واسترداد أي عجز بالتعاقب العكسي (LIFO)
        """
        from .models import Payment

        with transaction.atomic():
            inv = payment.invoice
            cust = payment.customer
            amt = payment.amount
            method = payment.payment_method

            # قفل حساب المشترك إن وجد
            acc = None
            if cust:
                acc = CustomerAccount.objects.select_for_update().filter(customer=cust).first()

            # 1. إذا كان هذا السند أصلياً وله سندات فرعية ناتجة عنه (سندات Balance):
            if hasattr(payment, 'derived_payments') and payment.derived_payments.exists():
                for child in list(payment.derived_payments.select_for_update()):
                    child.delete(refund_to_balance=True)
                if acc:
                    acc.refresh_from_db()

            # حساب الفائض بدقة قبل حذف السند من قاعدة البيانات
            surplus = Decimal('0')
            if inv and method != 'Balance':
                inv_locked = Invoice.objects.select_for_update().get(pk=inv.pk)
                total_paid_with_self = inv_locked.payments.aggregate(total=models.Sum('amount'))['total'] or Decimal('0')
                total_paid_dec = Decimal(str(total_paid_with_self))
                paid_without_self = max(Decimal('0'), total_paid_dec - amt)
                unpaid_before_self = max(Decimal('0'), inv_locked.total_amount - paid_without_self)
                surplus = max(Decimal('0'), amt - unpaid_before_self)

            # حذف السند فعلياً من قاعدة البيانات
            super(Payment, payment).delete(*args, **kwargs)

            # 2. تحديث حالة الفاتورة إذا كان السند مرتبطاً بفاتورة
            if inv:
                cls.recalculate_invoice_status(inv)

            # 3. معالجة رصيد العميل واسترداد أي عجز بالتعاقب العكسي (LIFO)
            if cust and acc:
                if method == 'Balance':
                    if refund_to_balance:
                        acc.balance += amt
                        acc.save(update_fields=['balance'])
                elif inv:
                    if surplus > 0:
                        if acc.balance >= surplus:
                            acc.balance -= surplus
                            acc.save(update_fields=['balance'])
                        else:
                            deficit = surplus - acc.balance
                            acc.balance = Decimal('0')
                            acc.save(update_fields=['balance'])
                            cls.reclaim_deficit_from_balance_payments(cust, deficit)
                else:
                    # إيداع عام حر
                    if acc.balance >= amt:
                        acc.balance -= amt
                        acc.save(update_fields=['balance'])
                    else:
                        deficit = amt - acc.balance
                        acc.balance = Decimal('0')
                        acc.save(update_fields=['balance'])
                        cls.reclaim_deficit_from_balance_payments(cust, deficit)
