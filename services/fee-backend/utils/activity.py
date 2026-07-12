"""
Lightweight activity logging helper.
Call log_activity() from any view after a significant operation.
Failures are silently swallowed so logging never breaks real requests.
"""


def log_activity(
    request,
    action,
    module,
    description,
    sub_module='',
    record_id=None,
    record_name='',
):
    try:
        from apps.fees.models import ActivityLog
        user = request.user
        ActivityLog.objects.create(
            user_id=user.id if user and user.is_authenticated else 0,
            user_name=getattr(user, 'full_name', '') or getattr(user, 'username', ''),
            user_role=getattr(user, 'role', ''),
            action=action,
            module=module,
            sub_module=sub_module,
            description=description,
            record_id=record_id,
            record_name=str(record_name)[:300],
            ip_address=_get_ip(request),
        )
    except Exception:
        pass  # logging must never break the real operation


def _get_ip(request):
    x_forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded:
        return x_forwarded.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '')
