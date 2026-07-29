"""Seed at least 50 rows into every fee-panel module — masters, students,
certificates, fees, frontdesk, inventory, transport — for UI/testing purposes.

Design rules (so this never disturbs real, live behaviour):
  * Idempotent-ish: every section tops up to a TARGET count rather than
    blindly inserting, so re-running doesn't runaway-duplicate.
  * For reference/config masters with a `status`/`is_active` flag (Class,
    Section, House, Blood Group, Vehicle Make, etc.), a realistic "real"
    batch is added as ACTIVE and the rest is padded to 50 as INACTIVE — so
    live dropdowns (which filter out inactive) stay sane while the admin
    list page still shows 50+ rows.
  * Only touches apps owned by fee-backend (masters, fees, frontdesk,
    inventory, transport). Skips accounts/rbac/rbac_tenant/schools (auth,
    tenant & navigation infra shared with admin-backend / real logins) and
    the unmanaged admin-backend staff mirror tables.

Usage:
    python manage.py seed_dummy_data
"""
import random
from datetime import date, time, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.masters.models import (
    ClassMaster, SectionMaster, ClassSectionMaster, Student, SessionMaster,
    HouseMaster, BloodGroupMaster, CategoryMaster, ReligionMaster, CasteMaster,
    AttendanceMaster, CertificateMaster, StudentCertificate, TransferCertificate,
    CharacterCertificate, BonafideCertificate, SiblingGroup, SiblingMember,
)
from apps.fees.models import (
    FeeHead, FeeAmount, FeeStructure, DiscountHead, StudentFeeDiscount,
    StudentFeeHeadMonthDiscount, FeeReceipt, FeeReceiptItem, AdditionalFee,
    DepositFee, BookSet, Book, BookSale, UniformItem, UniformSale,
    UniformSaleItem, AdmissionQuery, FeePaid, FeePaidOnline, StudentFeeDetail,
    DiscountCategory, DiscountApprovalRequest, ActivityLog,
)
from apps.frontdesk.models import (
    Visitor, ShortLeave, HalfDayRecord, Feedback, AuthorisedPerson,
    HRMLetter, HRMCandidate,
)
from apps.inventory.models import (
    BookCategory, BookAuthor, BookPublisher, InventoryBook, StockTransaction,
)
from apps.transport.models import (
    VehicleMake, VehicleModel, Vehicle, Route, Stop, StudentTransport,
    TransportAttendance, VehiclePart,
)

TARGET = 50

MALE_FIRST = [
    'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Krishna',
    'Ishaan', 'Rohan', 'Kabir', 'Aryan', 'Dhruv', 'Karthik', 'Yash', 'Devendra',
    'Rahul', 'Amit', 'Rajesh', 'Suresh', 'Manoj', 'Vikram', 'Ankit', 'Deepak',
    'Naveen', 'Pankaj', 'Sandeep', 'Vishal', 'Gaurav', 'Nitin', 'Saurabh',
    'Abhishek', 'Harsh', 'Kunal', 'Mohit', 'Tarun', 'Varun', 'Akash',
    'Siddharth', 'Rishabh',
]
FEMALE_FIRST = [
    'Aadhya', 'Ananya', 'Diya', 'Isha', 'Kavya', 'Myra', 'Pari', 'Riya',
    'Saanvi', 'Sara', 'Tara', 'Zoya', 'Priya', 'Neha', 'Pooja', 'Anjali',
    'Sneha', 'Divya', 'Kriti', 'Meera', 'Nisha', 'Ritu', 'Shreya', 'Swati',
    'Anita', 'Kavita', 'Rekha', 'Sunita', 'Usha', 'Vandana', 'Komal', 'Nidhi',
    'Payal', 'Ruchi', 'Simran', 'Tanya', 'Yamini', 'Aditi', 'Bhavna', 'Charu',
]
SURNAMES = [
    'Sharma', 'Verma', 'Gupta', 'Kumar', 'Singh', 'Yadav', 'Mishra', 'Pandey',
    'Tiwari', 'Chauhan', 'Rathore', 'Chaudhary', 'Agarwal', 'Jain', 'Bansal',
    'Goyal', 'Mehta', 'Shah', 'Patel', 'Reddy', 'Nair', 'Menon', 'Iyer', 'Rao',
    'Das', 'Sen', 'Ghosh', 'Banerjee', 'Chatterjee', 'Mukherjee', 'Kapoor',
    'Malhotra', 'Khanna', 'Chopra', 'Bhatia', 'Arora', 'Saxena', 'Srivastava',
    'Dubey', 'Trivedi',
]
FEE_HEAD_NAMES = [
    'Tuition Fee', 'Admission Fee', 'Development Fee', 'Library Fee', 'Lab Fee',
    'Computer Fee', 'Sports Fee', 'Transport Fee', 'Exam Fee', 'Annual Fee',
    'Uniform Fee', 'Book Fee', 'Activity Fee', 'Medical Fee', 'Maintenance Fee',
    'Security Deposit', 'Smart Class Fee', 'Stationery Fee', 'ID Card Fee',
    'Miscellaneous Fee',
]


def rand_name(gender=None):
    gender = gender or random.choice('MF')
    first = random.choice(MALE_FIRST if gender == 'M' else FEMALE_FIRST)
    return f'{first} {random.choice(SURNAMES)}', gender


def rand_mobile():
    return f'{random.choice("6789")}{random.randint(100000000, 999999999)}'


def rand_date(start_year, end_year):
    start = date(start_year, 1, 1)
    end = date(end_year, 12, 31)
    delta = (end - start).days
    return start + timedelta(days=random.randint(0, max(delta, 1)))


class Command(BaseCommand):
    help = 'Seed at least 50 dummy rows into every fee-panel module (masters, students, fees, frontdesk, inventory, transport).'

    def handle(self, *args, **options):
        with transaction.atomic():
            self.seed_masters()
            self.students = self.seed_students()
            self.seed_certificates()
            self.seed_sibling_groups()
            self.seed_fees()
            self.seed_frontdesk()
            self.seed_inventory()
            self.seed_transport()
        self.stdout.write(self.style.SUCCESS('Dummy data seeding complete.'))

    # ------------------------------------------------------------------
    # helpers
    # ------------------------------------------------------------------
    def top_up_simple(self, model, name_field, real_names, extra_prefix, unique_field=None, extra_kwargs=None):
        """Ensure `real_names` all exist as ACTIVE rows, then pad with
        inactive `extra_prefix N` rows until the table has TARGET rows.
        Padding names are prefixed with 'ZZZ' so they always sort to the
        bottom of the default (name-ascending) list — otherwise names like
        'Class Extra 1' sort before real names like 'I'/'V'/'Nursuary' and
        bury the active rows below dozens of inactive filler rows."""
        extra_kwargs = extra_kwargs or {}
        uf = unique_field or name_field
        for name in real_names:
            model.objects.get_or_create(**{uf: name}, defaults={name_field: name, 'status': True, **extra_kwargs})
        count = model.objects.count()
        n = 1
        while count < TARGET:
            candidate = f'ZZZ {extra_prefix} {n}'
            n += 1
            if model.objects.filter(**{uf: candidate}).exists():
                continue
            model.objects.create(**{name_field: candidate, 'status': False, **extra_kwargs})
            count += 1

    # ------------------------------------------------------------------
    # masters
    # ------------------------------------------------------------------
    def seed_masters(self):
        self.top_up_simple(ClassMaster, 'class_name',
            ['LKG', 'UKG', 'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'],
            'Class Extra')

        # display_order: real classes get their natural academic-progression
        # rank (Nursery..XII); padding/inactive rows get a high value so
        # they sort last regardless of name — this is what actually drives
        # Class Master's list ordering, not the (unreliable) name string.
        class_order_map = {
            'Nursuary': 1, 'Nursery': 1, 'LKG': 2, 'UKG': 3, 'KG': 4,
            'I': 5, 'II': 6, 'III': 7, 'IV': 8, 'V': 9, 'VI': 10,
            'VII': 11, 'VIII': 12, 'IX': 13, 'X': 14, 'XI': 15, 'XII': 16,
        }
        for c in ClassMaster.objects.all():
            desired = class_order_map.get(c.class_name, 1000 + c.id)
            if c.display_order != desired:
                c.display_order = desired
                c.save(update_fields=['display_order'])

        self.top_up_simple(SectionMaster, 'section',
            ['E', 'F', 'G', 'H'], 'SEC-EXTRA', unique_field='section')

        # SessionMaster: pad backward in time as inactive, never touch existing years
        existing_years = set(SessionMaster.objects.values_list('session_year', flat=True))
        count = SessionMaster.objects.count()
        year = 2023
        while count < TARGET:
            yr = f'{year}-{year + 1}'
            year -= 1
            if yr in existing_years:
                continue
            SessionMaster.objects.create(session_year=yr, status=False)
            existing_years.add(yr)
            count += 1

        self.top_up_simple(HouseMaster, 'house_name',
            ['Red House', 'Blue House', 'Green House', 'Yellow House', 'Gandhi House',
             'Nehru House', 'Tagore House', 'Bose House', 'Ruby House', 'Sapphire House'],
            'House Extra')

        self.top_up_simple(BloodGroupMaster, 'name',
            ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
            'BGX', unique_field='name')

        self.top_up_simple(CategoryMaster, 'category_name',
            ['General', 'OBC', 'SC', 'ST', 'EWS', 'Minority', 'BC-A', 'BC-B', 'BC-C',
             'BC-D', 'BC-E', 'Divyang', 'Sports Quota', 'Management Quota', 'NRI Quota',
             'Defence Quota', 'Staff Ward', 'Single Girl Child', 'RTE',
             'Ex-Servicemen Ward', 'Physically Handicapped', 'Orphan', 'BPL'],
            'Category Extra')

        self.top_up_simple(ReligionMaster, 'religion_name',
            ['Hindu', 'Muslim', 'Christian', 'Sikh', 'Buddhist', 'Jain', 'Parsi',
             'Jewish', 'Bahai', 'Other'],
            'Religion Extra')

        # Caste: a genuinely large real-world list — no need to pad w/ filler
        castes = [
            'Brahmin', 'Rajput', 'Kayastha', 'Yadav', 'Kurmi', 'Jat', 'Gujjar',
            'Kumhar', 'Nai', 'Dhobi', 'Chamar', 'Pasi', 'Julaha', 'Teli', 'Baniya',
            'Kalwar', 'Kahar', 'Lohar', 'Sutar', 'Mali', 'Kachhi', 'Kevat', 'Bind',
            'Nishad', 'Gond', 'Bhil', 'Santhal', 'Munda', 'Oraon', 'Meena', 'Ahir',
            'Kori', 'Koeri', 'Lodh', 'Kushwaha', 'Sonar', 'Khatri', 'Maratha',
            'Kunbi', 'Vanniyar', 'Agrawal', 'Arora', 'Reddy', 'Nair', 'Vaishya',
            'Thakur', 'Bhumihar', 'Kamma', 'Vokkaliga', 'Lingayat',
        ]
        for c in castes:
            CasteMaster.objects.get_or_create(caste_name=c, defaults={'status': True})
        n = 1
        while CasteMaster.objects.count() < TARGET:
            name = f'ZZZ Caste Extra {n}'
            n += 1
            if CasteMaster.objects.filter(caste_name=name).exists():
                continue
            CasteMaster.objects.create(caste_name=name, status=False)

        self.top_up_simple(AttendanceMaster, 'status_name',
            ['Present', 'Absent', 'Half Day', 'Late', 'On Leave', 'Medical Leave',
             'Casual Leave', 'Sick Leave', 'Duty Leave', 'Excused', 'Suspended',
             'Left Early', 'Holiday', 'Weekly Off', 'Maternity Leave',
             'Paternity Leave', 'Compensatory Off', 'Work From Home', 'On Duty'],
            'Attendance Extra')

        self.top_up_simple(CertificateMaster, 'certificate_name',
            ['Birth Certificate', 'Transfer Certificate', 'Caste Certificate',
             'Income Certificate', 'Domicile Certificate', 'Aadhar Card',
             'Character Certificate', 'Migration Certificate', 'Bonafide Certificate',
             'Address Proof', 'Passport Photo', 'Mark Sheet - Class X',
             'Mark Sheet - Class XII', 'Medical Certificate', 'Vaccination Certificate',
             'Passport', 'Ration Card', 'Bank Passbook', 'Disability Certificate',
             'NOC from Previous School', 'Anti-Ragging Affidavit',
             'Blood Group Certificate', 'Sports Certificate', 'Minority Certificate',
             'EWS Certificate', 'Single Parent Certificate', 'Guardian Certificate'],
            'Certificate Extra')

        # ClassSectionMaster combos
        active_classes = list(ClassMaster.objects.filter(status=True))
        active_sections = list(SectionMaster.objects.filter(status=True))
        for cm in active_classes:
            for sm in active_sections:
                if ClassSectionMaster.objects.count() >= TARGET:
                    break
                ClassSectionMaster.objects.get_or_create(class_master=cm, section_master=sm, defaults={'status': True})
            if ClassSectionMaster.objects.count() >= TARGET:
                break

    # ------------------------------------------------------------------
    # students
    # ------------------------------------------------------------------
    def seed_students(self):
        active_classes = list(ClassMaster.objects.filter(status=True))
        active_sections = list(SectionMaster.objects.filter(status=True))
        real_sessions = ['2024-2025', '2025-2026', '2026-2027']
        houses = list(HouseMaster.objects.filter(status=True).values_list('house_name', flat=True))
        blood_groups = list(BloodGroupMaster.objects.filter(status=True).values_list('name', flat=True))

        existing_no = set(Student.objects.values_list('admission_no', flat=True))
        count = Student.objects.count()
        n = 1
        while count < TARGET:
            adm_no = f'DEMO{n:04d}'
            n += 1
            if adm_no in existing_no:
                continue
            name, gender = rand_name()
            cls = random.choice(active_classes)
            sec = random.choice(active_sections)
            session = random.choice(real_sessions)
            Student.objects.create(
                admission_no=adm_no,
                roll_no=str(random.randint(1, 60)),
                student_name=name,
                father_name=f'{random.choice(MALE_FIRST)} {random.choice(SURNAMES)}',
                mother_name=f'{random.choice(FEMALE_FIRST)} {random.choice(SURNAMES)}',
                date_of_birth=rand_date(2008, 2020),
                gender=gender,
                father_mobile=rand_mobile(),
                mother_mobile=rand_mobile(),
                father_email=f'father{n}@example.com',
                mother_email=f'mother{n}@example.com',
                class_name=str(cls.id),
                section=str(sec.id),
                type=random.choice(['new', 'old']),
                session=session,
                admission_date=rand_date(int(session[:4]), int(session[:4])),
                status='active',
                house=random.choice(houses) if houses else '',
                blood_group=random.choice(blood_groups) if blood_groups else '',
            )
            existing_no.add(adm_no)
            count += 1

        return list(Student.objects.all())

    # ------------------------------------------------------------------
    # certificates
    # ------------------------------------------------------------------
    def seed_certificates(self):
        students = self.students
        cert_types = list(CertificateMaster.objects.filter(status=True))

        # StudentCertificate: unique (stu_id, certificate_id)
        existing_pairs = set(StudentCertificate.objects.values_list('stu_id', 'certificate_id'))
        count = StudentCertificate.objects.count()
        for s in students:
            if count >= TARGET:
                break
            ct = random.choice(cert_types)
            if (s.id, ct.id) in existing_pairs:
                continue
            StudentCertificate.objects.create(
                stu_id=s.id, certificate_id=ct.id, certificate_name=ct.certificate_name,
                file=f'student_certificates/demo_{s.id}_{ct.id}.pdf',
            )
            existing_pairs.add((s.id, ct.id))
            count += 1

        # TC / Character / Bonafide — unique per stu_id, one each per student
        existing_tc = set(TransferCertificate.objects.values_list('stu_id', flat=True))
        existing_cc = set(CharacterCertificate.objects.values_list('stu_id', flat=True))
        existing_bc = set(BonafideCertificate.objects.values_list('stu_id', flat=True))

        tc_count = TransferCertificate.objects.count()
        cc_count = CharacterCertificate.objects.count()
        bc_count = BonafideCertificate.objects.count()

        class_names = {c.id: c.class_name for c in ClassMaster.objects.all()}
        section_names = {s.id: s.section for s in SectionMaster.objects.all()}

        for s in students:
            cname = class_names.get(int(s.class_name), s.class_name) if str(s.class_name).isdigit() else s.class_name
            sname = section_names.get(int(s.section), s.section) if str(s.section).isdigit() else s.section

            if tc_count < TARGET and s.id not in existing_tc:
                TransferCertificate.objects.create(
                    stu_id=s.id, sl_no=str(s.id), admission_no=s.admission_no,
                    student_name=s.student_name, father_guardian_name=s.father_name,
                    mother_name=s.mother_name, first_admission_date=s.admission_date,
                    first_admission_class=cname, dob_date=s.date_of_birth,
                    last_class_studied=cname, last_section_studied=sname,
                    last_exam_result='Pass', qualified_promotion_to=cname,
                    application_date=s.admission_date, issue_date=rand_date(2024, 2026),
                    reason_for_leaving='Parents transferred', remarks='Good conduct',
                )
                existing_tc.add(s.id)
                tc_count += 1

            if cc_count < TARGET and s.id not in existing_cc:
                CharacterCertificate.objects.create(
                    stu_id=s.id, name=s.student_name, father_name=s.father_name,
                    mother_name=s.mother_name, village='Demo Village', post_office='Demo PO',
                    police_station='Demo PS', district='Demo District', known_since_years='5',
                    gender=s.gender, issue_date=rand_date(2024, 2026), remarks='Good conduct',
                )
                existing_cc.add(s.id)
                cc_count += 1

            if bc_count < TARGET and s.id not in existing_bc:
                BonafideCertificate.objects.create(
                    stu_id=s.id, name=s.student_name, guardian_name=s.father_name,
                    gender=s.gender, roll_no=s.roll_no, class_course=f'{cname}-{sname}',
                    academic_year=s.session, purpose='Scholarship application',
                    issue_date=rand_date(2024, 2026), remarks='',
                )
                existing_bc.add(s.id)
                bc_count += 1

            if tc_count >= TARGET and cc_count >= TARGET and bc_count >= TARGET:
                break

    def seed_sibling_groups(self):
        students = self.students
        used_stu_ids = set(SiblingMember.objects.values_list('stu_id', flat=True))
        available = [s for s in students if s.id not in used_stu_ids]
        random.shuffle(available)

        member_count = SiblingMember.objects.count()
        group_count = SiblingGroup.objects.count()

        idx = 0
        while member_count < TARGET and idx + 1 < len(available):
            group = SiblingGroup.objects.create()
            group_count += 1
            group_size = random.choice([2, 2, 3])
            for _ in range(group_size):
                if idx >= len(available) or member_count >= TARGET:
                    break
                SiblingMember.objects.create(group=group, stu_id=available[idx].id)
                idx += 1
                member_count += 1

        while group_count < TARGET:
            SiblingGroup.objects.create()
            group_count += 1

    # ------------------------------------------------------------------
    # fees
    # ------------------------------------------------------------------
    def seed_fees(self):
        students = self.students
        active_classes = list(ClassMaster.objects.filter(status=True))
        sessions = ['2024-2025', '2025-2026', '2026-2027']

        # FeeHead — one row per session (DB-unique on `session`), so top up
        # by giving every not-yet-configured SessionMaster year its own row
        # rather than picking randomly (which would collide).
        existing_fh_sessions = set(FeeHead.objects.values_list('session', flat=True))
        all_session_years = list(SessionMaster.objects.values_list('session_year', flat=True))
        count = FeeHead.objects.count()
        for session in all_session_years:
            if count >= TARGET:
                break
            if session in existing_fh_sessions:
                continue
            heads = random.sample(FEE_HEAD_NAMES, k=min(12, len(FEE_HEAD_NAMES)))
            kwargs = {'session': session}
            for i, h in enumerate(heads, start=1):
                kwargs[f'head{i}'] = h
            FeeHead.objects.create(**kwargs)
            existing_fh_sessions.add(session)
            count += 1

        # FeeAmount — unique (class_id, type, session, head_name)
        existing_fa = set(FeeAmount.objects.values_list('class_id', 'type', 'session', 'head_name'))
        count = FeeAmount.objects.count()
        attempts = 0
        while count < TARGET and attempts < TARGET * 20:
            attempts += 1
            cls = random.choice(active_classes)
            typ = random.choice(['new', 'old'])
            session = random.choice(sessions)
            head = random.choice(FEE_HEAD_NAMES)
            key = (cls.id, typ, session, head)
            if key in existing_fa:
                continue
            monthly = Decimal(random.randint(200, 3000))
            FeeAmount.objects.create(
                class_id=cls.id, class_name=cls.class_name, type=typ, session=session,
                head_name=head, frequency='monthly',
                **{m: monthly for m in ['april', 'may', 'june', 'july', 'august', 'september',
                                         'october', 'november', 'december', 'january', 'february', 'march']},
            )
            existing_fa.add(key)
            count += 1

        # FeeStructure
        fee_heads = list(FeeHead.objects.all())
        count = FeeStructure.objects.count()
        while count < TARGET and fee_heads:
            cls = random.choice(active_classes)
            FeeStructure.objects.create(
                fee_head=random.choice(fee_heads), class_id=cls.id, class_name=cls.class_name,
                amount=Decimal(random.randint(200, 5000)),
                frequency=random.choice(['monthly', 'quarterly', 'half_yearly', 'annually', 'one_time']),
                session_year=random.choice(sessions)[:9], due_date=random.randint(5, 15),
                late_fine_per_day=Decimal(random.choice([0, 5, 10])), is_active=True,
            )
            count += 1

        # DiscountHead
        disc_names = ['Sibling Discount', 'Staff Ward Discount', 'Merit Scholarship',
                       'Sports Scholarship', 'Early Payment Discount', 'Referral Discount',
                       'Financial Hardship', 'Single Parent Discount', 'Defence Quota Discount',
                       'Girl Child Discount']
        count = DiscountHead.objects.count()
        n = 1
        for name in disc_names:
            if count >= TARGET:
                break
            code = name.upper().replace(' ', '_')[:20]
            if not DiscountHead.objects.filter(code=code).exists():
                DiscountHead.objects.create(name=name, code=code, discount_type='percent',
                                             value=Decimal(random.choice([5, 10, 15, 20])), is_active=True)
                count += 1
        while count < TARGET:
            code = f'DISC{n:04d}'
            n += 1
            if DiscountHead.objects.filter(code=code).exists():
                continue
            DiscountHead.objects.create(name=f'Discount {code}', code=code,
                                         discount_type=random.choice(['percent', 'amount']),
                                         value=Decimal(random.randint(5, 20)), is_active=True)
            count += 1

        # StudentFeeDiscount
        discount_heads = list(DiscountHead.objects.all())
        count = StudentFeeDiscount.objects.count()
        while count < TARGET and discount_heads:
            StudentFeeDiscount.objects.create(
                student_id=random.choice(students).id, discount_head=random.choice(discount_heads),
                fee_head=random.choice(fee_heads) if fee_heads else None,
                session_year=random.choice(sessions)[:9], remarks='Applied via demo seed',
            )
            count += 1

        # StudentFeeHeadMonthDiscount — unique (stu_id, head_number, month, session)
        months = ['apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'jan', 'feb', 'mar']
        existing_disc = set(StudentFeeHeadMonthDiscount.objects.values_list('stu_id', 'head_number', 'month', 'session'))
        count = StudentFeeHeadMonthDiscount.objects.count()
        attempts = 0
        while count < TARGET and attempts < TARGET * 20:
            attempts += 1
            s = random.choice(students)
            head_no = random.randint(1, 5)
            month = random.choice(months)
            session = random.choice(sessions)
            key = (s.id, head_no, month, session)
            if key in existing_disc:
                continue
            StudentFeeHeadMonthDiscount.objects.create(
                stu_id=s.id, head_number=head_no, month=month, actual_amount=Decimal(1000),
                discount_amount=Decimal(random.choice([50, 100, 150, 200])), session=session,
                remarks='Demo discount',
            )
            existing_disc.add(key)
            count += 1

        # FeeReceipt + items
        class_names = {c.id: c.class_name for c in ClassMaster.objects.all()}
        section_names = {s.id: s.section for s in SectionMaster.objects.all()}
        count = FeeReceipt.objects.count()
        n = 1
        while count < TARGET:
            receipt_no = f'RCPT-DEMO-{n:04d}'
            n += 1
            if FeeReceipt.objects.filter(receipt_no=receipt_no).exists():
                continue
            s = random.choice(students)
            cname = class_names.get(int(s.class_name), s.class_name) if str(s.class_name).isdigit() else s.class_name
            sname = section_names.get(int(s.section), s.section) if str(s.section).isdigit() else s.section
            total = Decimal(random.randint(1000, 8000))
            receipt = FeeReceipt.objects.create(
                receipt_no=receipt_no, student_id=s.id, student_name=s.student_name,
                class_name=cname, section_name=sname, admission_no=s.admission_no,
                session_year=s.session[:9], payment_date=rand_date(2024, 2026),
                payment_mode=random.choice(['cash', 'cheque', 'online', 'upi', 'card']),
                total_amount=total, net_amount=total, status='paid',
                remarks='Demo receipt',
            )
            if fee_heads:
                FeeReceiptItem.objects.create(receipt=receipt, fee_head=random.choice(fee_heads),
                                               amount=total, net_amount=total)
            count += 1

        # AdditionalFee
        additional_names = ['Late Fee', 'Re-admission Fee', 'Duplicate ID Card Fee',
                             'Migration Fee', 'Certificate Fee', 'Late Submission Fine',
                             'Duplicate Marksheet Fee', 'Hostel Fee', 'Mess Fee', 'Locker Fee']
        count = AdditionalFee.objects.count()
        while count < TARGET:
            AdditionalFee.objects.create(
                name=random.choice(additional_names), amount=Decimal(random.randint(50, 2000)),
                session_year=random.choice(sessions)[:9],
                class_id=random.choice(active_classes).id, is_active=True,
            )
            count += 1

        # DepositFee
        count = DepositFee.objects.count()
        while count < TARGET:
            s = random.choice(students)
            DepositFee.objects.create(
                student_id=s.id, student_name=s.student_name, amount=Decimal(random.randint(1000, 10000)),
                deposit_date=rand_date(2024, 2026), status=random.choice(['paid', 'pending', 'refunded']),
                remarks='Demo deposit', receipt_no=f'DEP-DEMO-{count + 1:04d}',
            )
            count += 1

        # BookSet
        count = BookSet.objects.count()
        while count < TARGET:
            cls = random.choice(active_classes)
            BookSet.objects.create(
                name=f'{cls.class_name} Book Set', class_id=cls.id, class_name=cls.class_name,
                session_year=random.choice(sessions)[:9], total_amount=Decimal(random.randint(500, 3000)),
                is_active=True,
            )
            count += 1

        # Book
        book_titles = ['English Grammar', 'Mathematics Part 1', 'Mathematics Part 2',
                       'Science NCERT', 'Social Studies', 'Hindi Vyakaran', 'Computer Basics',
                       'General Knowledge', 'Environmental Studies', 'Moral Science']
        book_sets = list(BookSet.objects.all())
        count = Book.objects.count()
        while count < TARGET:
            Book.objects.create(
                title=random.choice(book_titles), author='Demo Author', publisher='Demo Publisher',
                price=Decimal(random.randint(50, 500)),
                book_set=random.choice(book_sets) if book_sets else None,
                stock=random.randint(0, 100), is_active=True,
            )
            count += 1

        # BookSale
        count = BookSale.objects.count()
        n = 1
        while count < TARGET:
            receipt_no = f'BKSL-DEMO-{n:04d}'
            n += 1
            if BookSale.objects.filter(receipt_no=receipt_no).exists():
                continue
            s = random.choice(students)
            BookSale.objects.create(
                student_id=s.id, student_name=s.student_name,
                book_set=random.choice(book_sets) if book_sets else None,
                sale_date=rand_date(2024, 2026), total_amount=Decimal(random.randint(300, 3000)),
                payment_mode=random.choice(['cash', 'online', 'upi']), receipt_no=receipt_no,
            )
            count += 1

        # UniformItem
        uniform_names = ['School Shirt', 'School Pant', 'School Skirt', 'Tie', 'Belt',
                          'Winter Sweater', 'Blazer', 'PT Shoes', 'PT Track Suit', 'Socks',
                          'School Bag', 'Winter Cap']
        count = UniformItem.objects.count()
        while count < TARGET:
            name = random.choice(uniform_names)
            UniformItem.objects.create(
                name=name, size=random.choice(['S', 'M', 'L', 'XL', '28', '30', '32']),
                gender=random.choice(['M', 'F', 'U']), price=Decimal(random.randint(100, 1500)),
                stock=random.randint(0, 200), is_active=True,
            )
            count += 1

        # UniformSale
        uniform_items = list(UniformItem.objects.all())
        count = UniformSale.objects.count()
        n = 1
        while count < TARGET:
            receipt_no = f'UNSL-DEMO-{n:04d}'
            n += 1
            if UniformSale.objects.filter(receipt_no=receipt_no).exists():
                continue
            s = random.choice(students)
            total = Decimal(random.randint(200, 2500))
            sale = UniformSale.objects.create(
                student_id=s.id, student_name=s.student_name, sale_date=rand_date(2024, 2026),
                total_amount=total, payment_mode=random.choice(['cash', 'online', 'upi']),
                receipt_no=receipt_no,
            )
            if uniform_items:
                item = random.choice(uniform_items)
                UniformSaleItem.objects.create(sale=sale, uniform_item=item, quantity=1,
                                                unit_price=item.price, total_price=item.price)
            count += 1

        # AdmissionQuery
        count = AdmissionQuery.objects.count()
        while count < TARGET:
            name, gender = rand_name()
            cls = random.choice(active_classes)
            AdmissionQuery.objects.create(
                student_name=name, father_name=f'{random.choice(MALE_FIRST)} {random.choice(SURNAMES)}',
                mother_name=f'{random.choice(FEMALE_FIRST)} {random.choice(SURNAMES)}',
                date_of_birth=rand_date(2010, 2020),
                gender={'M': 'male', 'F': 'female'}[gender],
                father_mobile=rand_mobile(), mother_mobile=rand_mobile(),
                session=random.choice(sessions)[:9], class_id=cls.id, class_name=cls.class_name,
                source_of_information=random.choice(['walk_in', 'phone', 'website', 'reference', 'social_media']),
                status=random.choice(['enquiry', 'contacted', 'visited', 'admitted', 'rejected']),
                remarks='Demo enquiry',
            )
            count += 1

        # FeePaid
        count = FeePaid.objects.count()
        n = 1
        while count < TARGET:
            rec_no = f'PAY-DEMO-{n:04d}'
            n += 1
            if FeePaid.objects.filter(rec_no=rec_no).exists():
                continue
            s = random.choice(students)
            FeePaid.objects.create(
                stu_id=s.id, type='REGULAR', session=s.session, month=random.choice(months),
                head1=Decimal(random.randint(200, 2000)), amount=Decimal(random.randint(200, 2000)),
                mode=random.choice(['cash', 'upi', 'online', 'cheque', 'card']),
                rec_no=rec_no, date=rand_date(2024, 2026), remarks='Demo payment',
            )
            count += 1

        # FeePaidOnline
        count = FeePaidOnline.objects.count()
        n = 1
        while count < TARGET:
            order_id = f'order_DEMO{n:04d}'
            n += 1
            if FeePaidOnline.objects.filter(razorpay_order_id=order_id).exists():
                continue
            s = random.choice(students)
            cname = class_names.get(int(s.class_name), s.class_name) if str(s.class_name).isdigit() else s.class_name
            sname = section_names.get(int(s.section), s.section) if str(s.section).isdigit() else s.section
            total = Decimal(random.randint(500, 3000))
            FeePaidOnline.objects.create(
                stu_id=s.id, admission_no=s.admission_no, student_name=s.student_name,
                class_name=cname, section=sname, session=s.session, month=random.choice(months),
                head1=total, total_amount=total, razorpay_order_id=order_id,
                status=random.choice(['pending', 'success', 'failed']),
            )
            count += 1

        # StudentFeeDetail — unique per stu_id
        existing_sfd = set(StudentFeeDetail.objects.values_list('stu_id', flat=True))
        count = StudentFeeDetail.objects.count()
        for s in students:
            if count >= TARGET:
                break
            if s.id in existing_sfd:
                continue
            kwargs = {'stu_id': s.id, 'session': s.session}
            for head_no in range(1, 4):
                amt = Decimal(random.randint(200, 2000))
                for m in months:
                    kwargs[f'head{head_no}_{m}'] = amt
            StudentFeeDetail.objects.create(**kwargs)
            existing_sfd.add(s.id)
            count += 1

        # DiscountCategory
        dc_names = ['Sibling Discount Category', 'Staff Ward Category', 'Merit Based',
                    'Sports Quota', 'Need Based', 'RTE Category', 'Defence Category',
                    'Single Parent Category', 'Early Bird Category', 'Loyalty Category']
        count = DiscountCategory.objects.count()
        n = 1
        while count < TARGET:
            name = random.choice(dc_names) if n <= len(dc_names) else f'Discount Category {n}'
            n += 1
            DiscountCategory.objects.create(
                name=name, session=random.choice(sessions)[:9], status=True,
                head1_type='percent', head1_value=Decimal(random.choice([5, 10, 15])),
            )
            count += 1

        # DiscountApprovalRequest
        count = DiscountApprovalRequest.objects.count()
        while count < TARGET:
            s = random.choice(students)
            cname = class_names.get(int(s.class_name), s.class_name) if str(s.class_name).isdigit() else s.class_name
            sname = section_names.get(int(s.section), s.section) if str(s.section).isdigit() else s.section
            amount = Decimal(random.randint(100, 1000))
            DiscountApprovalRequest.objects.create(
                stu_id=s.id, student_name=s.student_name, admission_no=s.admission_no,
                class_name=cname, section=sname, session=s.session,
                category_name='Demo Category',
                rows=[{'head_number': 1, 'head_name': 'Tuition Fee', 'month': 'apr',
                       'month_name': 'April', 'discount_amount': float(amount), 'due': float(amount)}],
                total_amount=amount, request_remarks='Demo approval request',
                status=random.choice(['pending', 'approved', 'rejected']),
            )
            count += 1

        # ActivityLog
        modules = ['Student', 'Fee', 'Transport', 'Frontdesk', 'Certificate', 'Inventory', 'Master']
        count = ActivityLog.objects.count()
        while count < TARGET:
            name, _ = rand_name()
            ActivityLog.objects.create(
                user_id=random.randint(1, 20), user_name=name, user_role='staff',
                action=random.choice(['create', 'update', 'view', 'print', 'payment']),
                module=random.choice(modules), sub_module='Demo',
                description=f'Demo activity by {name}',
            )
            count += 1

    # ------------------------------------------------------------------
    # frontdesk
    # ------------------------------------------------------------------
    def seed_frontdesk(self):
        students = self.students
        class_names = {c.id: c.class_name for c in ClassMaster.objects.all()}
        section_names = {s.id: s.section for s in SectionMaster.objects.all()}

        # Visitor
        count = Visitor.objects.count()
        while count < TARGET:
            name, _ = rand_name()
            Visitor.objects.create(
                name=name, phone=rand_mobile(), address='Demo Address',
                purpose=random.choice(['meeting', 'enquiry', 'delivery', 'other']),
                whom_to_meet=random.choice(['Principal', 'Accountant', 'Class Teacher', 'Admin']),
                id_proof_type='Aadhar', id_proof_no=str(random.randint(100000000000, 999999999999)),
                remarks='Demo visitor',
            )
            count += 1

        # ShortLeave
        count = ShortLeave.objects.count()
        while count < TARGET:
            s = random.choice(students)
            cname = class_names.get(int(s.class_name), s.class_name) if str(s.class_name).isdigit() else s.class_name
            sname = section_names.get(int(s.section), s.section) if str(s.section).isdigit() else s.section
            ShortLeave.objects.create(
                student_id=s.id, student_name=s.student_name, class_name=cname, section_name=sname,
                reason='Demo reason', from_time=time(random.randint(9, 14), 0),
                leave_date=rand_date(2024, 2026), authorized_by='Demo Staff',
                status=random.choice(['pending', 'approved', 'rejected']),
            )
            count += 1

        # HalfDayRecord
        count = HalfDayRecord.objects.count()
        while count < TARGET:
            s = random.choice(students)
            cname = class_names.get(int(s.class_name), s.class_name) if str(s.class_name).isdigit() else s.class_name
            sname = section_names.get(int(s.section), s.section) if str(s.section).isdigit() else s.section
            HalfDayRecord.objects.create(
                student_id=s.id, admission_no=s.admission_no, student_name=s.student_name,
                class_name=cname, section_name=sname,
                taken_by=random.choice(['father', 'mother', 'guardian', 'other']),
                person_name=f'{random.choice(MALE_FIRST)} {random.choice(SURNAMES)}',
                mobile=rand_mobile(), leave_date=rand_date(2024, 2026),
                leave_time=time(random.randint(9, 14), 0),
                return_status=random.choice(['returned', 'not_returned']),
                reason='Demo reason',
            )
            count += 1

        # Feedback
        count = Feedback.objects.count()
        while count < TARGET:
            name, _ = rand_name()
            Feedback.objects.create(
                name=name, phone=rand_mobile(), email=f'{name.split()[0].lower()}{count}@example.com',
                type=random.choice(['feedback', 'suggestion', 'complaint']),
                subject='Demo subject', message='Demo message body',
                status=random.choice(['open', 'in_progress', 'resolved']),
            )
            count += 1

        # AuthorisedPerson
        count = AuthorisedPerson.objects.count()
        while count < TARGET:
            s = random.choice(students)
            AuthorisedPerson.objects.create(
                student_id=s.id, student_name=s.student_name,
                name=f'{random.choice(MALE_FIRST)} {random.choice(SURNAMES)}',
                relation=random.choice(['Father', 'Mother', 'Uncle', 'Grandfather', 'Driver']),
                phone=rand_mobile(), id_proof_type='Aadhar',
                id_proof_no=str(random.randint(100000000000, 999999999999)), is_active=True,
            )
            count += 1

        # HRMLetter
        count = HRMLetter.objects.count()
        while count < TARGET:
            name, _ = rand_name()
            HRMLetter.objects.create(
                staff_id=random.randint(1, 30), staff_name=name,
                letter_type=random.choice(['appointment', 'confirmation', 'increment', 'warning', 'experience']),
                subject='Demo letter', content='Demo letter content body.',
                date=rand_date(2024, 2026),
            )
            count += 1

        # HRMCandidate
        count = HRMCandidate.objects.count()
        while count < TARGET:
            name, gender = rand_name()
            HRMCandidate.objects.create(
                full_name=name, father_name=f'{random.choice(MALE_FIRST)} {random.choice(SURNAMES)}',
                mother_name=f'{random.choice(FEMALE_FIRST)} {random.choice(SURNAMES)}',
                date_of_birth=rand_date(1985, 2002), gender=gender, mobile=rand_mobile(),
                email=f'{name.split()[0].lower()}{count}@example.com', address='Demo Address',
                tenth_school='Demo High School', tenth_board='CBSE', tenth_year='2005',
                tenth_percentage=Decimal(random.randint(60, 95)),
                twelfth_school='Demo Sr. Sec. School', twelfth_board='CBSE', twelfth_year='2007',
                twelfth_percentage=Decimal(random.randint(60, 95)),
                graduation_degree='B.Ed', graduation_college='Demo College', graduation_year='2010',
                highest_qualification='B.Ed',
                interview_status=random.choice(['not_scheduled', 'scheduled']),
                decision=random.choice(['pending', 'selected', 'rejected']),
            )
            count += 1

    # ------------------------------------------------------------------
    # inventory
    # ------------------------------------------------------------------
    def seed_inventory(self):
        self.top_up_simple(BookCategory, 'name',
            ['Fiction', 'Non-Fiction', 'Reference', 'Textbook', 'Workbook', 'Encyclopedia',
             'Biography', 'Science', 'Mathematics', 'Literature', 'History', 'Geography',
             'Competitive Exam', 'General Knowledge', 'Story Books', 'Comics', 'Poetry',
             'Art & Craft', 'Environmental Science', 'Computer Science'],
            'Category Extra', unique_field='name')

        author_pool = ['R.K. Narayan', 'Ruskin Bond', 'Chetan Bhagat', 'Sudha Murty',
                       'Vikram Seth', 'Arundhati Roy', 'Jhumpa Lahiri', 'Amish Tripathi',
                       'Devdutt Pattanaik', 'Khushwant Singh', 'Munshi Premchand',
                       'Rabindranath Tagore', 'APJ Abdul Kalam', 'Shashi Tharoor',
                       'Preeti Shenoy', 'Durjoy Datta', 'Anita Nair', 'Kiran Desai',
                       'Rohinton Mistry', 'Salman Rushdie']
        self.top_up_simple(BookAuthor, 'name', author_pool, 'Author Extra', unique_field='name')

        publisher_pool = ['NCERT', 'CBSE', 'Oxford University Press', 'Pearson', 'S. Chand',
                           'Arihant Publications', 'Full Marks', 'Together with', 'Xam Idea',
                           'Evergreen Publications', 'Rachna Sagar', 'Disha Publications',
                           'MTG Learning', 'Laxmi Publications', 'New Saraswati House']
        self.top_up_simple(BookPublisher, 'name', publisher_pool, 'Publisher Extra', unique_field='name')

        categories = list(BookCategory.objects.all())
        authors = list(BookAuthor.objects.all())
        publishers = list(BookPublisher.objects.all())
        titles = ['English Reader', 'Mathematics Workbook', 'Science Explorer', 'Social Science Today',
                  'Hindi Sulekh', 'Computer Applications', 'General Science', 'World Atlas',
                  'Grammar & Composition', 'Value Education']
        count = InventoryBook.objects.count()
        n = 1
        while count < TARGET:
            isbn = f'978{random.randint(1000000000, 9999999999)}'
            n += 1
            if InventoryBook.objects.filter(isbn=isbn).exists():
                continue
            purchase = Decimal(random.randint(50, 400))
            InventoryBook.objects.create(
                isbn=isbn, title=random.choice(titles),
                author=random.choice(authors) if authors else None,
                category=random.choice(categories) if categories else None,
                publisher=random.choice(publishers) if publishers else None,
                language=random.choice(['English', 'Hindi']), edition='2024',
                purchase_price=purchase, selling_price=purchase + Decimal(random.randint(20, 100)),
                total_quantity=random.randint(10, 100), available_quantity=random.randint(0, 50),
                rack_location=f'Rack-{random.randint(1, 20)}',
            )
            count += 1

        books = list(InventoryBook.objects.all())
        count = StockTransaction.objects.count()
        while count < TARGET and books:
            StockTransaction.objects.create(
                book=random.choice(books), transaction_type=random.choice(['IN', 'OUT', 'ADJUSTMENT']),
                quantity=random.randint(1, 20), date=rand_date(2024, 2026),
                user_name='Demo Staff', remarks='Demo stock movement',
            )
            count += 1

    # ------------------------------------------------------------------
    # transport
    # ------------------------------------------------------------------
    def seed_transport(self):
        students = self.students
        sessions = ['2024-2025', '2025-2026', '2026-2027']

        self.top_up_simple(VehicleMake, 'name',
            ['Tata', 'Ashok Leyland', 'Eicher', 'Mahindra', 'Force Motors', 'Bharat Benz',
             'SML Isuzu', 'Swaraj Mazda', 'Volvo', 'Scania'],
            'Make Extra', unique_field='name')

        makes = list(VehicleMake.objects.filter(status=True))
        model_names = ['Starbus', 'Cheetah', 'Skyline Pro', 'School Star', 'City Ride',
                       'Falcon', 'Voyager', 'Champion', 'Traveller', 'Cruiser']
        count = VehicleModel.objects.count()
        n = 1
        while count < TARGET and makes:
            name = f'{random.choice(model_names)} {n}'
            n += 1
            VehicleModel.objects.create(name=name, make=random.choice(makes),
                                         description='Demo model', status=True)
            count += 1

        models_qs = list(VehicleModel.objects.all())
        count = Vehicle.objects.count()
        n = 1
        while count < TARGET:
            session = random.choice(sessions)
            bus_no = f'BUS-DEMO-{n:03d}'
            reg_no = f'DL-{random.randint(1, 9)}D-{random.randint(1000, 9999)}'
            n += 1
            if Vehicle.objects.filter(bus_no=bus_no, session=session).exists():
                continue
            vm = random.choice(models_qs) if models_qs else None
            Vehicle.objects.create(
                bus_no=bus_no, vehicle_name=f'School Bus {n}', registration_no=reg_no,
                vehicle_make=vm.make if vm else None, vehicle_model=vm,
                driver_name=f'{random.choice(MALE_FIRST)} {random.choice(SURNAMES)}',
                driver_phone=rand_mobile(), status='active', session=session,
            )
            count += 1

        vehicles = list(Vehicle.objects.all())
        count = Route.objects.count()
        n = 1
        while count < TARGET:
            session = random.choice(sessions)
            code = f'RT-DEMO-{n:03d}'
            n += 1
            if Route.objects.filter(code=code, session=session).exists():
                continue
            Route.objects.create(
                name=f'Route {n}', code=code, vehicle=random.choice(vehicles) if vehicles else None,
                is_active=True, session=session,
            )
            count += 1

        routes = list(Route.objects.all())
        stop_names = ['Main Market', 'City Center', 'Railway Station', 'Bus Stand', 'Park Avenue',
                      'Green Colony', 'Civil Lines', 'Model Town', 'Sector 5', 'Old City']
        count = Stop.objects.count()
        while count < TARGET and routes:
            Stop.objects.create(
                name=f'{random.choice(stop_names)} Stop', route=random.choice(routes),
                order=random.randint(1, 10), monthly_fee=Decimal(random.randint(200, 1000)),
            )
            count += 1

        stops = list(Stop.objects.all())
        count = StudentTransport.objects.count()
        while count < TARGET and stops:
            s = random.choice(students)
            stop = random.choice(stops)
            StudentTransport.objects.create(
                student_id=s.id, student_name=s.student_name, route=stop.route, stop=stop,
                session_year=s.session[:9], start_date=rand_date(2024, 2026), status='active',
            )
            count += 1

        att_status = list(AttendanceMaster.objects.filter(status=True))
        existing_att = set(TransportAttendance.objects.values_list('student_id', 'date', 'trip_type'))
        count = TransportAttendance.objects.count()
        attempts = 0
        while count < TARGET and routes and att_status and attempts < TARGET * 20:
            attempts += 1
            s = random.choice(students)
            d = rand_date(2024, 2026)
            trip = random.choice(['morning', 'evening'])
            key = (s.id, d, trip)
            if key in existing_att:
                continue
            TransportAttendance.objects.create(
                student_id=s.id, student_name=s.student_name, date=d, trip_type=trip,
                status_id=random.choice(att_status).id, route=random.choice(routes),
            )
            existing_att.add(key)
            count += 1

        part_names = ['Brake Pads', 'Engine Oil', 'Tyres', 'Battery', 'Clutch Plate',
                      'Air Filter', 'Fan Belt', 'Radiator', 'Suspension', 'Wiper Blades']
        count = VehiclePart.objects.count()
        while count < TARGET and vehicles:
            VehiclePart.objects.create(
                vehicle=random.choice(vehicles), part_name=random.choice(part_names),
                last_replaced=rand_date(2023, 2025), cost=Decimal(random.randint(500, 5000)),
                notes='Demo part record',
            )
            count += 1
