from pathlib import Path
from decouple import config
from datetime import timedelta

BASE_DIR = Path(__file__).resolve().parent.parent.parent

SECRET_KEY = config('SECRET_KEY', default='django-insecure-fee-service-change-in-production')
DEBUG = config('DEBUG', default=True, cast=bool)
ALLOWED_HOSTS = config('ALLOWED_HOSTS', default='localhost,127.0.0.1').split(',')

DJANGO_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
]

THIRD_PARTY_APPS = [
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'django_filters',
    'drf_yasg',
]

LOCAL_APPS = [
    'apps.accounts',
    'apps.schools',
    'apps.rbac',
    'apps.rbac_tenant',
    'apps.fees',
    'apps.transport',
    'apps.students',
    'apps.frontdesk',
    'apps.masters',
    'apps.inventory',
    'apps.copilot',
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

# Which RBAC panel this service serves. Login/menu resolution only ever looks at
# this panel's roles/menus.
RBAC_PANEL = 'fees'

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'utils.tenant.TenantMiddleware',
    'utils.session.ActiveSessionMiddleware',
]

ROOT_URLCONF = 'core.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'core.wsgi.application'

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': config('DB_NAME', default='school_erp_central'),
        'USER': config('DB_USER', default='postgres'),
        'PASSWORD': config('DB_PASSWORD', default='postgres'),
        'HOST': config('DB_HOST', default='localhost'),
        'PORT': config('DB_PORT', default='5432'),
    },
    # Same central DB admin-backend uses, for accounts/schools/auth/sessions/
    # admin/token_blacklist (see CENTRAL_APPS in utils/db_router.py) — logins
    # and school records are shared across both services, not duplicated.
    'central': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': config('DB_CENTRAL_NAME', default='school_erp_central'),
        'USER': config('DB_USER', default='postgres'),
        'PASSWORD': config('DB_PASSWORD', default='postgres'),
        'HOST': config('DB_HOST', default='localhost'),
        'PORT': config('DB_PORT', default='5432'),
    },
}

DATABASE_ROUTERS = ['utils.db_router.TenantDatabaseRouter']

AUTH_USER_MODEL = 'accounts.User'

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'Asia/Kolkata'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        # StudentJWTAuthentication chains -> TeacherJWTAuthentication ->
        # standard central-User JWT auth, checking principal='student', then
        # principal='teacher', then falling through to a normal User lookup.
        # Only ONE of these should ever be listed here — see the module
        # docstring in utils/student_auth.py for why listing both
        # independently would break teacher-token auth.
        'utils.student_auth.StudentJWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=config('JWT_ACCESS_TOKEN_LIFETIME_MINUTES', default=60, cast=int)),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=config('JWT_REFRESH_TOKEN_LIFETIME_DAYS', default=7, cast=int)),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'AUTH_TOKEN_CLASSES': ('rest_framework_simplejwt.tokens.AccessToken',),
}

CORS_ALLOWED_ORIGINS = config(
    'CORS_ALLOWED_ORIGINS',
    default='http://localhost:3000,http://localhost:3001,http://localhost:3002,http://localhost:3003'
).split(',')
CORS_ALLOW_CREDENTIALS = True

# Email Configuration
EMAIL_BACKEND = config('EMAIL_BACKEND', default='django.core.mail.backends.console.EmailBackend')
EMAIL_HOST = config('EMAIL_HOST', default='smtp.gmail.com')
EMAIL_PORT = config('EMAIL_PORT', default=587, cast=int)
EMAIL_USE_TLS = config('EMAIL_USE_TLS', default=True, cast=bool)
EMAIL_HOST_USER = config('EMAIL_HOST_USER', default='')
EMAIL_HOST_PASSWORD = config('EMAIL_HOST_PASSWORD', default='')
DEFAULT_FROM_EMAIL = config('DEFAULT_FROM_EMAIL', default='School ERP <noreply@schoolerp.com>')

# AI Copilot (copilot-core). Gemini is primary; Groq (if configured) is the
# fallback used automatically when Gemini errors — e.g. its free tier's
# 20 requests/day cap, easy to hit since one question costs 3 LLM calls.
# Leave GROQ_API_KEY blank to run Gemini-only, exactly as before.
GEMINI_API_KEY = config('GEMINI_API_KEY', default='')
COPILOT_MODEL  = config('COPILOT_MODEL', default='gemini-flash-latest')
GROQ_API_KEY   = config('GROQ_API_KEY', default='')
GROQ_MODEL     = config('GROQ_MODEL', default='llama-3.3-70b-versatile')

# Prints one line per graph node — which tool the LLM picked, its args, and
# the result — to BOTH the runserver console and copilot.log (BASE_DIR), so
# you can watch the decision trail live in the widget without having to find
# whichever terminal window happens to be running the server. Without this,
# copilot_core's logger calls have nowhere to go (no handler is attached to a
# custom logger name by default) and would be silently dropped.
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,  # keep Django's own request/error logging intact
    'formatters': {
        'copilot': {'format': '[COPILOT] %(asctime)s %(message)s', 'datefmt': '%H:%M:%S'},
    },
    'handlers': {
        'copilot_console': {'class': 'logging.StreamHandler', 'formatter': 'copilot'},
        'copilot_file': {
            'class': 'logging.FileHandler',
            'filename': BASE_DIR / 'copilot.log',
            'formatter': 'copilot',
            'encoding': 'utf-8',
        },
    },
    'loggers': {
        'copilot_core': {'handlers': ['copilot_console', 'copilot_file'], 'level': 'INFO', 'propagate': False},
        'apps.copilot':  {'handlers': ['copilot_console', 'copilot_file'], 'level': 'INFO', 'propagate': False},
    },
}

# Razorpay
RAZORPAY_KEY_ID     = config('RAZORPAY_KEY_ID', default='')
RAZORPAY_KEY_SECRET = config('RAZORPAY_KEY_SECRET', default='')
