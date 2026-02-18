from django.db import models
from django.core.exceptions import ValidationError
import uuid
from django.utils import timezone
from django.contrib.auth.models import User

def validate_svrec_email(value):
    if not value.endswith("@svrec.ac.in"):
        raise ValidationError("Only @svrec.ac.in email addresses are allowed.")


class Login(models.Model):
    ROLE_CHOICES = [
        ('faculty', 'Faculty'),
        ('hod', 'HOD'),
        ('admin', 'Admin'),
        ('security', 'Security'),
        ('principal','Principal'),
        ('office','Office'),
        ('clerk','Clerk'),
    ]

    empid = models.CharField(max_length=10, unique=True)
    empname = models.CharField(max_length=100)
    department = models.CharField(max_length=100)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    password = models.CharField(max_length=128)
    email = models.EmailField(unique=True, validators=[validate_svrec_email])
    otp = models.CharField(max_length=6, blank=True, null=True)
    otp_created_at = models.DateTimeField(null=True, blank=True)
    mobile = models.CharField(max_length=10, default='', blank=True)


    class Meta:
        db_table = "login"

    def __str__(self):
        return f"{self.empname} ({self.empid})"


class EmailOTP(models.Model):
    email = models.EmailField(unique=True)
    otp = models.CharField(max_length=6)
    created_at = models.DateTimeField(auto_now_add=True)
    is_verified = models.BooleanField(default=False)
    
    class Meta:
        db_table = 'email_otp'
    
    def is_expired(self):
        # OTP expires after 5 minutes
        return (timezone.now() - self.created_at).seconds > 300
    
    def __str__(self):
        return f"{self.email} - {self.otp}"
class Department(models.Model):
    dept_id = models.CharField(max_length=2, unique=True, primary_key=True)
    full_name = models.CharField(max_length=100)
    short_name = models.CharField(max_length=20, unique=True)

    def __str__(self):
        return self.full_name
class Role(models.Model):
    role_name = models.CharField(max_length=50, unique=True)

    def __str__(self):
        return self.role_name
# models.py



# Add this to your models.py
class GatePassRequest(models.Model):
    STATUS_CHOICES = [
        ('pending_hod', 'Pending HOD Approval'),
        ('pending_principal', 'Pending Principal Approval'),
        ('approved', 'Approved'),  # Approved by Principal - shows in security
        ('rejected', 'Rejected'),
        ('cancelled', 'Cancelled'),
        ('active', 'Active'),      # After security scans OUT
        ('completed', 'Completed'), # After security scans IN
        ('expired', 'Expired'),     # Timer expired
    ]
    
    # Basic info
    employee_name = models.CharField(max_length=200)
    employee_id = models.CharField(max_length=100)
    department = models.CharField(max_length=100)
    purpose = models.TextField()
    date = models.DateField()
    out_time = models.TimeField()  # Expected out time from faculty
    in_time = models.TimeField() 
    qr_code = models.CharField(max_length=100, null=True, blank=True)
    otp_code = models.CharField(max_length=4, null=True, blank=True)
    
    # Security tracking fields
    out_time_recorded = models.TimeField(null=True, blank=True)
    in_time_recorded = models.TimeField(null=True, blank=True)# Expected in time from faculty
    
    # Approval workflow fields
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='pending_hod')
    
    # Who submitted this (from your Login model)
    submitted_by = models.ForeignKey(Login, on_delete=models.SET_NULL, null=True, blank=True, related_name='submitted_requests')
    
    # HOD approval info
    hod_approved = models.BooleanField(default=False)
    hod_approval_date = models.DateTimeField(null=True, blank=True)
    hod_rejection_reason = models.TextField(blank=True, null=True)
    hod_rejection_date = models.DateTimeField(null=True, blank=True)
    approved_by_hod = models.ForeignKey(Login, on_delete=models.SET_NULL, null=True, blank=True, related_name='hod_approved_requests')
    
    # Principal approval info
    principal_approved = models.BooleanField(default=False)
    principal_approval_date = models.DateTimeField(null=True, blank=True)
    principal_rejection_reason = models.TextField(blank=True, null=True)
    approved_by_principal = models.ForeignKey(Login, on_delete=models.SET_NULL, null=True, blank=True, related_name='principal_approved_requests')
    
    # ===== NEW FIELDS FOR SECURITY =====
    
    # QR Code and OTP (generated when Principal approves)
    qr_code = models.CharField(max_length=100, unique=True, null=True, blank=True)
    otp_code = models.CharField(max_length=4, null=True, blank=True)
    
    # Security tracking fields
    out_time_recorded = models.TimeField(null=True, blank=True)  # When security scans OUT
    in_time_recorded = models.TimeField(null=True, blank=True)   # When security scans IN
    
    # Timer tracking
    timer_started_at = models.DateTimeField(null=True, blank=True)  # When security scanned OUT
    timer_expires_at = models.DateTimeField(null=True, blank=True)  # When timer should expire
    
    # Security who handled the pass
    scanned_out_by = models.ForeignKey(Login, on_delete=models.SET_NULL, null=True, blank=True, related_name='scanned_out_passes')
    scanned_in_by = models.ForeignKey(Login, on_delete=models.SET_NULL, null=True, blank=True, related_name='scanned_in_passes')
    
    # ===== END NEW FIELDS =====
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"{self.employee_name} - {self.date} - {self.status}"
    
    def save(self, *args, **kwargs):
        # Auto-set timer expiration when timer is started
        if self.timer_started_at and not self.timer_expires_at:
            # Set expiration to 1 hour after timer started
            from django.utils import timezone
            import datetime
            self.timer_expires_at = self.timer_started_at + datetime.timedelta(hours=1)
        super().save(*args, **kwargs)
    
    @property
    def time_remaining_minutes(self):
        """Calculate remaining time in minutes"""
        if not self.timer_expires_at:
            return None
        from django.utils import timezone
        now = timezone.now()
        if now >= self.timer_expires_at:
            return 0
        delta = self.timer_expires_at - now
        return int(delta.total_seconds() / 60)
    
    @property
    def is_timer_expired(self):
        """Check if timer has expired"""
        if not self.timer_expires_at:
            return False
        from django.utils import timezone
        return timezone.now() >= self.timer_expires_at
    
class Notification(models.Model):
    NOTIFICATION_TYPES = [
        ('new_request', 'New Gate Pass Request'),
        ('hod_approval', 'HOD Approval Required'),
        ('principal_approval', 'Principal Approval Required'),
        ('approved', 'Request Approved'),
        ('rejected', 'Request Rejected'),
        ('status_update', 'Status Update'),
    ]
    
    # Link to user who should receive this notification
    user = models.ForeignKey(Login, on_delete=models.CASCADE, related_name='notifications')
    
    # Link to the gate pass request
    gate_pass_request = models.ForeignKey(GatePassRequest, on_delete=models.CASCADE, related_name='notifications')
    
    # Notification details
    notification_type = models.CharField(max_length=50, choices=NOTIFICATION_TYPES)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.user.empname} - {self.notification_type} - {self.message[:50]}"