from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from employees.models import Employee

SAMPLE_EMPLOYEES = [
    ('EMP-001', 'Aarav Mehta', 'aarav.mehta@example.com', '+1-555-010-1001', 'Engineering', 'Staff Software Engineer', '145000.00', '2021-03-15', 'Active'),
    ('EMP-002', 'Sofia Alvarez', 'sofia.alvarez@example.com', '+1-555-010-1002', 'Engineering', 'Frontend Engineer', '98000.00', '2023-06-01', 'Active'),
    ('EMP-003', 'Liam OConnor', 'liam.oconnor@example.com', '+1-555-010-1003', 'Product', 'Senior Product Manager', '132000.00', '2022-01-10', 'Active'),
    ('EMP-004', 'Maya Lin', 'maya.lin@example.com', '+1-555-010-1004', 'Design', 'Lead UX Designer', '118000.00', '2022-08-22', 'OnLeave'),
    ('EMP-005', 'Noah Patel', 'noah.patel@example.com', '+1-555-010-1005', 'Finance', 'Financial Analyst', '84000.00', '2024-02-05', 'Active'),
    ('EMP-006', 'Elena Rostova', 'elena.rostova@example.com', '+1-555-010-1006', 'Human Resources', 'HR Business Partner', '91000.00', '2021-11-18', 'Active'),
    ('EMP-007', 'Marcus Vance', 'marcus.vance@example.com', '+1-555-010-1007', 'Sales', 'Account Executive', '89500.00', '2023-04-12', 'Inactive'),
    ('EMP-008', 'Chloe Bennett', 'chloe.bennett@example.com', '+1-555-010-1008', 'Marketing', 'Growth Marketing Lead', '104000.00', '2022-09-01', 'Active'),
    ('EMP-009', 'Daniel Kim', 'daniel.kim@example.com', '+1-555-010-1009', 'Engineering', 'Backend Engineer', '112000.00', '2023-09-14', 'Active'),
    ('EMP-010', 'Zara Hassan', 'zara.hassan@example.com', '+1-555-010-1010', 'Operations', 'Operations Manager', '96000.00', '2020-07-20', 'OnLeave'),
    ('EMP-011', 'Lucas Silva', 'lucas.silva@example.com', '+1-555-010-1011', 'Engineering', 'QA Automation Engineer', '87000.00', '2024-05-06', 'Active'),
    ('EMP-012', 'Hannah Brooks', 'hannah.brooks@example.com', '+1-555-010-1012', 'Human Resources', 'Talent Acquisition Specialist', '76000.00', '2024-01-15', 'Active'),
    ('EMP-013', 'Owen Gallagher', 'owen.gallagher@example.com', '+1-555-010-1013', 'Finance', 'Controller', '138000.00', '2020-02-03', 'Active'),
    ('EMP-014', 'Nadia Farouk', 'nadia.farouk@example.com', '+1-555-010-1014', 'Design', 'Product Designer', '94000.00', '2023-11-01', 'Inactive'),
    ('EMP-015', 'Ethan Wright', 'ethan.wright@example.com', '+1-555-010-1015', 'Sales', 'Sales Director', '152000.00', '2019-10-14', 'Active'),
]


class Command(BaseCommand):
    help = 'Seed sample employee directory records (idempotent).'

    def add_arguments(self, parser):
        parser.add_argument(
            '--demo-user',
            action='store_true',
            help='Also create a demo HR Manager account (hr@example.com / DemoPass123!).',
        )

    def handle(self, *args, **options):
        created_count = 0
        for row in SAMPLE_EMPLOYEES:
            emp_id, name, email, phone, dept, desig, salary, join_date, status_val = row
            _, created = Employee.objects.get_or_create(
                employee_id=emp_id,
                defaults={
                    'full_name': name,
                    'email': email,
                    'phone': phone,
                    'department': dept,
                    'designation': desig,
                    'salary': salary,
                    'joining_date': join_date,
                    'status': status_val,
                },
            )
            if created:
                created_count += 1

        self.stdout.write(
            self.style.SUCCESS(f'Seed complete: {created_count} new employee(s) added.')
        )

        if options['demo_user']:
            User = get_user_model()
            if not User.objects.filter(email='hr@example.com').exists():
                User.objects.create_user(
                    email='hr@example.com',
                    password='DemoPass123!',
                    full_name='Demo HR Manager',
                    role=User.Role.HR_MANAGER,
                )
                self.stdout.write(
                    self.style.SUCCESS('Created demo user: hr@example.com / DemoPass123!')
                )
