import random
import os
import logging
from django.core.mail import EmailMultiAlternatives, send_mail
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.conf import settings
from email.mime.image import MIMEImage
from .models import Login, EmailOTP
from django.utils import timezone
from datetime import timedelta
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
import json
from .models import Department
from .models import Role 
from rest_framework import viewsets, status
from rest_framework.decorators import action
from .models import GatePassRequest
from django.contrib.auth.models import User
from django.views.decorators.http import require_http_methods
from .models import GatePassRequest
import traceback
from .models import Notification
from datetime import timedelta, datetime, time
from django.shortcuts import get_object_or_404
import re
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET
from django.db import transaction
from collections import defaultdict
from django.contrib.auth.decorators import login_required

# Set up logging
logger = logging.getLogger(__name__)


@api_view(['POST'])
def send_otp(request):
    """Send OTP to user's email"""
    print("=" * 50)
    print("📨 SEND OTP VIEW CALLED")
    print(f"Request data: {request.data}")
    
    empid = request.data.get('empid')
    source = request.data.get('source', 'unknown')
    
    print(f"EmpID: {empid}, Source: {source}")
    
    if not empid:
        print("❌ No empid provided")
        return Response({"status": False, "message": "Employee ID required"})
    
    try:
        user = Login.objects.get(empid=empid)
        print(f"✅ User found: {user.empname}, Email: {user.email}")
        
        # Generate and send OTP
        email_sent, otp = generate_and_send_otp(user, source)
        
        print(f"Email sent: {email_sent}, OTP: {otp}")
        
        if not email_sent:
            print("❌ Failed to send email")
            return Response({
                "status": False,
                "message": "Failed to send OTP email. Please check email configuration."
            })
        
        print("✅ OTP sent successfully")
        return Response({
            "status": True,
            "message": "OTP sent successfully",
            "email": user.email,
            "empname": user.empname
        })
        
    except Login.DoesNotExist:
        print(f"❌ User not found with empid: {empid}")
        return Response({
            "status": False,
            "message": "Employee not found"
        })
    except Exception as e:
        print(f"❌ Unexpected error: {str(e)}")
        return Response({
            "status": False,
            "message": f"Server error: {str(e)}"
        })
# Email OTP Views
@api_view(['POST'])
def send_email_otp(request):
    """Send OTP for email verification"""
    try:
        print(f"\n=== SEND EMAIL OTP CALLED ===")
        
        email = request.data.get('email', '').strip().lower()
        print(f"Email received: {email}")
        
        if not email:
            return Response({"success": False, "message": "Email is required"}, status=400)
        
        # Validate email format
        if not email.endswith("@svrec.ac.in"):
            return Response({"success": False, "message": "Only @svrec.ac.in email addresses are allowed"}, status=400)
        
        import re
        email_regex = r'^[a-zA-Z0-9._%+-]+@svrec\.ac\.in$'
        if not re.match(email_regex, email):
            return Response({"success": False, "message": "Invalid email format. Use format like: username@svrec.ac.in"}, status=400)
        
        # Check if email already registered
        from .models import Login, EmailOTP
        if Login.objects.filter(email=email).exists():
            return Response({"success": False, "message": "Email already registered"}, status=400)
        
        # Generate 6-digit OTP
        import random
        otp = str(random.randint(100000, 999999))
        print(f"Generated OTP: {otp}")
        
        # Delete any existing OTP for this email
        EmailOTP.objects.filter(email=email).delete()
        
        # Create new OTP record
        EmailOTP.objects.create(
            email=email,
            otp=otp
        )
        
        # Send email with OTP
        try:
            from django.core.mail import send_mail
            from django.conf import settings
            from django.template.loader import render_to_string
            from django.utils.html import strip_tags
            
            subject = "Email Verification OTP - SVR Engineering College Gate Pass System"
            
            # Create HTML email content
            html_message = f"""
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
                    .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
                    .header {{ background-color: #0047AB; color: white; padding: 20px; text-align: center; }}
                    .content {{ padding: 30px; background-color: #f9f9f9; }}
                    .otp-box {{ 
                        background-color: #0047AB; 
                        color: white; 
                        padding: 15px; 
                        font-size: 24px; 
                        font-weight: bold; 
                        text-align: center; 
                        margin: 20px 0;
                        border-radius: 5px;
                        letter-spacing: 5px;
                    }}
                    .footer {{ 
                        margin-top: 30px; 
                        padding-top: 20px; 
                        border-top: 1px solid #ddd; 
                        font-size: 12px; 
                        color: #666;
                    }}
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h2>SVR Engineering College</h2>
                        <h3>Gate Pass System</h3>
                    </div>
                    <div class="content">
                        <h3>Hello,</h3>
                        <p>Your email verification OTP for the Gate Pass System is:</p>
                        
                        <div class="otp-box">{otp}</div>
                        
                        <p>This OTP is valid for <strong>5 minutes</strong>.</p>
                        <p>If you did not request this OTP, please ignore this email.</p>
                        
                        <p>Best regards,<br>
                        SVR Engineering College Administration</p>
                    </div>
                    <div class="footer">
                        <p>This is an automated email. Please do not reply to this message.</p>
                        <p>© {timezone.now().year} SVR Engineering College. All rights reserved.</p>
                    </div>
                </div>
            </body>
            </html>
            """
            
            # Plain text version for email clients that don't support HTML
            plain_message = f"""
            Hello,
            
            Your email verification OTP for the SVR Engineering College Gate Pass System is: {otp}
            
            This OTP is valid for 5 minutes.
            
            If you did not request this OTP, please ignore this email.
            
            Best regards,
            SVR Engineering College Administration
            """
            
            print(f"Attempting to send email to: {email}")
            print(f"Using email backend: {settings.EMAIL_BACKEND}")
            print(f"From email: {settings.DEFAULT_FROM_EMAIL}")
            
            # Send email
            send_mail(
                subject=subject,
                message=plain_message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[email],
                html_message=html_message,  # Optional HTML content
                fail_silently=False,
            )
            
            print(f"✅ Email sent successfully to: {email}")
            
            return Response({
                "success": True,
                "message": "OTP sent to your email successfully"
            })
            
        except Exception as mail_error:
            print(f"❌ Email sending failed: {str(mail_error)}")
            import traceback
            traceback.print_exc()
            
            # Even if email fails, OTP is still generated and stored
            # You can decide whether to return success or failure
            return Response({
                "success": True,
                "message": f"OTP generated: {otp} (Email service issue - check console)"
            })
        
    except Exception as e:
        print(f"\n=== UNEXPECTED ERROR ===")
        print(f"Error: {str(e)}")
        import traceback
        traceback.print_exc()
        print("="*60)
        
        return Response({
            "success": False,
            "message": f"Server error: {str(e)}"
        }, status=500)



@api_view(['POST'])
def verify_email_otp(request):
    """Verify OTP for email verification"""
    email = request.data.get('email', '').strip().lower()
    otp = request.data.get('otp', '').strip()
    
    if not email or not otp:
        return Response({"success": False, "message": "Email and OTP required"})
    
    print(f"Verifying OTP for {email}, OTP provided: {otp}")
    
    try:
        # Get OTP record from database
        otp_record = EmailOTP.objects.get(email=email)
        
        print(f"Found OTP record: {otp_record.otp}, Created: {otp_record.created_at}")
        
        # Check if OTP is expired
        if otp_record.is_expired():
            otp_record.delete()
            print(f"OTP expired for {email}")
            return Response({"success": False, "message": "OTP expired"})
        
        # Verify OTP
        if otp_record.otp == otp:
            # Mark as verified
            otp_record.is_verified = True
            otp_record.save()
            print(f"OTP verified for {email}")
            return Response({"success": True, "message": "Email verified successfully"})
        else:
            print(f"Invalid OTP for {email}")
            return Response({"success": False, "message": "Invalid OTP"})
            
    except EmailOTP.DoesNotExist:
        print(f"No OTP found for {email}")
        return Response({"success": False, "message": "OTP expired or not found"})
    except Exception as e:
        print(f"Error verifying OTP: {e}")
        return Response({"success": False, "message": "Error verifying OTP"})


@api_view(['POST'])
def create_user(request):
    """Create new user after email verification"""
    data = request.data
    
    # Required fields
    required_fields = ['empid', 'name', 'department', 'mobile', 'email', 'role']
    for field in required_fields:
        if field not in data or not data[field]:
            return Response({"success": False, "message": f"{field} is required"})
    
    # Check email format
    email = data['email'].strip().lower()
    if not email.endswith("@svrec.ac.in"):
        return Response({"success": False, "message": "Only @svrec.ac.in email addresses are allowed"})
    
    try:
        # Check if email is verified in database
        otp_record = EmailOTP.objects.get(email=email, is_verified=True)
        
        # Verify OTP is not expired
        if otp_record.is_expired():
            otp_record.delete()
            return Response({"success": False, "message": "OTP expired. Please verify email again."})
        
    except EmailOTP.DoesNotExist:
        return Response({"success": False, "message": "Email not verified"})
    
    # Check if empid already exists
    if Login.objects.filter(empid=data['empid']).exists():
        return Response({"success": False, "message": "Employee ID already exists"})
    
    # Check if email already exists
    if Login.objects.filter(email=email).exists():
        return Response({"success": False, "message": "Email already registered"})
    
    # Validate role
    valid_roles = ['faculty', 'hod', 'admin', 'security', 'principal', 'office', 'clerk']
    role = data['role'].lower().strip()
    if role not in valid_roles:
        return Response({"success": False, "message": f"Invalid role. Must be one of: {', '.join(valid_roles)}"})
    
    # Validate mobile number
    mobile = data['mobile'].strip()
    if not mobile.isdigit() or len(mobile) != 10:
        return Response({"success": False, "message": "Mobile number must be 10 digits"})
    
    try:
        # Create new user
        user = Login.objects.create(
            empid=data['empid'].strip(),
            empname=data['name'].strip(),
            department=data['department'].strip(),
            role=role,
            password=data['empid'].strip(),  # Default password is empid
            email=email,
            mobile=mobile,
            otp=None
        )
        
        print(f"User created: {user.empid} - {user.empname}")
        
        # Delete OTP record after successful user creation
        EmailOTP.objects.filter(email=email).delete()
        
        return Response({
            "success": True,
            "message": "User created successfully",
            "user": {
                "empid": user.empid,
                "name": user.empname,
                "department": user.department,
                "role": user.role,
                "email": user.email,
                "mobile": user.mobile
            }
        })
        
    except Exception as e:
        print(f"Error creating user: {e}")
        return Response({"success": False, "message": f"Failed to create user: {str(e)}"})


@api_view(['GET'])
def search_user_by_empid(request, empid):
    """Search user by Employee ID"""
    try:
        user = Login.objects.filter(empid=empid).first()
        
        if not user:
            return Response({
                "success": False,
                "message": "No user found with this Employee ID"
            })
        
        return Response({
            "success": True,
            "message": "User found",
            "user": {
                "empid": user.empid,
                "name": user.empname,
                "department": user.department,
                "email": user.email,
                "mobile": user.mobile or "",
                "role": user.role
            }
        })
        
    except Exception as e:
        print(f"Error searching user: {e}")
        return Response({
            "success": False,
            "message": "Error searching user"
        })


@api_view(['POST'])
def update_user(request):
    """Update user details"""
    try:
        data = request.data
        empid = data.get('empid')
        
        if not empid:
            return Response({"success": False, "message": "Employee ID required"})
        
        user = Login.objects.filter(empid=empid).first()
        if not user:
            return Response({"success": False, "message": "User not found"})
        
        # Update fields if provided
        if 'name' in data:
            user.empname = data['name'].strip()
        if 'department' in data:
            user.department = data['department'].strip()
        if 'mobile' in data:
            user.mobile = data['mobile'].strip()
        if 'email' in data:
            user.email = data['email'].strip().lower()
        if 'role' in data:
            user.role = data['role'].strip().lower()
        
        user.save()
        
        return Response({
            "success": True,
            "message": "User updated successfully",
            "user": {
                "empid": user.empid,
                "name": user.empname,
                "department": user.department,
                "email": user.email,
                "mobile": user.mobile,
                "role": user.role
            }
        })
        
    except Exception as e:
        print(f"Error updating user: {e}")
        return Response({"success": False, "message": f"Failed to update user: {str(e)}"})


@api_view(['POST'])
def delete_user(request):
    """Delete user by Employee ID"""
    try:
        empid = request.data.get('empid')
        
        if not empid:
            return Response({"success": False, "message": "Employee ID required"})
        
        user = Login.objects.filter(empid=empid).first()
        if not user:
            return Response({"success": False, "message": "User not found"})
        
        user.delete()
        
        return Response({
            "success": True,
            "message": f"User {empid} deleted successfully"
        })
        
    except Exception as e:
        print(f"Error deleting user: {e}")
        return Response({"success": False, "message": f"Failed to delete user: {str(e)}"})


@api_view(['GET'])
def get_all_users(request):
    """Get all users"""
    try:
        users = Login.objects.all().order_by('empid')
        user_list = []
        
        for user in users:
            user_list.append({
                "empid": user.empid,
                "empname": user.empname,
                "name": user.empname,
                "department": user.department,
                "email": user.email,
                "mobile": user.mobile or "",
                "role": user.role,
                "has_default_password": user.password == user.empid
            })
        
        return Response({
            "success": True,
            "message": f"Found {len(user_list)} users",
            "users": user_list,
            "count": len(user_list)
        })
        
    except Exception as e:
        print(f"Error getting all users: {e}")
        return Response({
            "success": False,
            "message": "Error retrieving users"
        })


@api_view(['GET'])
def health_check(request):
    """Health check endpoint"""
    return Response({
        "status": "healthy",
        "timestamp": timezone.now().isoformat(),
        "service": "Gate Pass API"
    })

# views.py


@csrf_exempt
def add_department(request):
    """
    Simple view to add a department
    """
    if request.method != 'POST':
        return JsonResponse({
            'success': False,
            'message': 'Only POST method is allowed'
        }, status=405)
    
    try:
        # Parse the JSON data
        data = json.loads(request.body)
        
        # Get data from request
        dept_id = data.get('departmentId', '').strip()  # Changed variable name
        full_name = data.get('departmentFullName', '').strip()
        short_name = data.get('departmentShortName', '').strip().upper()
        
        # Validate required fields
        if not dept_id:
            return JsonResponse({
                'success': False,
                'message': 'Department ID is required'
            }, status=400)
        
        # Validate dept_id is exactly 2 digits
        if not dept_id.isdigit() or len(dept_id) != 2:
            return JsonResponse({
                'success': False,
                'message': 'Department ID must be exactly 2 digits (e.g., 01, 02, 10)'
            }, status=400)
        
        if not full_name:
            return JsonResponse({
                'success': False,
                'message': 'Department Full Name is required'
            }, status=400)
        
        if not short_name:
            return JsonResponse({
                'success': False,
                'message': 'Department Short Name is required'
            }, status=400)
        
        # Validate short name (exactly 3 capital letters)
        if len(short_name) != 3 or not short_name.isalpha() or not short_name.isupper():
            return JsonResponse({
                'success': False,
                'message': 'Short name must be exactly 3 capital letters'
            }, status=400)
        
        # Check if department ID already exists
        if Department.objects.filter(dept_id=dept_id).exists():  # Changed field name
            return JsonResponse({
                'success': False,
                'message': f'Department ID "{dept_id}" already exists'
            }, status=400)
        
        # Check if short_name already exists
        if Department.objects.filter(short_name=short_name).exists():
            return JsonResponse({
                'success': False,
                'message': f'Department short name "{short_name}" already exists'
            }, status=400)
        
        # Check if full_name already exists
        if Department.objects.filter(full_name=full_name).exists():
            return JsonResponse({
                'success': False,
                'message': f'Department "{full_name}" already exists'
            }, status=400)
        
        # Create and save the department
        department = Department(
            dept_id=dept_id,        # Store as string '01'
            full_name=full_name,
            short_name=short_name
        )
        department.save()
        
        # Return success response
        return JsonResponse({
            'success': True,
            'message': 'Department added successfully',
            'data': {
                'dept_id': department.dept_id,  # Will be '01'
                'department_full_name': department.full_name,
                'department_short_name': department.short_name
            }
        }, status=201)
        
    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'message': 'Invalid JSON data'
        }, status=400)
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'message': f'Server error: {str(e)}'
        }, status=500)


def get_departments(request):
    """
    Get all departments for dropdown
    """
    try:
        print("DEBUG: Starting get_departments function")
        
        # Get all departments
        departments = Department.objects.all().order_by('full_name')
        print(f"DEBUG: Found {departments.count()} departments")
        
        departments_list = []
        for dept in departments:
            print(f"DEBUG: Department: dept_id={dept.dept_id}, full_name={dept.full_name}, short_name={dept.short_name}")
            
            departments_list.append({
                'id': dept.dept_id,  # Use dept_id instead of id
                'dept_id': dept.dept_id,
                'full_name': dept.full_name,
                'short_name': dept.short_name
            })
        
        print(f"DEBUG: Returning {len(departments_list)} departments")
        
        return JsonResponse({
            'success': True,
            'departments': departments_list
        })
        
    except Exception as e:
        print(f"ERROR in get_departments: {str(e)}")
        import traceback
        traceback.print_exc()
        return JsonResponse({
            'success': False,
            'message': f'Error fetching departments: {str(e)}'
        }, status=500)
# views.py

def get_roles(request):
    """
    Get all roles for dropdown
    """
    try:
        roles = Role.objects.all().order_by('role_name')  # Changed from 'name' to 'role_name'
        roles_list = [
            {
                'id': role.id,
                'name': role.role_name,  # Changed from role.name to role.role_name
                'description': role.description if hasattr(role, 'description') else ''
            }
            for role in roles
        ]
        
        return JsonResponse({
            'success': True,
            'roles': roles_list
        })
    except Exception as e:
        print(f"Error in get_roles: {str(e)}")  # Added print for debugging
        return JsonResponse({
            'success': False,
            'message': f'Error fetching roles: {str(e)}'
        }, status=500)
        
        
@api_view(['GET'])
def get_users_by_department(request):
    """Get users filtered by department"""
    try:
        department = request.GET.get('department', '').strip()
        print(f"\n=== GET USERS BY DEPARTMENT CALLED ===")
        print(f"Department parameter: '{department}'")
        
        # If department is 'all' or empty, get all users
        if not department or department.lower() == 'all':
            users = Login.objects.all().order_by('empid')
            print("Getting ALL users")
        else:
            users = Login.objects.filter(department=department).order_by('empid')
            print(f"Filtering by department: {department}")
        
        print(f"Found {users.count()} users")
        
        users_list = []
        for user in users:
            users_list.append({
                "empid": user.empid,
                "empname": user.empname,
                "name": user.empname,
                "department": user.department,
                "mobile": user.mobile,
                "email": user.email,
                "role": user.role,
                
            })
        
        print(f"Returning {len(users_list)} users")
        
        return Response({
            "success": True,
            "users": users_list,
            "count": len(users_list),
            "department": department if department and department.lower() != 'all' else 'all'
        })
        
    except Exception as e:
        print(f"Error getting users by department: {e}")
        import traceback
        traceback.print_exc()
        return Response({
            "success": False,
            "message": f"Error getting users: {str(e)}"
        })
@api_view(['GET'])
def all_users(request):
    """Get all users from the database"""
    try:
        print(f"\n=== ALL USERS CALLED ===")
        
        # Get all users from Login table
        users = Login.objects.all().order_by('empid')
        print(f"Found {users.count()} total users")
        
        users_list = []
        for user in users:
            user_data = {
                "empid": user.empid,
                "empname": user.empname,
                "name": user.empname,
                "department": user.department,
                "mobile": user.mobile,
                "email": user.email,
                "role": user.role,
            }
            
            # Only include has_default_password if the field exists
            if hasattr(user, 'has_default_password'):
                user_data["has_default_password"] = user.has_default_password
            else:
                user_data["has_default_password"] = False  # Default value
            
            # FIX: Append the user_data to the list
            users_list.append(user_data)  # ADD THIS LINE
        
        print(f"Returning {len(users_list)} users")
        
        return Response({
            "success": True,
            "users": users_list,
            "count": len(users_list)
        })
        
    except Exception as e:
        print(f"Error getting all users: {e}")
        import traceback
        traceback.print_exc()
        return Response({
            "success": False,
            "message": f"Error getting users: {str(e)}"
        })
# Complete views.py with all department views


# ========== DEPARTMENT VIEWS ==========

@api_view(['GET'])
def get_departments(request):
    """Get all departments"""
    try:
        print(f"\n=== GET DEPARTMENTS CALLED ===")
        
        departments = Department.objects.all().order_by('full_name')
        print(f"Found {departments.count()} departments")
        
        departments_list = []
        for dept in departments:
            departments_list.append({
                "dept_id": dept.dept_id,
                "full_name": dept.full_name,
                "short_name": dept.short_name
            })
        
        print(f"Returning {len(departments_list)} departments")
        
        return Response({
            "success": True,
            "departments": departments_list,
            "count": len(departments_list)
        })
        
    except Exception as e:
        print(f"Error getting departments: {e}")
        import traceback
        traceback.print_exc()
        return Response({
            "success": False,
            "message": f"Error getting departments: {str(e)}"
        })

@api_view(['POST'])
def add_department(request):
    """Add a new department"""
    try:
        print(f"\n=== ADD DEPARTMENT CALLED ===")
        print(f"Request data: {request.data}")
        
        dept_id = request.data.get('dept_id', '').strip()
        full_name = request.data.get('full_name', '').strip()
        short_name = request.data.get('short_name', '').strip()
        
        # Validation
        if not dept_id:
            return Response({
                "success": False,
                "message": "Department ID is required"
            })
        
        if not full_name:
            return Response({
                "success": False,
                "message": "Department full name is required"
            })
        
        if not short_name:
            return Response({
                "success": False,
                "message": "Department short name is required"
            })
        
        # Check if department ID already exists
        if Department.objects.filter(dept_id=dept_id).exists():
            return Response({
                "success": False,
                "message": f"Department ID '{dept_id}' already exists"
            })
        
        # Check if short name already exists
        if Department.objects.filter(short_name__iexact=short_name).exists():
            return Response({
                "success": False,
                "message": f"Department short name '{short_name}' already exists"
            })
        
        # Create new department
        department = Department.objects.create(
            dept_id=dept_id,
            full_name=full_name,
            short_name=short_name.upper()
        )
        
        print(f"Department created: {dept_id} - {full_name} ({short_name})")
        
        return Response({
            "success": True,
            "message": "Department added successfully",
            "department": {
                "dept_id": department.dept_id,
                "full_name": department.full_name,
                "short_name": department.short_name
            }
        })
        
    except Exception as e:
        print(f"Error adding department: {e}")
        import traceback
        traceback.print_exc()
        return Response({
            "success": False,
            "message": f"Error adding department: {str(e)}"
        })

@api_view(['POST'])
def update_department(request):
    """Update an existing department"""
    try:
        print(f"\n=== UPDATE DEPARTMENT CALLED ===")
        
        # Extract data directly
        dept_id = request.data.get('dept_id', '').strip()
        full_name = request.data.get('full_name', '').strip()
        short_name = request.data.get('short_name', '').strip()
        
        print(f"Received data - ID: '{dept_id}', Name: '{full_name}', Short: '{short_name}'")
        
        # Validation
        if not dept_id:
            print("ERROR: Department ID is required")
            return Response({
                "success": False,
                "message": "Department ID is required"
            })
        
        if not full_name:
            print("ERROR: Department full name is required")
            return Response({
                "success": False,
                "message": "Department full name is required"
            })
        
        if not short_name:
            print("ERROR: Department short name is required")
            return Response({
                "success": False,
                "message": "Department short name is required"
            })
        
        # Check if department exists
        try:
            department = Department.objects.get(dept_id=dept_id)
            print(f"Found department: {department.dept_id} - {department.full_name} ({department.short_name})")
        except Department.DoesNotExist:
            print(f"ERROR: Department with ID '{dept_id}' not found")
            return Response({
                "success": False,
                "message": f"Department with ID '{dept_id}' not found"
            })
        
        # Check if short name is being changed and if it already exists
        if short_name.upper() != department.short_name:
            existing = Department.objects.filter(short_name__iexact=short_name).exclude(dept_id=dept_id)
            if existing.exists():
                return Response({
                    "success": False,
                    "message": f"Department short name '{short_name}' already exists"
                })
        
        # Update department
        old_name = department.full_name
        old_short = department.short_name
        
        department.full_name = full_name
        department.short_name = short_name.upper()
        
        try:
            department.save()
            print(f"✓ Department saved successfully")
        except Exception as e:
            print(f"✗ Error saving department: {e}")
            return Response({
                "success": False,
                "message": f"Error saving department: {str(e)}"
            })
        
        return Response({
            "success": True,
            "message": "Department updated successfully",
            "department": {
                "dept_id": department.dept_id,
                "full_name": department.full_name,
                "short_name": department.short_name
            }
        })
        
    except Exception as e:
        print(f"Unhandled error in update_department: {str(e)}")
        import traceback
        traceback.print_exc()
        return Response({
            "success": False,
            "message": f"Error updating department: {str(e)}"
        })
@api_view(['POST'])
def delete_department(request):
    """Delete a department"""
    try:
        print(f"\n=== DELETE DEPARTMENT CALLED ===")
        print(f"Request data: {request.data}")
        
        dept_id = request.data.get('dept_id', '').strip()
        
        if not dept_id:
            return Response({
                "success": False,
                "message": "Department ID is required"
            })
        
        # Get the department
        department = get_object_or_404(Department, dept_id=dept_id)
        
        # Optional: Check if department has associated users
        # Uncomment this if you want to prevent deletion when there are users
        # if Login.objects.filter(department=department.short_name).exists():
        #     return Response({
        #         "success": False,
        #         "message": f"Cannot delete department '{department.full_name}' because it has associated users"
        #     })
        
        # Store info for logging
        dept_name = department.full_name
        dept_short = department.short_name
        
        # Delete the department
        department.delete()
        
        print(f"Department deleted: {dept_id} - {dept_name} ({dept_short})")
        
        return Response({
            "success": True,
            "message": f"Department '{dept_name}' deleted successfully"
        })
        
    except Exception as e:
        print(f"Error deleting department: {e}")
        import traceback
        traceback.print_exc()
        return Response({
            "success": False,
            "message": f"Error deleting department: {str(e)}"
        })

# ========== OTHER VIEWS (your existing views) ==========

@api_view(['GET'])
def all_users(request):
    """Get all users from the database"""
    try:
        print(f"\n=== ALL USERS CALLED ===")
        
        # Get all users from Login table
        users = Login.objects.all().order_by('empid')
        print(f"Found {users.count()} total users")
        
        users_list = []
        for user in users:
            user_data = {
                "empid": user.empid,
                "empname": user.empname,
                "name": user.empname,
                "department": user.department,
                "mobile": user.mobile,
                "email": user.email,
                "role": user.role,
            }
            
            # Only include has_default_password if the field exists
            if hasattr(user, 'has_default_password'):
                user_data["has_default_password"] = user.has_default_password
            else:
                user_data["has_default_password"] = False  # Default value
            
            users_list.append(user_data)
        
        print(f"Returning {len(users_list)} users")
        
        return Response({
            "success": True,
            "users": users_list,
            "count": len(users_list)
        })
        
    except Exception as e:
        print(f"Error getting all users: {e}")
        import traceback
        traceback.print_exc()
        return Response({
            "success": False,
            "message": f"Error getting users: {str(e)}"
        })

@api_view(['GET'])
def get_users_by_department(request):
    """Get users filtered by department"""
    try:
        department = request.GET.get('department', '').strip()
        print(f"\n=== GET USERS BY DEPARTMENT CALLED ===")
        print(f"Department parameter: '{department}'")
        
        # If department is 'all' or empty, get all users
        if not department or department.lower() == 'all':
            users = Login.objects.all().order_by('empid')
            print("Getting ALL users")
        else:
            users = Login.objects.filter(department=department).order_by('empid')
            print(f"Filtering by department: {department}")
        
        print(f"Found {users.count()} users")
        
        users_list = []
        for user in users:
            users_list.append({
                "empid": user.empid,
                "empname": user.empname,
                "name": user.empname,
                "department": user.department,
                "mobile": user.mobile,
                "email": user.email,
                "role": user.role,
            })
        
        print(f"Returning {len(users_list)} users")
        
        return Response({
            "success": True,
            "users": users_list,
            "count": len(users_list),
            "department": department if department and department.lower() != 'all' else 'all'
        })
        
    except Exception as e:
        print(f"Error getting users by department: {e}")
        import traceback
        traceback.print_exc()
        return Response({
            "success": False,
            "message": f"Error getting users: {str(e)}"
        })


# ========== GATE PASS REQUEST VIEWS ==========

@csrf_exempt
def get_gatepass_requests(request):
    try:
        # Get all gate pass requests, ordered by newest first
        gatepasses = GatePassRequest.objects.all().order_by('-created_at')
        
        # Convert to list of dictionaries
        gatepass_list = []
        for gatepass in gatepasses:
            gatepass_list.append({
                'id': gatepass.id,
                'employee_name': gatepass.employee_name,
                'employee_id': gatepass.employee_id,
                'department': gatepass.department,
                'date': gatepass.date.strftime('%Y-%m-%d'),
                'purpose': gatepass.purpose,
                'out_time': gatepass.out_time.strftime('%H:%M:%S'),
                'in_time': gatepass.in_time.strftime('%H:%M:%S'),
                'status': gatepass.status,
                'created_at': gatepass.created_at.strftime('%Y-%m-%d %H:%M:%S')
            })
        
        return JsonResponse({
            'success': True,
            'data': gatepass_list
        })
        
    except Exception as e:
        print(f"Error fetching gate passes: {str(e)}")
        traceback.print_exc()
        return JsonResponse({
            'success': False,
            'message': f'Error fetching gate passes: {str(e)}'
        }, status=400)

@csrf_exempt
def create_gatepass_request(request):
    """Create a new gate pass request"""
    try:
        data = json.loads(request.body)
        empid = data.get('empid')  # This should be the faculty's empid
        
        # Get the faculty user from Login model
        faculty_user = Login.objects.get(empid=empid)
        
        # Create the request with submitted_by as foreign key
        gatepass_request = GatePassRequest.objects.create(
            submitted_by=faculty_user,  # This is the foreign key
            employee_name=data.get('employee_name'),
            employee_id=data.get('employee_id'),
            department=data.get('department'),
            date=data.get('date'),
            purpose=data.get('purpose'),
            out_time=data.get('out_time'),
            in_time=data.get('in_time'),
            status='pending_hod',  # Start with HOD approval
            hod_approved=False,
            principal_approved=False
        )
        
        return JsonResponse({
            'success': True,
            'message': 'Request submitted successfully. Awaiting HOD approval.',
            'request_id': gatepass_request.id,
            'submitted_by_empid': faculty_user.empid
        })
        
    except Login.DoesNotExist:
        return JsonResponse({
            'success': False,
            'message': 'Faculty not found'
        })
    except Exception as e:
        print(f"Error: {str(e)}")
        traceback.print_exc()
        return JsonResponse({
            'success': False,
            'message': f'Error creating request: {str(e)}'
        })
@api_view(['GET'])
def get_hod_pending_approvals(request):
    """Get pending approvals for HOD - UPDATED to accept both parameter names"""
    # Accept both empid and hod_empid parameters
    empid = request.GET.get('empid') or request.GET.get('hod_empid')
    
    print(f"\n=== GET HOD PENDING APPROVALS CALLED ===")
    print(f"Received parameters: {dict(request.GET)}")
    print(f"Using empid: {empid}")
    
    if not empid:
        return Response({
            "success": False,
            "message": "Employee ID required"
        }, status=400)
    
    try:
        # Get HOD's department
        hod_user = Login.objects.get(empid=empid)
        hod_department = hod_user.department
        
        print(f"HOD found: {hod_user.empname}")
        print(f"HOD Department: {hod_department}")
        print(f"HOD Role: {hod_user.role}")
        
        # Get pending requests from HOD's department
        pending_requests = GatePassRequest.objects.filter(
            department=hod_department,
            status='pending_hod'
        ).order_by('-created_at')
        
        print(f"Found {pending_requests.count()} pending requests")
        
        requests_data = []
        for req in pending_requests:
            requests_data.append({
                'id': req.id,
                'requester_name': req.submitted_by.empname if req.submitted_by else "Unknown",
                'requester_empid': req.submitted_by.empid if req.submitted_by else "",
                'employee_name': req.employee_name,
                'employee_id': req.employee_id,
                'department': req.department,
                'date': req.date.strftime('%Y-%m-%d') if req.date else '',
                'purpose': req.purpose,
                'out_time': req.out_time.strftime('%H:%M') if req.out_time else '',
                'in_time': req.in_time.strftime('%H:%M') if req.in_time else '',
                'status': req.status,
                'created_at': req.created_at.strftime('%Y-%m-%d %H:%M:%S')
            })
        
        return Response({
            "success": True,
            "data": requests_data,
            "count": len(requests_data),
            "hod_info": {
                "name": hod_user.empname,
                "department": hod_department,
                "empid": hod_user.empid
            }
        })
        
    except Login.DoesNotExist:
        print(f"❌ HOD not found with empid: {empid}")
        return Response({
            "success": False,
            "message": "HOD not found"
        }, status=404)
    except Exception as e:
        print(f"❌ Error in get_hod_pending_approvals: {str(e)}")
        traceback.print_exc()
        return Response({
            "success": False,
            "message": str(e)
        }, status=500)

@api_view(['POST'])
def hod_approve_request(request):
    """HOD approves or rejects a request - FIXED VERSION"""
    try:
        data = request.data
        request_id = data.get('request_id')
        action = data.get('action')  # 'approve' or 'reject'
        reason = data.get('reason', '')
        hod_empid = data.get('hod_empid')
        
        print(f"HOD Action: request_id={request_id}, action={action}, hod_empid={hod_empid}")
        
        if not request_id or not action or not hod_empid:
            return Response({
                "success": False,
                "message": "Request ID, action, and HOD ID are required"
            }, status=400)
        
        # Get the gate pass request
        gatepass = GatePassRequest.objects.get(id=request_id)
        
        # Get HOD user
        hod_user = Login.objects.get(empid=hod_empid)
        
        # Verify HOD has permission (same department)
        if hod_user.department != gatepass.department:
            return Response({
                "success": False,
                "message": "You are not authorized to approve requests from this department"
            }, status=403)
        
        if action == 'approve':
            # HOD approves
            gatepass.status = 'pending_principal'
            gatepass.hod_approved = True
            gatepass.hod_approval_date = timezone.now()
            gatepass.approved_by_hod = hod_user
            gatepass.save()
            
            print(f"HOD approved request {request_id}")
            
            # Create notification for faculty
            if gatepass.submitted_by:
                Notification.objects.create(
                    user=gatepass.submitted_by,
                    gate_pass_request=gatepass,
                    notification_type='status_update',
                    message=f'Your gate pass request has been approved by HOD and forwarded to Principal'
                )
            
            # Create notification for Principal
            principal_users = Login.objects.filter(role='principal')
            for principal in principal_users:
                Notification.objects.create(
                    user=principal,
                    gate_pass_request=gatepass,
                    notification_type='hod_approved',
                    message=f'Gate pass request from {gatepass.employee_name} requires your approval'
                )
            
            return Response({
                "success": True,
                "message": "Request approved and forwarded to Principal",
                "new_status": gatepass.status
            })
            
        elif action == 'reject':
            # HOD rejects
            gatepass.status = 'rejected'
            gatepass.hod_rejection_reason = reason
            gatepass.save()
            
            print(f"HOD rejected request {request_id}")
            
            # Create notification for faculty
            if gatepass.submitted_by:
                Notification.objects.create(
                    user=gatepass.submitted_by,
                    gate_pass_request=gatepass,
                    notification_type='rejected',
                    message=f'Your gate pass request has been rejected by HOD. Reason: {reason}'
                )
            
            return Response({
                "success": True,
                "message": "Request rejected",
                "new_status": gatepass.status
            })
            
        else:
            return Response({
                "success": False,
                "message": "Invalid action. Use 'approve' or 'reject'"
            }, status=400)
            
    except GatePassRequest.DoesNotExist:
        return Response({
            "success": False,
            "message": "Gate pass request not found"
        }, status=404)
    except Login.DoesNotExist:
        return Response({
            "success": False,
            "message": "HOD not found"
        }, status=404)
    except Exception as e:
        print(f"Error in hod_approve_request: {e}")
        traceback.print_exc()
        return Response({
            "success": False,
            "message": str(e)
        }, status=500)

@api_view(['GET'])
def get_principal_pending_approvals(request):
    """Get Principal pending approvals"""
    try:
        # Get all requests pending principal approval
        pending_requests = GatePassRequest.objects.filter(
            status='pending_principal'
        ).order_by('-created_at')
        
        print(f"Found {pending_requests.count()} requests pending principal approval")
        
        requests_data = []
        for req in pending_requests:
            requests_data.append({
                'id': req.id,
                'requester_name': req.submitted_by.empname if req.submitted_by else "Unknown",
                'requester_empid': req.submitted_by.empid if req.submitted_by else "",
                'employee_name': req.employee_name,
                'employee_id': req.employee_id,
                'department': req.department,
                'date': req.date.strftime('%Y-%m-%d') if req.date else '',
                'purpose': req.purpose,
                'out_time': req.out_time.strftime('%H:%M') if req.out_time else '',
                'in_time': req.in_time.strftime('%H:%M') if req.in_time else '',
                'status': req.status,
                'hod_approved': req.hod_approved,
                'hod_approval_date': req.hod_approval_date.strftime('%Y-%m-%d %H:%M') if req.hod_approval_date else '',
                'approved_by_hod': req.approved_by_hod.empname if req.approved_by_hod else "",
                'created_at': req.created_at.strftime('%Y-%m-%d %H:%M:%S')
            })
        
        return Response({
            "success": True,
            "data": requests_data,
            "count": len(requests_data)
        })
        
    except Exception as e:
        print(f"Error in get_principal_pending_approvals: {str(e)}")
        traceback.print_exc()
        return Response({
            "success": False,
            "message": str(e)
        }, status=500)

import random
import uuid
from django.utils import timezone

@api_view(['POST'])
def principal_approve_request(request):
    """Principal approves or rejects a request"""
    try:
        data = request.data
        request_id = data.get('request_id')
        action = data.get('action')  # 'approve' or 'reject'
        reason = data.get('reason', '')
        principal_empid = data.get('principal_empid')
        
        print(f"Principal Action: request_id={request_id}, action={action}, principal_empid={principal_empid}")
        
        if not request_id or not action or not principal_empid:
            return Response({
                "success": False,
                "message": "Request ID, action, and Principal ID are required"
            }, status=400)
        
        gatepass = GatePassRequest.objects.get(id=request_id)
        principal_user = Login.objects.get(empid=principal_empid)
        
        if action == 'approve':
            # Generate QR code and OTP
            qr_code = str(uuid.uuid4())[:8].upper()  # 8-character unique code
            otp_code = str(random.randint(1000, 9999))  # 4-digit OTP
            
            gatepass.status = 'approved'  # This will make it appear in security dashboard
            gatepass.principal_approved = True
            gatepass.principal_approval_date = timezone.now()
            gatepass.approved_by_principal = principal_user
            
            # Save QR and OTP
            gatepass.qr_code = qr_code
            gatepass.otp_code = otp_code
            
            gatepass.save()
            
            print(f"✅ Principal approved request {request_id}")
            print(f"   QR Code: {qr_code}")
            print(f"   OTP Code: {otp_code}")
            
            # Create notification for faculty
            if gatepass.submitted_by:
                Notification.objects.create(
                    user=gatepass.submitted_by,
                    gate_pass_request=gatepass,
                    notification_type='approved',
                    message=f'Your gate pass request has been approved by Principal'
                )
            
            return Response({
                "success": True,
                "message": "Request approved successfully",
                "new_status": gatepass.status,
                "qr_code": qr_code,
                "otp_code": otp_code
            })
            
        elif action == 'reject':
            gatepass.status = 'rejected'
            gatepass.principal_rejection_reason = reason
            gatepass.save()
            
            print(f"❌ Principal rejected request {request_id}")
            
            # Create notification for faculty
            if gatepass.submitted_by:
                Notification.objects.create(
                    user=gatepass.submitted_by,
                    gate_pass_request=gatepass,
                    notification_type='rejected',
                    message=f'Your gate pass request has been rejected by Principal. Reason: {reason}'
                )
            
            return Response({
                "success": True,
                "message": "Request rejected",
                "new_status": gatepass.status
            })
            
        else:
            return Response({
                "success": False,
                "message": "Invalid action. Use 'approve' or 'reject'"
            }, status=400)
            
    except GatePassRequest.DoesNotExist:
        return Response({
            "success": False,
            "message": "Request not found"
        }, status=404)
    except Login.DoesNotExist:
        return Response({
            "success": False,
            "message": "Principal not found"
        }, status=404)
    except Exception as e:
        print(f"Error in principal_approve_request: {e}")
        traceback.print_exc()
        return Response({
            "success": False,
            "message": str(e)
        }, status=500)
        
        
@api_view(['GET'])
def get_faculty_requests(request):
    """Get faculty's own requests"""
    empid = request.GET.get('empid')
    
    if not empid:
        return Response({
            "success": False,
            "message": "Employee ID required"
        }, status=400)
    
    try:
        # Get all requests made by this faculty
        faculty_requests = GatePassRequest.objects.filter(
            submitted_by__empid=empid
        ).order_by('-created_at')
        
        print(f"Found {faculty_requests.count()} requests for faculty {empid}")
        
        requests_data = []
        for req in faculty_requests:
            requests_data.append({
                'id': req.id,
                'employee_name': req.employee_name,
                'employee_id': req.employee_id,
                'department': req.department,
                'date': req.date.strftime('%Y-%m-%d') if req.date else '',
                'purpose': req.purpose,
                'out_time': req.out_time.strftime('%H:%M') if req.out_time else '',
                'in_time': req.in_time.strftime('%H:%M') if req.in_time else '',
                'status': req.status,
                'hod_rejection_reason': req.hod_rejection_reason,
                'principal_rejection_reason': req.principal_rejection_reason,
                'hod_approved': req.hod_approved,
                'principal_approved': req.principal_approved,
                'approved_by_hod': req.approved_by_hod.empname if req.approved_by_hod else "",
                'approved_by_principal': req.approved_by_principal.empname if req.approved_by_principal else "",
                'created_at': req.created_at.strftime('%Y-%m-%d %H:%M')
            })
        
        return Response({
            "success": True,
            "data": requests_data,
            "count": len(requests_data)
        })
        
    except Exception as e:
        print(f"Error in get_faculty_requests: {str(e)}")
        traceback.print_exc()
        return Response({
            "success": False,
            "message": str(e)
        }, status=500)

def create_notification(user, request, notification_type, message):
    """Create notification for user"""
    try:
        Notification.objects.create(
            user=user,
            gate_pass_request=request,
            notification_type=notification_type,
            message=message
        )
        print(f"Notification created for {user.empname}: {message}")
    except Exception as e:
        print(f"Error creating notification: {e}")

@csrf_exempt
def delete_gatepass_request(request, id):
    if request.method == 'DELETE':
        try:
            gatepass = GatePassRequest.objects.get(id=id)
            gatepass.delete()
            
            return JsonResponse({
                'success': True,
                'message': 'Gate pass deleted successfully'
            })
            
        except GatePassRequest.DoesNotExist:
            return JsonResponse({
                'success': False,
                'message': 'Gate pass not found'
            }, status=404)
        except Exception as e:
            return JsonResponse({
                'success': False,
                'message': f'Error deleting gate pass: {str(e)}'
            }, status=400)
    
    return JsonResponse({
        'success': False,
        'message': 'Invalid request method'
    }, status=405)

# ========== HOD SPECIFIC VIEWS ==========

@csrf_exempt
def hod_pending_requests(request):
    """Get pending requests for HOD - WITH EXTRA DEBUGGING"""
    try:
        hod_empid = request.GET.get('hod_empid')
        
        if not hod_empid:
            print("❌ Missing hod_empid parameter")
            return JsonResponse({
                'success': False,
                'message': 'HOD Employee ID is required'
            })
        
        print(f"\n🔍 HOD PENDING REQUESTS CALLED")
        print(f"   HOD EmpID: {hod_empid}")
        
        # Get HOD user
        try:
            hod_user = Login.objects.get(empid=hod_empid)
            print(f"✅ HOD found: {hod_user.empname}")
            print(f"   Department: {hod_user.department}")
            print(f"   Role: {hod_user.role}")
        except Login.DoesNotExist:
            print(f"❌ HOD not found with empid: {hod_empid}")
            return JsonResponse({
                'success': False,
                'message': 'HOD not found'
            })
        
        # Check if user is actually a HOD
        if hod_user.role.lower() != 'hod':
            print(f"⚠️ User is not a HOD, role is: {hod_user.role}")
        
        # Get all pending requests from HOD's department
        print(f"\n📊 Searching for pending requests...")
        print(f"   Department filter: {hod_user.department}")
        print(f"   Status filter: 'pending_hod'")
        
        pending_requests = GatePassRequest.objects.filter(
            department=hod_user.department,
            status='pending_hod'
        ).order_by('-created_at')
        
        print(f"✅ Found {pending_requests.count()} pending requests")
        
        # Debug: Show what we found
        for req in pending_requests:
            print(f"\n   📄 Request #{req.id}:")
            print(f"      Employee: {req.employee_name}")
            print(f"      Department: {req.department}")
            print(f"      Status: {req.status}")
            print(f"      Created: {req.created_at}")
            print(f"      Submitted by: {req.submitted_by.empname if req.submitted_by else 'Unknown'}")
        
        requests_list = []
        for req in pending_requests:
            request_data = {
                'id': req.id,
                'employee_name': req.employee_name,
                'employee_id': req.employee_id,
                'department': req.department,
                'date': req.date.strftime('%Y-%m-%d') if req.date else '',
                'purpose': req.purpose,
                'out_time': req.out_time.strftime('%H:%M:%S') if req.out_time else '',
                'in_time': req.in_time.strftime('%H:%M:%S') if req.in_time else '',
                'status': req.status,
                'created_at': req.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                'submitted_by_name': req.submitted_by.empname if req.submitted_by else 'Unknown',
                'submitted_by_empid': req.submitted_by.empid if req.submitted_by else '',
            }
            
            print(f"➕ Adding to response: Request #{req.id} - {req.employee_name}")
            requests_list.append(request_data)
        
        print(f"\n📤 Sending response with {len(requests_list)} requests")
        
        response_data = {
            'success': True,
            'data': requests_list,
            'count': len(requests_list),
            'hod_info': {
                'name': hod_user.empname,
                'department': hod_user.department,
                'empid': hod_user.empid
            },
            'debug': {
                'hod_department': hod_user.department,
                'total_found': pending_requests.count(),
                'timestamp': timezone.now().isoformat()
            }
        }
        
        print(f"✅ Response ready. Count: {len(requests_list)}")
        print("="*60)
        
        return JsonResponse(response_data)
        
    except Exception as e:
        print(f"\n❌ ERROR in hod_pending_requests: {str(e)}")
        traceback.print_exc()
        return JsonResponse({
            'success': False,
            'message': f'Error fetching pending requests: {str(e)}',
            'debug': {
                'error': str(e),
                'timestamp': timezone.now().isoformat()
            }
        }, status=500)

@csrf_exempt
def hod_reject_request(request):
    """HOD rejects a gate pass request"""
    try:
        data = json.loads(request.body)
        
        request_id = data.get('request_id')
        rejected_by = data.get('rejected_by')
        rejection_reason = data.get('rejection_reason', 'No reason provided')
        
        if not request_id or not rejected_by:
            return JsonResponse({
                'success': False,
                'message': 'Request ID and HOD ID are required'
            })
        
        # Get the gate pass request
        gatepass = GatePassRequest.objects.get(id=request_id)
        
        # Get HOD user
        hod_user = Login.objects.get(empid=rejected_by)
        
        # Verify HOD department matches
        if hod_user.department != gatepass.department:
            return JsonResponse({
                'success': False,
                'message': 'You are not authorized to reject this request'
            })
        
        # Update the request status
        gatepass.status = 'rejected'
        gatepass.hod_rejection_reason = rejection_reason
        gatepass.save()
        
        print(f"✅ Request {request_id} rejected by HOD {hod_user.empname}")
        
        # Create notification for faculty
        if gatepass.submitted_by:
            Notification.objects.create(
                user=gatepass.submitted_by,
                gate_pass_request=gatepass,
                notification_type='rejected',
                message=f'Your gate pass request has been rejected by HOD. Reason: {rejection_reason}'
            )
        
        return JsonResponse({
            'success': True,
            'message': 'Request rejected successfully'
        })
        
    except GatePassRequest.DoesNotExist:
        return JsonResponse({
            'success': False,
            'message': 'Gate pass request not found'
        })
    except Login.DoesNotExist:
        return JsonResponse({
            'success': False,
            'message': 'HOD not found'
        })
    except Exception as e:
        print(f"❌ Error in hod_reject_request: {str(e)}")
        traceback.print_exc()
        return JsonResponse({
            'success': False,
            'message': f'Error rejecting request: {str(e)}'
        })

# ========== USER REQUESTS AND NOTIFICATIONS ==========

@csrf_exempt
def get_my_requests(request):
    """Get requests submitted by the current user"""
    try:
        empid = request.GET.get('empid')
        if not empid:
            return JsonResponse({
                'success': False,
                'message': 'Employee ID is required'
            })
        
        # Get the user based on empid
        user = Login.objects.get(empid=empid)
        
        # Get requests submitted by this user using submitted_by foreign key
        requests = GatePassRequest.objects.filter(submitted_by=user).order_by('-created_at')
        
        requests_list = []
        for req in requests:
            requests_list.append({
                'id': req.id,
                'employee_name': req.employee_name,
                'employee_id': req.employee_id,
                'department': req.department,
                'date': req.date.strftime('%Y-%m-%d') if req.date else None,
                'purpose': req.purpose,
                'out_time': req.out_time.strftime('%H:%M:%S') if req.out_time else None,
                'in_time': req.in_time.strftime('%H:%M:%S') if req.in_time else None,
                'status': req.status,
                'hod_rejection_reason': req.hod_rejection_reason,
                'principal_rejection_reason': req.principal_rejection_reason,
                'created_at': req.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                # Add these for debugging
                'submitted_by_empid': req.submitted_by.empid if req.submitted_by else None,
                'submitted_by_name': req.submitted_by.empname if req.submitted_by else None,
            })
        
        return JsonResponse({
            'success': True,
            'data': requests_list,
            'count': len(requests_list)
        })
        
    except Login.DoesNotExist:
        return JsonResponse({
            'success': False,
            'message': 'User not found'
        })
    except Exception as e:
        print(f"Error: {str(e)}")
        traceback.print_exc()
        return JsonResponse({
            'success': False,
            'message': f'Error fetching requests: {str(e)}'
        })

@csrf_exempt
def get_pending_approvals(request):
    """Get requests pending approval for HOD or Principal"""
    try:
        empid = request.GET.get('empid')
        if not empid:
            return JsonResponse({
                'success': False,
                'message': 'Employee ID is required'
            })
        
        user = Login.objects.get(empid=empid)
        
        if user.role == 'hod':
            # Get requests from user's department that need HOD approval
            requests = GatePassRequest.objects.filter(
                department=user.department,
                status='pending_hod'
            ).order_by('-created_at')
        
        elif user.role == 'principal':
            # Get requests that need Principal approval
            requests = GatePassRequest.objects.filter(
                status='pending_principal'
            ).order_by('-created_at')
        
        else:
            return JsonResponse({
                'success': True,
                'data': [],
                'message': 'No pending approvals for your role'
            })
        
        requests_list = []
        for req in requests:
            requests_list.append({
                'id': req.id,
                'employee_name': req.employee_name,
                'employee_id': req.employee_id,
                'department': req.department,
                'date': req.date.strftime('%Y-%m-%d') if req.date else None,
                'purpose': req.purpose,
                'out_time': req.out_time.strftime('%H:%M:%S') if req.out_time else None,
                'in_time': req.in_time.strftime('%H:%M:%S') if req.in_time else None,
                'status': req.status,
                'submitted_by_name': req.submitted_by.empname if req.submitted_by else 'Unknown',
                'submitted_by_empid': req.submitted_by.empid if req.submitted_by else '',
                'created_at': req.created_at.strftime('%Y-%m-%d %H:%M:%S'),
            })
        
        return JsonResponse({
            'success': True,
            'data': requests_list,
            'count': len(requests_list),
            'role': user.role
        })
        
    except Login.DoesNotExist:
        return JsonResponse({
            'success': False,
            'message': 'User not found'
        })
    except Exception as e:
        print(f"Error: {str(e)}")
        traceback.print_exc()
        return JsonResponse({
            'success': False,
            'message': f'Error fetching pending approvals: {str(e)}'
        })

@csrf_exempt
def get_notifications(request):
    """Get notifications for a user"""
    try:
        empid = request.GET.get('empid')
        if not empid:
            return JsonResponse({
                'success': False,
                'message': 'Employee ID is required'
            })
        
        user = Login.objects.get(empid=empid)
        
        # Get notifications for this user
        notifications = Notification.objects.filter(user=user).order_by('-created_at')[:50]
        
        notifications_list = []
        for notif in notifications:
            notifications_list.append({
                'id': notif.id,
                'message': notif.message,
                'notification_type': notif.notification_type,
                'is_read': notif.is_read,
                'created_at': notif.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                'gate_pass_id': notif.gate_pass_request.id if notif.gate_pass_request else None,
                'gate_pass_employee_name': notif.gate_pass_request.employee_name if notif.gate_pass_request else None,
            })
        
        # Count unread notifications
        unread_count = Notification.objects.filter(user=user, is_read=False).count()
        
        return JsonResponse({
            'success': True,
            'data': notifications_list,
            'count': len(notifications_list),
            'unread_count': unread_count
        })
        
    except Login.DoesNotExist:
        return JsonResponse({
            'success': False,
            'message': 'User not found'
        })
    except Exception as e:
        print(f"Error: {str(e)}")
        traceback.print_exc()
        return JsonResponse({
            'success': False,
            'message': f'Error fetching notifications: {str(e)}'
        })

@csrf_exempt
def mark_notification_read(request):
    """Mark a notification as read"""
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            notification_id = data.get('notification_id')
            
            if not notification_id:
                return JsonResponse({
                    'success': False,
                    'message': 'Notification ID is required'
                })
            
            notification = Notification.objects.get(id=notification_id)
            notification.is_read = True
            notification.save()
            
            return JsonResponse({
                'success': True,
                'message': 'Notification marked as read'
            })
            
        except Notification.DoesNotExist:
            return JsonResponse({
                'success': False,
                'message': 'Notification not found'
            })
        except Exception as e:
            print(f"Error: {str(e)}")
            traceback.print_exc()
            return JsonResponse({
                'success': False,
                'message': f'Error updating notification: {str(e)}'
            })
    
    return JsonResponse({
        'success': False,
        'message': 'Invalid request method'
    })

@csrf_exempt
def get_approved_today(request):
    """Get count of requests approved by HOD today"""
    try:
        empid = request.GET.get('empid')
        date_str = request.GET.get('date', timezone.now().date().isoformat())
        
        if not empid:
            return JsonResponse({
                'success': False,
                'message': 'Employee ID is required'
            })
        
        # Parse date
        try:
            target_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        except ValueError:
            target_date = timezone.now().date()
        
        # Get HOD user
        hod_user = Login.objects.get(empid=empid)
        
        # Count requests approved by this HOD today from their department
        approved_count = GatePassRequest.objects.filter(
            department=hod_user.department,
            hod_approved=True,
            hod_approval_date__date=target_date
        ).count()
        
        return JsonResponse({
            'success': True,
            'count': approved_count,
            'date': target_date.isoformat(),
            'hod_department': hod_user.department
        })
        
    except Exception as e:
        print(f"Error in get_approved_today: {str(e)}")
        return JsonResponse({
            'success': True,
            'count': 0,
            'message': f'Error counting approved requests: {str(e)}'
        })

# ========== DEBUG VIEWS ==========

@api_view(['GET'])
def debug_hod_requests(request):
    """Debug endpoint to check HOD and requests"""
    hod_empid = request.GET.get('hod_empid')
    
    if not hod_empid:
        return Response({"error": "hod_empid required"})
    
    try:
        hod = Login.objects.get(empid=hod_empid)
        
        # Get all gate passes
        all_gatepasses = GatePassRequest.objects.all()
        all_data = []
        for gp in all_gatepasses:
            all_data.append({
                'id': gp.id,
                'employee': gp.employee_name,
                'dept': gp.department,
                'status': gp.status,
                'hod_dept': hod.department,
                'match': gp.department == hod.department
            })
        
        # Get pending for HOD's department
        pending = GatePassRequest.objects.filter(
            department=hod.department,
            status='pending_hod'
        )
        
        pending_data = []
        for gp in pending:
            pending_data.append({
                'id': gp.id,
                'employee': gp.employee_name,
                'department': gp.department,
                'purpose': gp.purpose,
                'date': gp.date.strftime('%Y-%m-%d') if gp.date else '',
                'submitted_by': gp.submitted_by.empname if gp.submitted_by else None
            })
        
        return Response({
            'hod': {
                'name': hod.empname,
                'empid': hod.empid,
                'department': hod.department,
                'role': hod.role
            },
            'all_gatepasses': all_data,
            'pending_for_hod': pending_data,
            'pending_count': pending.count(),
            'total_gatepasses': all_gatepasses.count()
        })
        
    except Login.DoesNotExist:
        return Response({"error": "HOD not found"})

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
import json

@csrf_exempt
def hod_reject_request(request):
    if request.method == "POST":
        data = json.loads(request.body)
        request_id = data.get("request_id")
        reason = data.get("reason", "")

        try:
            req = GatePassRequest.objects.get(id=request_id)
            req.status = "Rejected by HOD"
            req.reject_reason = reason
            req.save()

            return JsonResponse({"message": "Request rejected successfully"})
        except GatePassRequest.DoesNotExist:
            return JsonResponse({"error": "Request not found"}, status=404)

    return JsonResponse({"error": "Invalid method"}, status=400)

# views.py
@api_view(['POST'])
def forward_to_principal(request):
    try:
        data = request.data
        request_id = data.get('request_id')
        forwarded_by = data.get('forwarded_by')
        forwarded_by_name = data.get('forwarded_by_name')
        
        # Get the gate pass request
        gatepass_request = GatePassRequest.objects.get(id=request_id)
        
        # Update status
        gatepass_request.status = 'pending_principal'
        gatepass_request.forwarded_by = forwarded_by
        gatepass_request.forwarded_by_name = forwarded_by_name
        gatepass_request.forwarded_date = timezone.now()
        gatepass_request.save()
        
        return Response({
            'success': True,
            'message': 'Request forwarded to principal successfully'
        })
        
    except GatePassRequest.DoesNotExist:
        return Response({
            'success': False,
            'message': 'Request not found'
        }, status=404)
    except Exception as e:
        return Response({
            'success': False,
            'message': str(e)
        }, status=500)
        
# In views.py, add these new functions:

@api_view(['GET'])
def hod_all_requests(request):
    """Get all requests for HOD (pending, approved, rejected)"""
    hod_empid = request.GET.get('hod_empid')
    
    if not hod_empid:
        return Response({
            "success": False,
            "message": "HOD Employee ID required"
        }, status=400)
    
    try:
        # Get HOD user
        hod_user = Login.objects.get(empid=hod_empid)
        hod_department = hod_user.department
        
        print(f"HOD: {hod_user.empname}, Department: {hod_department}")
        
        # Get all requests from HOD's department
        all_requests = GatePassRequest.objects.filter(
            department=hod_department
        ).order_by('-created_at')
        
        print(f"Found {all_requests.count()} total requests for HOD department")
        
        requests_data = []
        for req in all_requests:
            request_data = {
                'id': req.id,
                'employee_name': req.employee_name,
                'employee_id': req.employee_id,
                'department': req.department,
                'date': req.date.strftime('%Y-%m-%d') if req.date else '',
                'purpose': req.purpose,
                'out_time': req.out_time.strftime('%H:%M') if req.out_time else '',
                'in_time': req.in_time.strftime('%H:%M') if req.in_time else '',
                'status': req.status,
                'created_at': req.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                'submitted_by_name': req.submitted_by.empname if req.submitted_by else 'Unknown',
                'submitted_by_empid': req.submitted_by.empid if req.submitted_by else '',
                'rejection_reason': req.hod_rejection_reason or '',
                'rejection_date': req.hod_rejection_date.strftime('%Y-%m-%d %H:%M:%S') if req.hod_rejection_date else '',
                'approved_by': req.approved_by_hod.empname if req.approved_by_hod else '',
                'approved_date': req.hod_approval_date.strftime('%Y-%m-%d %H:%M:%S') if req.hod_approval_date else '',
            }
            
            # Check if this is a forwarded request (has forwarded_by field)
            if hasattr(req, 'forwarded_by') and req.forwarded_by:
                request_data['forwarded_by'] = req.forwarded_by
                request_data['forwarded_by_name'] = req.forwarded_by_name if hasattr(req, 'forwarded_by_name') else ''
                request_data['forwarded_date'] = req.forwarded_date.strftime('%Y-%m-%d %H:%M:%S') if hasattr(req, 'forwarded_date') and req.forwarded_date else ''
            
            requests_data.append(request_data)
        
        return Response({
            "success": True,
            "data": requests_data,
            "count": len(requests_data),
            "hod_info": {
                "name": hod_user.empname,
                "department": hod_department,
                "empid": hod_user.empid
            }
        })
        
    except Login.DoesNotExist:
        return Response({
            "success": False,
            "message": "HOD not found"
        }, status=404)
    except Exception as e:
        print(f"Error in hod_all_requests: {str(e)}")
        traceback.print_exc()
        return Response({
            "success": False,
            "message": str(e)
        }, status=500)


@api_view(['POST'])
def hod_forward_request(request):
    """HOD forwards a request to principal"""
    try:
        data = request.data
        request_id = data.get('request_id')
        forwarded_by = data.get('forwarded_by')
        forwarded_by_name = data.get('forwarded_by_name')
        
        print(f"HOD Forward: request_id={request_id}, forwarded_by={forwarded_by}")
        
        if not request_id or not forwarded_by:
            return Response({
                "success": False,
                "message": "Request ID and HOD ID are required"
            }, status=400)
        
        # Get the gate pass request
        gatepass = GatePassRequest.objects.get(id=request_id)
        
        # Get HOD user
        hod_user = Login.objects.get(empid=forwarded_by)
        
        # Verify HOD has permission (same department)
        if hod_user.department != gatepass.department:
            return Response({
                "success": False,
                "message": "You are not authorized to forward requests from this department"
            }, status=403)
        
        # Update the request status
        gatepass.status = 'pending_principal'
        gatepass.hod_approved = True
        gatepass.hod_approval_date = timezone.now()
        gatepass.approved_by_hod = hod_user
        
        # Add forwarding information
        gatepass.forwarded_by = hod_user.empid
        gatepass.forwarded_by_name = forwarded_by_name or hod_user.empname
        gatepass.forwarded_date = timezone.now()
        
        gatepass.save()
        
        print(f"HOD forwarded request {request_id} to Principal")
        
        # Create notification for faculty
        if gatepass.submitted_by:
            Notification.objects.create(
                user=gatepass.submitted_by,
                gate_pass_request=gatepass,
                notification_type='status_update',
                message=f'Your gate pass request has been approved by HOD and forwarded to Principal'
            )
        
        # Create notification for Principal
        principal_users = Login.objects.filter(role='principal')
        for principal in principal_users:
            Notification.objects.create(
                user=principal,
                gate_pass_request=gatepass,
                notification_type='hod_approved',
                message=f'Gate pass request from {gatepass.employee_name} requires your approval'
            )
        
        return Response({
            "success": True,
            "message": "Request forwarded to Principal successfully",
            "new_status": gatepass.status
        })
            
    except GatePassRequest.DoesNotExist:
        return Response({
            "success": False,
            "message": "Gate pass request not found"
        }, status=404)
    except Login.DoesNotExist:
        return Response({
            "success": False,
            "message": "HOD not found"
        }, status=404)
    except Exception as e:
        print(f"Error in hod_forward_request: {e}")
        traceback.print_exc()
        return Response({
            "success": False,
            "message": str(e)
        }, status=500)


@api_view(['GET'])
def get_rejected_count(request):
    """Get count of requests rejected by HOD today"""
    try:
        empid = request.GET.get('empid')
        date_str = request.GET.get('date', timezone.now().date().isoformat())
        
        if not empid:
            return Response({
                "success": False,
                "message": 'Employee ID is required'
            })
        
        # Parse date
        try:
            target_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        except ValueError:
            target_date = timezone.now().date()
        
        # Get HOD user
        hod_user = Login.objects.get(empid=empid)
        
        # Count requests rejected by this HOD today from their department
        # Note: You need to add hod_rejection_date field to GatePassRequest model
        rejected_count = GatePassRequest.objects.filter(
            department=hod_user.department,
            status='rejected_hod',
            hod_rejection_date__date=target_date
        ).count()
        
        return Response({
            "success": True,
            "count": rejected_count,
            "date": target_date.isoformat(),
            "hod_department": hod_user.department
        })
        
    except Exception as e:
        print(f"Error in get_rejected_count: {str(e)}")
        return Response({
            "success": True,
            "count": 0,
            "message": f'Error counting rejected requests: {str(e)}'
        })


@api_view(['GET'])
def principal_all_requests(request):
    """Get all requests for Principal (pending, approved, rejected)"""
    principal_empid = request.GET.get('principal_empid')
    
    if not principal_empid:
        return Response({
            "success": False,
            "message": "Principal Employee ID required"
        }, status=400)
    
    try:
        # Get Principal user
        principal_user = Login.objects.get(empid=principal_empid)
        
        print(f"Principal: {principal_user.empname}")
        
        # Get all requests that have been forwarded to principal or need principal approval
        all_requests = GatePassRequest.objects.filter(
            status__in=['pending_principal', 'approved_principal', 'rejected_principal', 'approved', 'rejected']
        ).order_by('-created_at')
        
        print(f"Found {all_requests.count()} total requests for Principal")
        
        requests_data = []
        for req in all_requests:
            request_data = {
                'id': req.id,
                'employee_name': req.employee_name,
                'employee_id': req.employee_id,
                'department': req.department,
                'date': req.date.strftime('%Y-%m-%d') if req.date else '',
                'purpose': req.purpose,
                'out_time': req.out_time.strftime('%H:%M') if req.out_time else '',
                'in_time': req.in_time.strftime('%H:%M') if req.in_time else '',
                'status': req.status,
                'created_at': req.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                'submitted_by_name': req.submitted_by.empname if req.submitted_by else 'Unknown',
                'submitted_by_empid': req.submitted_by.empid if req.submitted_by else '',
                'forwarded_by': req.forwarded_by if hasattr(req, 'forwarded_by') else '',
                'forwarded_by_name': req.forwarded_by_name if hasattr(req, 'forwarded_by_name') else '',
                'forwarded_date': req.forwarded_date.strftime('%Y-%m-%d %H:%M:%S') if hasattr(req, 'forwarded_date') and req.forwarded_date else '',
                'rejection_reason': req.principal_rejection_reason or '',
                'rejection_date': req.principal_rejection_date.strftime('%Y-%m-%d %H:%M:%S') if hasattr(req, 'principal_rejection_date') and req.principal_rejection_date else '',
                'approved_by': req.approved_by_principal.empname if req.approved_by_principal else '',
                'approved_date': req.principal_approval_date.strftime('%Y-%m-%d %H:%M:%S') if req.principal_approval_date else '',
            }
            
            requests_data.append(request_data)
        
        return Response({
            "success": True,
            "data": requests_data,
            "count": len(requests_data),
            "principal_info": {
                "name": principal_user.empname,
                "empid": principal_user.empid
            }
        })
        
    except Login.DoesNotExist:
        return Response({
            "success": False,
            "message": "Principal not found"
        }, status=404)
    except Exception as e:
        print(f"Error in principal_all_requests: {str(e)}")
        traceback.print_exc()
        return Response({
            "success": False,
            "message": str(e)
        }, status=500)


@api_view(['POST'])
def principal_reject_request(request):
    """Principal rejects a request"""
    try:
        data = request.data
        request_id = data.get('request_id')
        rejected_by = data.get('rejected_by')
        rejection_reason = data.get('rejection_reason', 'No reason provided')
        
        print(f"Principal Reject: request_id={request_id}, rejected_by={rejected_by}")
        
        if not request_id or not rejected_by:
            return Response({
                "success": False,
                "message": "Request ID and Principal ID are required"
            }, status=400)
        
        # Get the gate pass request
        gatepass = GatePassRequest.objects.get(id=request_id)
        
        # Get Principal user
        principal_user = Login.objects.get(empid=rejected_by)
        
        # Update the request status
        gatepass.status = 'rejected_principal'
        gatepass.principal_rejection_reason = rejection_reason
        gatepass.principal_rejection_date = timezone.now()
        gatepass.save()
        
        print(f"Principal rejected request {request_id}")
        
        # Create notification for faculty
        if gatepass.submitted_by:
            Notification.objects.create(
                user=gatepass.submitted_by,
                gate_pass_request=gatepass,
                notification_type='rejected',
                message=f'Your gate pass request has been rejected by Principal. Reason: {rejection_reason}'
            )
        
        return Response({
            "success": True,
            "message": "Request rejected successfully",
            "new_status": gatepass.status
        })
            
    except GatePassRequest.DoesNotExist:
        return Response({
            "success": False,
            "message": "Gate pass request not found"
        }, status=404)
    except Login.DoesNotExist:
        return Response({
            "success": False,
            "message": "Principal not found"
        }, status=404)
    except Exception as e:
        print(f"Error in principal_reject_request: {e}")
        traceback.print_exc()
        return Response({
            "success": False,
            "message": str(e)
        }, status=500)
        



import json
from django.http import JsonResponse
from django.utils import timezone
from .models import GatePassRequest, Login


def create_gatepass(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body)

            # ✅ Get user using empid (NOT id)
            empid = data.get("requester_empid")

            if not empid:
                return JsonResponse({
                    "success": False,
                    "message": "User empid not provided"
                })

            try:
                user = Login.objects.get(empid=empid)
            except Login.DoesNotExist:
                return JsonResponse({
                    "success": False,
                    "message": "Login matching query does not exist."
                })

            # ✅ Role check
            if user.role == "hod":
                status_value = "pending_principal"
                hod_approved_value = True
                approved_by_hod_value = user
                hod_approval_date_value = timezone.now()
            else:
                status_value = "pending_hod"
                hod_approved_value = False
                approved_by_hod_value = None
                hod_approval_date_value = None

            gatepass = GatePassRequest.objects.create(
                employee_name=data.get("employee_name"),
                employee_id=data.get("employee_id"),
                department=data.get("department"),
                purpose=data.get("purpose"),
                date=data.get("date"),
                out_time=data.get("out_time"),
                in_time=data.get("in_time"),

                status=status_value,

                submitted_by=user,

                hod_approved=hod_approved_value,
                hod_approval_date=hod_approval_date_value,
                approved_by_hod=approved_by_hod_value,
            )

            return JsonResponse({
                "success": True,
                "request_id": gatepass.id
            })

        except Exception as e:
            return JsonResponse({
                "success": False,
                "message": str(e)
            })

    return JsonResponse({"error": "Invalid request"}, status=400
)
    
def principal_notifications(request):
    if request.method == "GET":
        requests = GatePassRequest.objects.filter(
            status="pending_principal"
        ).values()

        return JsonResponse({
            "success": True,
            "data": list(requests)
        })


@csrf_exempt
def approve_gatepass(request, gatepass_id):
    if request.method == "POST":
        try:
            gatepass = GatePassRequest.objects.get(id=gatepass_id)

            gatepass.principal_approved = True
            gatepass.principal_approval_date = timezone.now()
            gatepass.status = "approved"
            gatepass.save()

            # Mark notification as read
            Notification.objects.filter(
                gatepass_id=gatepass_id
            ).update(is_read=True)

            return JsonResponse({
                "success": True,
                "message": "GatePass approved successfully"
            })

        except GatePassRequest.DoesNotExist:
            return JsonResponse({
                "success": False,
                "message": "GatePass not found"
            })

    return JsonResponse({"error": "Invalid request"}, status=400)

def hod_notifications(request):
    user_id = request.GET.get("user_id")
    user = Login.objects.get(id=user_id)

    if user.role != "hod":
        return JsonResponse({"success": False}, status=403)

    requests = GatePassRequest.objects.filter(
        status="pending_hod"
    ).values()

    return JsonResponse({
        "success": True,
        "data": list(requests)
    })
    
@api_view(['POST'])
def create_pass(request):
    if request.method == 'POST':
        try:
            data = request.data
            print("Received data:", data)  # Debug log
            
            # Get the user who is submitting (from requester_empid)
            requester_empid = data.get('requester_empid')
            requester_role = data.get('requester_role', '')
            
            # Find the Login user
            try:
                submitted_by_user = Login.objects.get(empid=requester_empid)
            except Login.DoesNotExist:
                return Response({
                    'success': False,
                    'message': f'User with empid {requester_empid} not found'
                }, status=400)
            
            # For Admin: auto-approve as HOD and go to Principal
            if requester_role == 'admin':
                # Create gatepass with status pending_principal
                gatepass = GatePassRequest.objects.create(
                    employee_name=data['employee_name'],
                    employee_id=data['employee_id'],
                    department=data['department'],
                    date=data['date'],
                    purpose=data['purpose'],
                    out_time=data['out_time'],
                    in_time=data['in_time'],
                    status='pending_principal',  # Goes directly to Principal
                    submitted_by=submitted_by_user,
                    hod_approved=True,  # Auto-approved as HOD
                    hod_approval_date=timezone.now(),
                    # For admin, approved_by_hod can be the admin themselves
                    approved_by_hod=submitted_by_user,
                    principal_approved=False,
                )
                
                return Response({
                    'success': True,
                    'message': 'Gate pass created successfully and forwarded to Principal',
                    'request_id': gatepass.id
                })
            else:
                # For non-admin users (faculty/HOD)
                gatepass = GatePassRequest.objects.create(
                    employee_name=data['employee_name'],
                    employee_id=data['employee_id'],
                    department=data['department'],
                    date=data['date'],
                    purpose=data['purpose'],
                    out_time=data['out_time'],
                    in_time=data['in_time'],
                    status='pending_hod',  # Goes to HOD first
                    submitted_by=submitted_by_user,
                    hod_approved=False,
                    principal_approved=False,
                )
                
                return Response({
                    'success': True,
                    'message': 'Gate pass created successfully. Pending HOD approval.',
                    'request_id': gatepass.id
                })
                
        except KeyError as e:
            return Response({
                'success': False,
                'message': f'Missing required field: {str(e)}'
            }, status=400)
        except Exception as e:
            print("Error creating pass:", str(e))  # Debug log
            return Response({
                'success': False,
                'message': str(e)
            }, status=400)



@csrf_exempt
def check_department_id(request):
    """
    Check if a department ID already exists
    """
    if request.method == 'GET':
        dept_id = request.GET.get('dept_id')
        
        if not dept_id:
            return JsonResponse({'exists': False, 'error': 'No department ID provided'})
        
        # Check if department exists
        exists = Department.objects.filter(dept_id=dept_id).exists()
        
        return JsonResponse({'exists': exists})
    
    return JsonResponse({'error': 'Invalid request method'}, status=400)

@require_GET
@ensure_csrf_cookie
def csrf_token_view(request):
    """Get CSRF token for React app"""
    return JsonResponse({'csrfToken': get_token(request)})



@csrf_exempt
def get_active_passes(request):
    """Get all approved/active passes for security dashboard"""
    if request.method == 'GET':
        try:
            # Fetch all passes that are approved by principal (status='approved')
            # You can also filter by today's date if needed
            from django.utils import timezone
            today = timezone.now().date()
            
            active_passes = GatePassRequest.objects.filter(
                status='approved',  # Only get approved passes
                # Uncomment below if you only want today's passes
                # date=today  
            ).order_by('-created_at')
            
            print(f"Found {active_passes.count()} approved passes for security")
            
            passes_data = []
            for pass_obj in active_passes:
                # Get the employee name from submitted_by or employee_name field
                employee_name = pass_obj.employee_name
                if pass_obj.submitted_by:
                    employee_name = pass_obj.submitted_by.empname or employee_name
                
                pass_data = {
                    'id': pass_obj.id,
                    'employee_name': employee_name,
                    'name': employee_name,  # For compatibility
                    'visitor_name': employee_name,
                    'passNumber': f"#{str(pass_obj.id).zfill(3)}",
                    'date': pass_obj.date.strftime('%b %d %Y').upper() if pass_obj.date else '',
                    'outTime': pass_obj.out_time_recorded.strftime('%H:%M') if pass_obj.out_time_recorded else None,
                    'inTime': pass_obj.in_time_recorded.strftime('%H:%M') if pass_obj.in_time_recorded else None,
                    'status': pass_obj.status,  # 'approved' initially
                    'qrCode': pass_obj.qr_code or '',
                    'otpCode': pass_obj.otp_code or '',
                    'leaveDuration': 60,  # Default 60 minutes
                    'timeRemaining': None,
                    'timerStarted': False,
                    'department': pass_obj.department,
                    'purpose': pass_obj.purpose,
                }
                passes_data.append(pass_data)
            
            return JsonResponse({
                'status': 'success',
                'data': passes_data,
                'count': len(passes_data)
            })
            
        except Exception as e:
            print(f"Error in get_active_passes: {str(e)}")
            traceback.print_exc()
            return JsonResponse({
                'status': 'error',
                'message': str(e)
            }, status=500)
    
    return JsonResponse({'error': 'Method not allowed'}, status=405)

@csrf_exempt
def update_pass_timing(request):
    """Update out-time or in-time for a pass (scanned by security)"""
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            pass_id = data.get('pass_id')
            action = data.get('action')  # 'out' or 'in'
            time_str = data.get('time')
            
            print(f"Security update: pass_id={pass_id}, action={action}, time={time_str}")
            
            pass_obj = GatePassRequest.objects.get(id=pass_id)
            
            # Parse time string to time object
            from datetime import datetime
            time_obj = datetime.strptime(time_str, '%H:%M').time()
            
            if action == 'out':
                pass_obj.out_time_recorded = time_obj
                pass_obj.status = 'active'  # Change from approved to active
                pass_obj.is_active = True
                message = 'Out-time recorded successfully'
                
            elif action == 'in':
                pass_obj.in_time_recorded = time_obj
                pass_obj.status = 'completed'  # Change from active to completed
                pass_obj.is_active = False
                message = 'In-time recorded successfully'
                
            else:
                return JsonResponse({
                    'status': 'error',
                    'message': 'Invalid action'
                }, status=400)
            
            pass_obj.save()
            
            return JsonResponse({
                'status': 'success',
                'message': message
            })
            
        except GatePassRequest.DoesNotExist:
            return JsonResponse({
                'status': 'error',
                'message': 'Pass not found'
            }, status=404)
        except Exception as e:
            print(f"Error in update_pass_timing: {str(e)}")
            traceback.print_exc()
            return JsonResponse({
                'status': 'error',
                'message': str(e)
            }, status=500)
    
    return JsonResponse({'error': 'Method not allowed'}, status=405)

@csrf_exempt
def verify_otp1(request):
    """Verify OTP code for a pass"""
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            pass_id = data.get('pass_id')
            entered_otp = data.get('otp')
            
            print(f"Verifying OTP: pass_id={pass_id}, otp={entered_otp}")
            
            pass_obj = GatePassRequest.objects.get(id=pass_id)
            
            # Check if pass has OTP code
            if not pass_obj.otp_code:
                return JsonResponse({
                    'status': 'error',
                    'message': 'This pass does not have an OTP code'
                }, status=400)
            
            if pass_obj.otp_code == entered_otp:
                return JsonResponse({
                    'status': 'success',
                    'message': 'OTP verified successfully'
                })
            else:
                return JsonResponse({
                    'status': 'error',
                    'message': 'Invalid OTP'
                }, status=400)
                
        except GatePassRequest.DoesNotExist:
            return JsonResponse({
                'status': 'error',
                'message': 'Pass not found'
            }, status=404)
        except Exception as e:
            print(f"Error in verify_otp: {str(e)}")
            traceback.print_exc()
            return JsonResponse({
                'status': 'error',
                'message': str(e)
            }, status=500)
    
    return JsonResponse({'error': 'Method not allowed'}, status=405)


from django.db.models import Q

@csrf_exempt
def search_pass(request):
    """Search for a pass by ID or pass number"""
    if request.method == 'GET':
        try:
            search_term = request.GET.get('q', '')
            
            print(f"Searching for pass: {search_term}")
            
            # Try to find by ID
            try:
                pass_id = int(search_term)
                passes = GatePassRequest.objects.filter(id=pass_id)
            except ValueError:
                # If not a number, search by name
                passes = GatePassRequest.objects.filter(
                    Q(employee_name__icontains=search_term) |
                    Q(submitted_by__empname__icontains=search_term)
                )[:5]
            
            results = []
            for pass_obj in passes:
                employee_name = pass_obj.employee_name
                if pass_obj.submitted_by:
                    employee_name = pass_obj.submitted_by.empname or employee_name
                
                results.append({
                    'id': pass_obj.id,
                    'name': employee_name,
                    'passNumber': f"#{str(pass_obj.id).zfill(3)}",
                    'date': pass_obj.date.strftime('%b %d %Y').upper() if pass_obj.date else '',
                    'status': pass_obj.status,
                    'outTime': pass_obj.out_time_recorded.strftime('%H:%M') if pass_obj.out_time_recorded else None,
                    'inTime': pass_obj.in_time_recorded.strftime('%H:%M') if pass_obj.in_time_recorded else None,
                })
            
            return JsonResponse({
                'status': 'success',
                'data': results
            })
            
        except Exception as e:
            print(f"Error in search_pass: {str(e)}")
            traceback.print_exc()
            return JsonResponse({
                'status': 'error',
                'message': str(e)
            }, status=500)
    
    return JsonResponse({'error': 'Method not allowed'}, status=405)

@csrf_exempt
def get_user_details(request, empid):
    """Get user details by employee ID"""
    if request.method == 'GET':
        try:
            user = Login.objects.get(empid=empid)
            
            data = {
                'status': True,
                'data': {
                    'empname': user.empname,
                    'name': user.empname,
                    'username': user.empname,
                    'email': user.email,
                    'role': user.role,
                    'department': user.department,
                    'mobile': user.mobile if hasattr(user, 'mobile') else ''
                }
            }
            return JsonResponse(data)
            
        except Login.DoesNotExist:
            return JsonResponse({
                'status': False,
                'message': 'User not found'
            }, status=404)
        except Exception as e:
            return JsonResponse({
                'status': False,
                'message': str(e)
            }, status=500)
    
    return JsonResponse({'error': 'Method not allowed'}, status=405)





# Set up logging
logger = logging.getLogger(__name__)

# Memory caches for ultra-fast performance
_OTP_CACHE = {}
_PASSWORD_CACHE = {}

# ============================================================================
# ULTRA-FAST OTP FUNCTIONS (OPTIMIZED VERSIONS)
# ============================================================================

def generate_otp_instantly():
    """Generate OTP without database overhead"""
    return str(random.randint(100000, 999999))

# views.py - FIX THIS LINE
def send_email_async_ultra_fast(subject, recipient_email, empid=None, otp=None, user_name=None):
    """Simplified, reliable email sending with embedded HTML"""
    def send():
        try:
            print(f"📧 SIMPLIFIED: Sending email to {recipient_email}")
            print(f"🔐 OTP being sent: {otp}")
            
            # Use the actual OTP value, not a placeholder
            actual_otp = otp or "000000"
            
            # Create beautiful HTML email template with ACTUAL OTP
            email_html = f"""
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Gate Pass OTP</title>
                <style>
                    /* Reset and base styles */
                    * {{
                        margin: 0;
                        padding: 0;
                        box-sizing: border-box;
                    }}
                    
                    body {{
                        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                        line-height: 1.6;
                        color: #333;
                        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                        padding: 20px;
                        min-height: 100vh;
                    }}
                    
                    .email-container {{
                        max-width: 600px;
                        margin: 0 auto;
                        background: white;
                        border-radius: 20px;
                        overflow: hidden;
                        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
                    }}
                    
                    .header {{
                        background: linear-gradient(135deg, #2c3e50 0%, #3498db 100%);
                        color: white;
                        padding: 30px;
                        text-align: center;
                    }}
                    
                    .logo {{
                        font-size: 48px;
                        margin-bottom: 15px;
                    }}
                    
                    .logo-text {{
                        font-size: 24px;
                        font-weight: bold;
                        letter-spacing: 1px;
                    }}
                    
                    .college-name {{
                        font-size: 14px;
                        opacity: 0.9;
                        margin-top: 5px;
                    }}
                    
                    .content {{
                        padding: 40px;
                    }}
                    
                    .greeting {{
                        color: #2c3e50;
                        font-size: 22px;
                        margin-bottom: 20px;
                        font-weight: 600;
                    }}
                    
                    .message {{
                        color: #555;
                        font-size: 16px;
                        margin-bottom: 30px;
                        line-height: 1.8;
                    }}
                    
                    .otp-container {{
                        background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
                        border-radius: 15px;
                        padding: 30px;
                        text-align: center;
                        margin: 30px 0;
                        border: 2px dashed #3498db;
                    }}
                    
                    .otp-label {{
                        font-size: 16px;
                        color: #7f8c8d;
                        margin-bottom: 15px;
                        display: block;
                    }}
                    
                    .otp-code {{
                        font-size: 48px;
                        font-weight: bold;
                        color: #2c3e50;
                        letter-spacing: 10px;
                        font-family: monospace;
                        background: white;
                        padding: 15px 30px;
                        border-radius: 10px;
                        display: inline-block;
                        margin: 10px 0;
                        box-shadow: 0 5px 15px rgba(0,0,0,0.1);
                    }}
                    
                    .timer {{
                        font-size: 14px;
                        color: #e74c3c;
                        margin-top: 15px;
                        font-weight: 600;
                    }}
                    
                    .instructions {{
                        background: #f8f9fa;
                        border-left: 4px solid #2ecc71;
                        padding: 20px;
                        border-radius: 8px;
                        margin-top: 30px;
                    }}
                    
                    .instructions h3 {{
                        color: #2c3e50;
                        margin-bottom: 10px;
                        font-size: 18px;
                    }}
                    
                    .instructions ul {{
                        list-style: none;
                        padding-left: 0;
                    }}
                    
                    .instructions li {{
                        margin-bottom: 10px;
                        padding-left: 25px;
                        position: relative;
                    }}
                    
                    .instructions li:before {{
                        content: "✓";
                        color: #2ecc71;
                        position: absolute;
                        left: 0;
                        font-weight: bold;
                    }}
                    
                    .security-warning {{
                        background: #fff3cd;
                        border: 1px solid #ffeaa7;
                        border-radius: 10px;
                        padding: 20px;
                        margin-top: 30px;
                        color: #856404;
                    }}
                    
                    .security-icon {{
                        font-size: 24px;
                        margin-right: 10px;
                        vertical-align: middle;
                    }}
                    
                    .footer {{
                        background: #2c3e50;
                        color: white;
                        padding: 25px;
                        text-align: center;
                        font-size: 14px;
                    }}
                    
                    .footer a {{
                        color: #3498db;
                        text-decoration: none;
                    }}
                    
                    .footer a:hover {{
                        text-decoration: underline;
                    }}
                    
                    /* Responsive design */
                    @media (max-width: 600px) {{
                        .content {{
                            padding: 25px;
                        }}
                        
                        .otp-code {{
                            font-size: 36px;
                            letter-spacing: 8px;
                            padding: 12px 20px;
                        }}
                        
                        .greeting {{
                            font-size: 20px;
                        }}
                    }}
                </style>
            </head>
            <body>
                <div class="email-container">
                    <!-- Header -->
                    <div class="header">
                        <div class="logo">🔐</div>
                        <div class="logo-text">Gate Pass System</div>
                        <div class="college-name">SVR Engineering College</div>
                    </div>
                    
                    <!-- Content -->
                    <div class="content">
                        <h1 class="greeting">Hello {user_name or 'User'},</h1>
                        
                        <p class="message">
                            You have requested to change your password for the Gate Pass System. 
                            Please use the One-Time Password (OTP) below to verify your identity and proceed.
                        </p>
                        
                        <!-- OTP Display -->
                        <div class="otp-container">
                            <span class="otp-label">Your One-Time Password:</span>
                            <div class="otp-code">{actual_otp}</div>
                            <div class="timer">⏳ Valid for 10 minutes</div>
                        </div>
                        
                        <!-- Instructions -->
                        <div class="instructions">
                            <h3>📋 What to do next:</h3>
                            <ul>
                                <li>Enter this OTP on the password change page</li>
                                <li>Create a strong new password (min. 6 characters)</li>
                                <li>Do not share this OTP with anyone</li>
                                <li>If you didn't request this, please ignore this email</li>
                            </ul>
                        </div>
                        
                        <!-- Security Warning -->
                        <div class="security-warning">
                            <span class="security-icon">⚠️</span>
                            <strong>Security Notice:</strong> This OTP is confidential. 
                            College staff will never ask for your OTP or password. 
                            If you suspect any unauthorized activity, please contact the system administrator immediately.
                        </div>
                    </div>
                    
                    <!-- Footer -->
                    <div class="footer">
                        <p>© 2024 SVR Engineering College Gate Pass System. All rights reserved.</p>
                        <p>This is an automated message. Please do not reply to this email.</p>
                        <p>For assistance, contact: <a href="mailto:admin@svrec.ac.in">admin@svrec.ac.in</a></p>
                    </div>
                </div>
            </body>
            </html>
            """
            
            # 1. Create email
            msg = EmailMultiAlternatives(
                subject=subject,
                body=f"Your OTP is: {actual_otp}. Use this to change your password. OTP is valid for 10 minutes.",
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[recipient_email],
            )
            msg.attach_alternative(email_html, "text/html")
            
            # 2. Try to send with minimal settings
            try:
                print("🔄 Attempting to send email...")
                msg.send(fail_silently=False)
                print(f"✅ Email sent successfully to {recipient_email}")
                print(f"📧 OTP in email: {actual_otp}")
                return
                
            except Exception as send_error:
                print(f"⚠️ First send attempt failed: {send_error}")
                
                # 3. Try alternative: Use console backend for debugging
                print("🔄 Trying alternative method...")
                from django.core.mail import get_connection
                
                # Create a fresh connection
                connection = get_connection(
                    backend='django.core.mail.backends.smtp.EmailBackend',
                    host=settings.EMAIL_HOST,
                    port=settings.EMAIL_PORT,
                    username=settings.EMAIL_HOST_USER,
                    password=settings.EMAIL_HOST_PASSWORD,
                    use_tls=settings.EMAIL_USE_TLS,
                    timeout=30,
                )
                
                # Send using the connection
                connection.open()  # Explicitly open connection
                msg.connection = connection
                msg.send()
                connection.close()
                
                print(f"✅ Email sent via alternative method to {recipient_email}")
                
        except Exception as e:
            print(f"❌ All email attempts failed for {recipient_email}: {str(e)}")
            print(f"📝 OTP was generated but email failed. Check SMTP settings.")
            print(f"📝 For testing, OTP for {user_name or 'user'} is: {otp}")
            
            # Log the error
            import traceback
            traceback.print_exc()
            
    # Start thread
    import threading
    thread = threading.Thread(target=send)
    thread.daemon = True
    thread.start()
    return True

def create_otp_email_fast(user_name, otp, purpose="password_change"):
    """Create minimal email HTML for speed"""
    if purpose == "password_change":
        title = "Password Change OTP - Gate Pass"
        message = "Use this OTP to change your password:"
    elif purpose == "first_login":
        title = "First Login OTP - Gate Pass"
        message = "Use this OTP for first-time login:"
    else:  # forgot_password
        title = "Password Reset OTP - Gate Pass"
        message = "Use this OTP to reset your password:"
    
    return f"""
    <html>
      <body style="font-family: Arial, sans-serif; background:#f4f6fb; padding:30px;">
        <div style="max-width:600px; margin:auto; background:white; border-radius:14px; padding:40px; box-shadow:0 10px 30px rgba(0,0,0,0.15);">
          <div style="text-align:center; margin-bottom:20px;">
            <img src="cid:logo" style="width:120px; margin-bottom:10px;" />
          </div>
          
          <h2 style="color:#2b5cff;text-align:center;margin-bottom:25px;">
            {title}
          </h2>
          
          <p>Hello <b>{user_name}</b>,</p>
          <p>{message}</p>
          
          <h1 style="font-size:32px;letter-spacing:10px;color:#000;background:#f5f7fa;padding:15px;text-align:center;border-radius:8px;margin:25px 0;">
            {otp}
          </h1>
          
          <p><small>Valid for 10 minutes • SVR Engineering College Gate Pass</small></p>
          
          <p style="color: #ff0000; font-weight: bold;">
            ⚠️ If you didn't request this password change, please contact the administrator immediately.
          </p>
          
          <hr style="margin:30px 0;">
          <p style="font-size:12px;color:gray;text-align:center;">
            SVR Engineering College Gate Pass System
          </p>
        </div>
      </body>
    </html>
    """

# In your views.py, add these debug prints to the function:


@api_view(['POST'])
@csrf_exempt
def send_otp_for_password_change_ultrafast(request):
    """ULTRA-FAST OTP SEND - Complete working version"""
    try:
        print("=" * 60)
        print("🚀 send_otp_for_password_change_ultrafast CALLED!")
        print("=" * 60)

        body = request.body
        if not body:
            return Response({"status": False, "message": "Empty request"})

        data = json.loads(body)
        empid = data.get('empid', '').strip()

        if not empid:
            return Response({"status": False, "message": "Employee ID required"})

        print(f"🎯 Processing OTP request for empid: {empid}")

        try:
            user = Login.objects.get(empid=empid)
        except Login.DoesNotExist:
            return Response({"status": False, "message": "Employee not found"})

        # STEP 1: Generate OTP
        otp = generate_otp_instantly()
        print(f"🔐 Generated OTP: {otp}")

        # STEP 2: SAVE OTP IN DATABASE
        user.otp = otp
        user.otp_created_at = timezone.now()
        user.save(update_fields=['otp', 'otp_created_at'])

        # STEP 3: SAVE OTP IN CACHE
        cache_key = f"otp_{empid}"
        _OTP_CACHE[cache_key] = {
            "otp": otp,
            "created_at": timezone.now()
        }

        # STEP 4: SEND EMAIL using the new function
        send_email_async_ultra_fast(
            subject=f"Password Change OTP - Gate Pass",
            recipient_email=user.email,
            empid=empid,
            otp=otp,  # Pass the actual OTP
            user_name=user.empname
        )

        print(f"✅ OTP SAVED & EMAIL QUEUED for {empid}")
        print(f"📧 Email queued for: {user.email}")
        print(f"🔐 ACTUAL OTP: {otp}")

        return Response({
            "status": True,
            "message": "OTP generated and email sent",
            "empid": empid,
            "email": user.email,
            "empname": user.empname,
            "debug_info": f"Check console for OTP: {otp}"
        })

    except Exception as e:
        print(f"❌ Critical error: {str(e)}")
        import traceback
        traceback.print_exc()
        return Response({"status": False, "message": "System error"})

@api_view(['POST'])
@csrf_exempt
def verify_otp_for_password_change_ultrafast(request):
    """ULTRA-FAST OTP VERIFICATION - Checks cache first, then DB"""
    try:
        body = request.body
        if not body:
            return Response({"status": False, "message": "Empty request"})
        
        data = json.loads(body)
        empid = data.get("empid", "").strip()
        otp_input = data.get("otp", "").strip()
        
        print(f"🔍 Verifying OTP for {empid}, input: {otp_input}")
        
        if not empid or not otp_input:
            return Response({"status": False, "message": "EmpID and OTP required"})
        
        cache_key = f"otp_{empid}"
        
        # STEP 1: Check cache first (instant)
        if cache_key in _OTP_CACHE:
            cached_data = _OTP_CACHE[cache_key]
            
            print(f"🔍 Found in cache: {cached_data['otp']}")
            
            # Check expiration (10 minutes)
            if timezone.now() > cached_data['created_at'] + timedelta(minutes=10):
                del _OTP_CACHE[cache_key]
                print(f"⏰ OTP expired in cache for {empid}")
                return Response({"status": False, "message": "OTP expired"})
            
            if cached_data['otp'] == otp_input:
                print(f"✅ OTP verified via cache for {empid}")
                # Get user info
                user = Login.objects.only('empname', 'email', 'role', 'department').get(empid=empid)
                
                # Clear cache
                del _OTP_CACHE[cache_key]
                
                # Clear DB OTP
                user.otp = None
                user.otp_created_at = None
                user.save(update_fields=['otp', 'otp_created_at'])
                
                return Response({
                    "status": True,
                    "message": "OTP verified successfully",
                    "empname": user.empname,
                    "email": user.email,
                    "role": user.role,
                    "department": user.department
                })
        
        # STEP 2: Fallback to database check
        print(f"🔍 Checking database for OTP of {empid}")
        try:
            user = Login.objects.only('otp', 'otp_created_at', 'empname', 'email', 'role', 'department').get(empid=empid)
            
            print(f"🔍 DB OTP: {user.otp}, Created at: {user.otp_created_at}")
            
            if not user.otp:
                return Response({"status": False, "message": "No OTP found"})
            
            if not user.otp_created_at or timezone.now() > user.otp_created_at + timedelta(minutes=10):
                user.otp = None
                user.otp_created_at = None
                user.save(update_fields=['otp', 'otp_created_at'])
                return Response({"status": False, "message": "OTP expired"})
            
            if user.otp == otp_input:
                print(f"✅ OTP verified via database for {empid}")
                # Clear OTP
                user.otp = None
                user.otp_created_at = None
                user.save(update_fields=['otp', 'otp_created_at'])
                
                # Clear from cache if exists
                _OTP_CACHE.pop(cache_key, None)
                
                return Response({
                    "status": True,
                    "message": "OTP verified successfully",
                    "empname": user.empname,
                    "email": user.email,
                    "role": user.role,
                    "department": user.department
                })
            else:
                print(f"❌ Invalid OTP for {empid}")
                return Response({"status": False, "message": "Invalid OTP"})
                
        except Login.DoesNotExist:
            print(f"❌ User not found: {empid}")
            return Response({"status": False, "message": "User not found"})
            
    except Exception as e:
        logger.error(f"OTP verify error: {str(e)}")
        print(f"❌ Verification error: {str(e)}")
        return Response({"status": False, "message": "Verification error"})

@api_view(['POST'])
@csrf_exempt
def resend_otp_ultrafast(request):
    """Resend OTP using ultra-fast method"""
    try:
        body = request.body
        if not body:
            return Response({"status": False, "message": "Empty request"})
        
        data = json.loads(body)
        empid = data.get('empid', '').strip()
        
        if not empid:
            return Response({"status": False, "message": "Employee ID required"})
        
        print(f"🔄 Resending OTP for empid: {empid}")
        
        # Call the same function as initial send
        return send_otp_for_password_change_ultrafast(request)
        
    except Exception as e:
        logger.error(f"Resend OTP error: {str(e)}")
        return Response({"status": False, "message": "Resend failed"})

# ============================================================================
# HELPER FUNCTIONS
# ============================================================================

def send_email_with_logo(subject, html_content, recipient_email, user_name=None):
    """Helper function to send email with logo"""
    try:
        msg = EmailMultiAlternatives(
            subject=subject,
            body="",  # Plain text version
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[recipient_email],
        )
        msg.attach_alternative(html_content, "text/html")
        
        # Attach logo
        logo_path = os.path.join(settings.BASE_DIR, "app1/static/app1/svr_logo.png")
        if os.path.exists(logo_path):
            with open(logo_path, "rb") as f:
                img = MIMEImage(f.read())
                img.add_header("Content-ID", "<logo>")
                img.add_header("Content-Disposition", "inline", filename="logo.png")
                msg.attach(img)
        else:
            logger.warning(f"Logo file not found at: {logo_path}")
            print(f"⚠️ Logo file not found at: {logo_path}")
        
        msg.send()
        logger.info(f"✅ Email sent successfully to {recipient_email}")
        print(f"✅ Email sent successfully to {recipient_email}")
        return True
    except Exception as e:
        logger.error(f"❌ Failed to send email to {recipient_email}: {str(e)}")
        print(f"❌ Failed to send email to {recipient_email}: {str(e)}")
        return False

def create_email_template(title, user_name, otp=None, message=None, is_password_change=False):
    """Create email HTML template"""
    if otp:
        otp_section = f"""
        <p>Your One-Time Password (OTP) is:</p>
        <h1 style="
            text-align:center;
            letter-spacing:6px;
            color:#000;
            background:#f4f6fb;
            padding:18px;
            border-radius:10px;
            margin:30px 0;
        ">
            {otp}
        </h1>
        <p>This OTP is valid for <b>10 minutes</b>.</p>
        """
    else:
        otp_section = ""
    
    if message:
        message_section = f"<p>{message}</p>"
    else:
        message_section = ""
    
    if is_password_change:
        security_warning = """
        <p style="color: #ff0000; font-weight: bold;">
            ⚠️ If you didn't request this password change, please contact the administrator immediately.
        </p>
        """
    else:
        security_warning = ""
    
    return f"""
    <html>
      <body style="font-family: Arial, sans-serif; background:#f4f6fb; padding:30px;">
        <div style="
            max-width:600px;
            margin:auto;
            background:white;
            border-radius:14px;
            padding:40px;
            box-shadow:0 10px 30px rgba(0,0,0,0.15);
        ">
          <div style="text-align:center; margin-bottom:20px;">
            <img src="cid:logo" style="width:120px; margin-bottom:10px;" />
          </div>

          <h2 style="color:#2b5cff;text-align:center;margin-bottom:25px;">
            {title}
          </h2>

          <p>Hello <b>{user_name}</b>,</p>
          {message_section}
          {otp_section}
          {security_warning}

          <p>If you did not request this, please ignore.</p>

          <hr style="margin:30px 0;">

          <p style="font-size:12px;color:gray;text-align:center;">
            SVR Engineering College Gate Pass System
          </p>
        </div>
      </body>
    </html>
    """

def generate_and_send_otp(user, purpose):
    """Generate and send OTP with HTML email template and college logo"""
    try:
        import random
        import base64
        from django.core.mail import EmailMultiAlternatives
        from django.conf import settings
        from django.utils import timezone
        from email.mime.image import MIMEImage
        import os
        
        print(f"\n📧 GENERATING OTP FOR: {user.empname} ({user.email})")
        print(f"Purpose: {purpose}")
        
        # Generate OTP
        otp = str(random.randint(100000, 999999))
        print(f"🔐 OTP generated: {otp}")
        
        # Save OTP to user
        user.otp = otp
        user.otp_created_at = timezone.now()
        user.save()
        print(f"✅ OTP saved to database")
        
        # Prepare email subject based on purpose
        purpose_display = purpose.replace('_', ' ').title()
        subject = f"🔐 Gate Pass App - OTP for {purpose_display}"
        
        # Get logo as base64
        logo_base64 = None
        logo_path = os.path.join(settings.BASE_DIR, 'static', 'app1', 'svr_logo.png')
        print(f"🔍 Looking for logo at: {logo_path}")
        
        if os.path.exists(logo_path):
            try:
                with open(logo_path, 'rb') as image_file:
                    encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
                    logo_base64 = f"data:image/png;base64,{encoded_string}"
                    print(f"✅ Logo found and encoded successfully")
            except Exception as e:
                print(f"❌ Error encoding logo: {e}")
        else:
            print(f"⚠️ Logo not found at: {logo_path}")
        
        # HTML Email Template with logo
        html_content = f"""
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>OTP Verification - Gate Pass App</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
                
                body {{
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    line-height: 1.6;
                    color: #1e293b;
                    margin: 0;
                    padding: 0;
                    background-color: #f8fafc;
                }}
                
                .email-container {{
                    max-width: 600px;
                    margin: 20px auto;
                    background-color: #ffffff;
                    border-radius: 24px;
                    overflow: hidden;
                    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
                }}
                
                .header {{
                    background: linear-gradient(135deg, #2563eb, #1e40af);
                    padding: 32px 24px;
                    text-align: center;
                }}
                
                .logo-container {{
                    margin-bottom: 16px;
                    display: flex;
                    justify-content: center;
                }}
                
                .college-logo {{
                    width: 100px;
                    height: 100px;
                    border-radius: 50%;
                    background-color: white;
                    padding: 10px;
                    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.2);
                    object-fit: contain;
                }}
                
                .college-name {{
                    font-size: 28px;
                    font-weight: 700;
                    color: white;
                    margin: 10px 0 5px;
                    letter-spacing: -0.5px;
                    text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.2);
                }}
                
                .college-tagline {{
                    color: rgba(255, 255, 255, 0.95);
                    font-size: 15px;
                    margin-top: 5px;
                    font-weight: 400;
                    letter-spacing: 0.5px;
                }}
                
                .content {{
                    padding: 40px 32px;
                    background-color: #ffffff;
                }}
                
                .greeting {{
                    font-size: 26px;
                    font-weight: 600;
                    color: #0f172a;
                    margin-bottom: 15px;
                }}
                
                .user-name {{
                    color: #2563eb;
                    font-weight: 700;
                    
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                }}
                
                .message-box {{
                    background: linear-gradient(135deg, #f8fafc, #f1f5f9);
                    border-radius: 20px;
                    padding: 35px 25px;
                    margin: 30px 0;
                    text-align: center;
                    border: 2px solid #e2e8f0;
                    box-shadow: 0 10px 20px -10px rgba(0, 0, 0, 0.1);
                }}
                
                .otp-label {{
                    font-size: 16px;
                    color: #475569;
                    text-transform: uppercase;
                    letter-spacing: 3px;
                    margin-bottom: 15px;
                    font-weight: 500;
                }}
                
                .otp-code {{
                    font-size: 52px;
                    font-weight: 800;
                    letter-spacing: 10px;
                    color: #1e293b;
                    background: linear-gradient(135deg, #2563eb, #1e40af);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    background-clip: text;
                    margin: 15px 0;
                    font-family: 'Courier New', monospace;
                    text-shadow: 2px 2px 4px rgba(37, 99, 235, 0.2);
                }}
                
                .otp-timer {{
                    display: inline-block;
                    background: linear-gradient(135deg, #fee2e2, #fecaca);
                    color: #dc2626;
                    padding: 10px 22px;
                    border-radius: 50px;
                    font-size: 15px;
                    font-weight: 600;
                    margin-top: 15px;
                    border: 1px solid #fca5a5;
                }}
                
                .info-section {{
                    background-color: #f8fafc;
                    border-radius: 16px;
                    padding: 25px;
                    margin: 30px 0;
                    border-left: 5px solid #2563eb;
                    box-shadow: 0 4px 6px -2px rgba(0, 0, 0, 0.05);
                }}
                
                .info-title {{
                    font-weight: 700;
                    color: #0f172a;
                    margin-bottom: 15px;
                    font-size: 18px;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }}
                
                .info-list {{
                    margin: 0;
                    padding-left: 20px;
                    color: #334155;
                }}
                
                .info-list li {{
                    margin-bottom: 10px;
                    font-size: 15px;
                }}
                
                .info-list strong {{
                    color: #2563eb;
                    font-weight: 600;
                }}
                
                .security-note {{
                    background: linear-gradient(135deg, #fff7ed, #ffedd5);
                    border-radius: 12px;
                    padding: 20px;
                    margin: 25px 0;
                    border-left: 5px solid #f97316;
                }}
                
                .security-note p {{
                    color: #7b341e;
                    margin: 0;
                    font-size: 15px;
                    line-height: 1.6;
                }}
                
                .security-note strong {{
                    color: #c2410c;
                }}
                
                .instructions {{
                    background: linear-gradient(135deg, #eff6ff, #dbeafe);
                    border-radius: 16px;
                    padding: 25px;
                    margin: 30px 0;
                    border: 1px solid #bfdbfe;
                }}
                
                .instructions p {{
                    margin: 8px 0;
                    color: #1e40af;
                    font-size: 15px;
                }}
                
                .instructions-title {{
                    font-weight: 700;
                    color: #1e3a8a;
                    margin-bottom: 15px;
                    font-size: 18px;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }}
                
                .footer {{
                    background: linear-gradient(135deg, #1e293b, #0f172a);
                    padding: 35px 25px;
                    text-align: center;
                    color: #94a3b8;
                }}
                
                .footer-text {{
                    font-size: 14px;
                    line-height: 1.8;
                    margin: 8px 0;
                }}
                
                .footer a {{
                    color: #60a5fa;
                    text-decoration: none;
                    font-weight: 500;
                }}
                
                .footer a:hover {{
                    color: #93c5fd;
                    text-decoration: underline;
                }}
                
                hr {{
                    border: none;
                    height: 1px;
                    background: linear-gradient(to right, transparent, #e2e8f0, transparent);
                    margin: 30px 0;
                }}
                
                @media only screen and (max-width: 600px) {{
                    .email-container {{
                        margin: 10px;
                        border-radius: 20px;
                    }}
                    
                    .content {{
                        padding: 25px 18px;
                    }}
                    
                    .otp-code {{
                        font-size: 38px;
                        letter-spacing: 6px;
                    }}
                    
                    .college-name {{
                        font-size: 24px;
                    }}
                    
                    .college-logo {{
                        width: 80px;
                        height: 80px;
                    }}
                }}
            </style>
        </head>
        <body>
            <div class="email-container">
                <!-- Header with College Logo -->
                <div class="header">
                    <div class="logo-container">
                        {f'<img src="{logo_base64}" alt="SVR Engineering College Logo" class="college-logo">' if logo_base64 else '''
                        <svg width="100" height="100" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="background: white; border-radius: 50%; padding: 12px;">
                            <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            <path d="M2 17L12 22L22 17" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            <path d="M2 12L12 17L22 12" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            <circle cx="12" cy="12" r="2" fill="#2563eb"/>
                        </svg>
                        '''}
                    </div>
                    <h1 class="college-name">SVR ENGINEERING COLLEGE</h1>
                    <p class="college-tagline">Empowering Education, Enabling Excellence</p>
                </div>
                
                <!-- Main Content -->
                <div class="content">
                    <div class="greeting">
                        Hello <span class="user-name">{user.empname}</span> 👋
                    </div>
                    
                    <p style="color: #475569; font-size: 16px; margin-bottom: 20px;">
                        You've requested to access your Gate Pass App account. Use the verification code below to complete your <strong>{purpose_display}</strong>.
                    </p>
                    
                    <!-- OTP Box -->
                    <div class="message-box">
                        <div class="otp-label">Verification Code</div>
                        <div class="otp-code">{otp}</div>
                        <div class="otp-timer">⏰ Valid for 10 minutes only</div>
                    </div>
                    
                    
                    
                    <!-- Security Note -->
                    <div class="security-note">
                        <p>
                            <strong>🔒 IMPORTANT SECURITY NOTICE:</strong> Never share this OTP with anyone. 
                            Our team will never ask for your password or OTP. This code is valid for 10 minutes only.
                        </p>
                    </div>
                    
                    
                    
                    <hr>
                    
                    <p style="color: #64748b; font-size: 14px; font-style: italic; text-align: center;">
                        If you didn't request this OTP, please ignore this email or contact the administrator.
                    </p>
                </div>
                
                <!-- Footer -->
                <div class="footer">
                    <div style="margin-bottom: 20px;">
                        <span style="color: #fbbf24; font-size: 18px;">SVR Engineering College</span>
                    </div>
                    <div class="footer-text">
                        📍 Nandyal, Andhra Pradesh - 518501
                    </div>
                    <div class="footer-text">
                        📧 support@svrec.ac.in | 📞 +91 XXXXXXXXXX
                    </div>
                    <div style="margin: 20px 0;">
                        <a href="#" style="margin: 0 10px;">About</a>
                        <a href="#" style="margin: 0 10px;">Privacy</a>
                        <a href="#" style="margin: 0 10px;">Contact</a>
                    </div>
                    <div class="footer-text" style="border-top: 1px solid #334155; padding-top: 20px; margin-top: 20px;">
                        © {timezone.now().year} SVR Engineering College. All rights reserved.<br>
                        This is an automated message, please do not reply.
                    </div>
                </div>
            </div>
        </body>
        </html>
        """
        
        # Plain text fallback
        text_content = f"""
╔══════════════════════════════════════════════════════════╗
║              SVR ENGINEERING COLLEGE                      ║
║              Gate Pass App - OTP Verification             ║
╚══════════════════════════════════════════════════════════╝

Hello {user.empname},

Your One-Time Password (OTP) for {purpose_display} is: {otp}

⏰ This OTP is valid for 10 minutes.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
If you didn't request this OTP, please ignore this email.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SVR Engineering College
Nandyal, Andhra Pradesh - 518501
support@svrec.ac.in

© {timezone.now().year} SVR Engineering College. All rights reserved.
This is an automated message, please do not reply.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        """
        
        print(f"📧 Sending HTML email to: {user.email}")
        print(f"📧 From: {settings.EMAIL_HOST_USER}")
        print(f"📧 Subject: {subject}")
        
        # Create email with HTML and plain text alternatives
        email = EmailMultiAlternatives(
            subject=subject,
            body=text_content,
            from_email=settings.EMAIL_HOST_USER,
            to=[user.email],
        )
        
        # Attach HTML content
        email.attach_alternative(html_content, "text/html")
        
        # Send email
        email_sent = email.send(fail_silently=False)
        
        print(f"✅ Email send result: {email_sent}")
        
        if email_sent:
            print(f"✅ Email sent successfully to {user.email}")
            print(f"🔐 OTP for {user.empname}: {otp}")
        else:
            print(f"⚠️ Email sending returned: {email_sent}")
            
        return email_sent == 1, otp
        
    except Exception as e:
        print(f"❌ Error in generate_and_send_otp: {str(e)}")
        import traceback
        traceback.print_exc()
        return False, None
# ============================================================================
# MAIN AUTHENTICATION FUNCTIONS
# ============================================================================

@api_view(['POST'])
def login_view(request):
    """Handle user login"""
    print("\n" + "="*50)
    print("🔐 LOGIN VIEW CALLED")
    print(f"Request method: {request.method}")
    print(f"Request data: {request.data}")
    
    empid = request.data.get('empid')
    password = request.data.get('password')
    
    print(f"EmpID received: '{empid}'")
    print(f"Password received: '{password}'")

    if not empid or not password:
        print("❌ Missing empid or password")
        return Response({"status": False, "message": "EmpID and Password required"})

    try:
        print(f"🔍 Looking up user with empid: '{empid}'")
        user = Login.objects.get(empid=empid)
        print(f"✅ User found: {user.empname}")
        print(f"   Role: {user.role}")
        print(f"   Email: {user.email}")
        print(f"   Stored password: '{user.password}'")
        print(f"   Password equals empid? {user.password == empid}")

        # ✅ FIRST TIME LOGIN (password equals empid)
        if user.password == empid:
            print("🔄 First time login detected - sending OTP")
            email_sent, otp = generate_and_send_otp(user, "first_login")
            
            print(f"   Email sent: {email_sent}")
            print(f"   OTP generated: {otp}")
            
            if not email_sent:
                print("❌ Failed to send OTP email")
                return Response({
                    "status": False,
                    "message": "Failed to send OTP email. Please try again."
                })

            response_data = {
                "status": "otp",
                "message": "OTP sent to your email for first-time login",
                "empid": empid,
                "email": user.email,
                "empname": user.empname
            }
            print(f"📤 Returning OTP response: {response_data}")
            return Response(response_data)

        # ✅ CHECK PASSWORD FOR REGULAR LOGIN
        if user.password != password:
            print("❌ Invalid password")
            print(f"   Expected: '{user.password}'")
            print(f"   Received: '{password}'")
            return Response({"status": False, "message": "Invalid password"})

        # ✅ NORMAL LOGIN - SUCCESS
        response_data = {
            "status": True,
            "message": "Login successful",
            "role": user.role,
            "department": user.department,
            "empname": user.empname,
            "email": user.email,
            "empid": user.empid  # Use user.empid instead of empid variable
        }
        print(f"📤 Returning success response: {response_data}")
        return Response(response_data)

    except Login.DoesNotExist:
        print(f"❌ User not found with empid: '{empid}'")
        return Response({
            "status": False,
            "message": "Employee not found. Please contact administrator."
        })
    except Exception as e:
        print(f"❌ Unexpected error: {str(e)}")
        import traceback
        traceback.print_exc()
        return Response({
            "status": False,
            "message": f"Server error: {str(e)}"
        })
        
@api_view(['POST'])
def verify_otp(request):
    """Verify OTP for first-time login"""
    empid = request.data.get("empid")
    otp = request.data.get("otp")

    if not empid or not otp:
        return Response({"status": False, "message": "EmpID and OTP required"})

    try:
        user = Login.objects.get(empid=empid)
        
        # Check if OTP exists
        if not user.otp:
            return Response({"status": False, "message": "No OTP found. Please request a new one."})
        
        # Check OTP expiration (10 minutes)
        if not user.otp_created_at or timezone.now() > user.otp_created_at + timedelta(minutes=10):
            user.otp = None
            user.otp_created_at = None
            user.save()
            return Response({"status": False, "message": "OTP has expired. Please request a new one."})
        
        # Verify OTP
        if user.otp == otp:
            # Clear OTP after successful verification
            user.otp = None
            user.otp_created_at = None
            user.save()
            return Response({
                "status": True,
                "message": "OTP verified successfully",
                "empname": user.empname,
                "email": user.email,
                "role": user.role,
                "department": user.department
            })
        else:
            return Response({"status": False, "message": "Invalid OTP"})

    except Login.DoesNotExist:
        return Response({"status": False, "message": "User not found"})

@api_view(['POST'])
def change_password(request):
    """Change password after first-time OTP verification"""
    empid = request.data.get("empid")
    new_password = request.data.get("password")

    if not empid or not new_password:
        return Response({"status": False, "message": "All fields are required"})

    try:
        user = Login.objects.get(empid=empid)

        # Check if password is same as empid
        if new_password == empid:
            return Response({"status": False, "message": "Password cannot be same as Employee ID"})

        # Update password
        user.password = new_password
        user.save()

        return Response({
            "status": True, 
            "message": "Password changed successfully. You can now login with your new password."
        })

    except Login.DoesNotExist:
        return Response({"status": False, "message": "User not found"})

@api_view(['POST'])
def forgot_password(request):
    """Handle forgot password request"""
    empid = request.data.get("empid")

    if not empid:
        return Response({"status": False, "message": "EmpID is required"})

    try:
        user = Login.objects.get(empid=empid)
        
        email_sent, otp = generate_and_send_otp(user, "forgot_password")
        
        if not email_sent:
            return Response({
                "status": False,
                "message": "Failed to send OTP email. Please try again."
            })

        return Response({
            "status": True,
            "message": "OTP sent to your registered email",
            "empid": empid,
            "email": user.email,
            "empname": user.empname
        })

    except Login.DoesNotExist:
        logger.warning(f"Forgot password attempt for non-existent empid: {empid}")
        return Response({"status": False, "message": "Employee not found"})

# ============================================================================
# COMPATIBILITY FUNCTIONS
# ============================================================================

@api_view(['POST'])
def send_otp_for_password_change(request):
    """Send OTP for password change request from dashboard"""
    empid = request.data.get('empid')
    
    if not empid:
        return Response({"status": False, "message": "Employee ID is required"})
    
    try:
        user = Login.objects.get(empid=empid)
        
        email_sent, otp = generate_and_send_otp(user, "password_change")
        
        if not email_sent:
            return Response({
                "status": False,
                "message": "Failed to send OTP email. Please check your email configuration or try again."
            })

        return Response({
            "status": True,
            "message": "OTP sent to your registered email",
            "empid": empid,
            "email": user.email,
            "empname": user.empname,
            "role": user.get_role_display(),
            "department": user.department
        })
        
    except Login.DoesNotExist:
        logger.error(f"send_otp_for_password_change: Employee not found - {empid}")
        return Response({"status": False, "message": "Employee not found"})
    except Exception as e:
        logger.error(f"Error in send_otp_for_password_change: {str(e)}")
        return Response({"status": False, "message": f"Error: {str(e)}"})

@api_view(['POST'])
def verify_otp_for_password_change(request):
    """Verify OTP for password change from dashboard"""
    empid = request.data.get("empid")
    otp = request.data.get("otp")
    
    if not empid or not otp:
        return Response({"status": False, "message": "EmpID and OTP are required"})
    
    try:
        user = Login.objects.get(empid=empid)
        
        # Check if OTP exists
        if not user.otp:
            return Response({"status": False, "message": "No OTP found. Please request a new one."})
        
        # Check OTP expiration
        if not user.otp_created_at or timezone.now() > user.otp_created_at + timedelta(minutes=10):
            user.otp = None
            user.otp_created_at = None
            user.save()
            return Response({"status": False, "message": "OTP has expired. Please request a new one."})
        
        # Verify OTP
        if user.otp == otp:
            # Keep OTP for password change step
            return Response({
                "status": True,
                "message": "OTP verified successfully",
                "empname": user.empname,
                "email": user.email,
                "role": user.get_role_display(),
                "department": user.department
            })
        else:
            return Response({"status": False, "message": "Invalid OTP"})
            
    except Login.DoesNotExist:
        return Response({"status": False, "message": "User not found"})

@api_view(['POST'])
def resend_otp_for_password_change(request):
    """Resend OTP for password change"""
    empid = request.data.get("empid")
    
    if not empid:
        return Response({"status": False, "message": "Employee ID is required"})
    
    try:
        user = Login.objects.get(empid=empid)
        
        email_sent, otp = generate_and_send_otp(user, "password_change")
        
        if not email_sent:
            return Response({
                "status": False,
                "message": "Failed to resend OTP email. Please try again."
            })

        return Response({
            "status": True,
            "message": "New OTP sent to your email",
            "empid": empid,
            "email": user.email,
            "empname": user.empname
        })
        
    except Login.DoesNotExist:
        return Response({"status": False, "message": "Employee not found"})

# ============================================================================
# PASSWORD UPDATE FUNCTION
# ============================================================================


@api_view(['POST'])
@csrf_exempt
def update_password_from_dashboard(request):
    """Password update for dashboard - NO OTP required"""
    try:
        print("=" * 60)
        print("🔄 update_password_from_dashboard CALLED!")
        print("=" * 60)
        
        # Parse JSON data properly
        try:
            # For Django REST framework, request.data works for both form and JSON
            data = request.data
        except:
            # Fallback to parsing request.body
            data = json.loads(request.body) if request.body else {}
        
        empid = data.get("empid", "").strip()
        new_password = data.get("new_password", "").strip()
        confirm_password = data.get("confirm_password", "").strip()
        
        print(f"📥 Received data: empid={empid}")
        print(f"📥 new_password present: {'Yes' if new_password else 'No'}")
        print(f"📥 confirm_password present: {'Yes' if confirm_password else 'No'}")
        
        # Fast validation
        if not empid:
            print("❌ Missing empid")
            return Response({"status": False, "message": "Employee ID is required"})
        
        if not new_password:
            print("❌ Missing new_password")
            return Response({"status": False, "message": "New password is required"})
        
        if not confirm_password:
            print("❌ Missing confirm_password")
            return Response({"status": False, "message": "Confirm password is required"})
        
        if new_password != confirm_password:
            print("❌ Passwords don't match")
            return Response({"status": False, "message": "Passwords don't match"})
        
        if len(new_password) < 6:
            print("❌ Password too short")
            return Response({"status": False, "message": "Password must be at least 6 characters"})
        
        try:
            user = Login.objects.get(empid=empid)
            print(f"✅ User found: {user.empname}")
            print(f"📧 User email: {user.email}")
            
            # Check if password is same as empid
            if new_password == empid:
                print("❌ Password cannot be same as EmpID")
                return Response({"status": False, "message": "Password cannot be same as Employee ID"})
            
            # Check if same as current password
            if new_password == user.password:
                print("❌ Password cannot be same as current password")
                return Response({"status": False, "message": "New password cannot be same as current password"})
            
            # Update password
            user.password = new_password
            user.save()
            
            print(f"✅ Password updated successfully for: {empid}")
            print("=" * 60)
            
            return Response({
                "status": True,
                "message": "Password updated successfully!"
            })
            
        except Login.DoesNotExist:
            print(f"❌ User not found: {empid}")
            return Response({"status": False, "message": "User not found"})
            
    except Exception as e:
        print(f"❌ Error in update_password_from_dashboard: {str(e)}")
        import traceback
        traceback.print_exc()
        return Response({"status": False, "message": f"System error: {str(e)}"})
# ============================================================================
# UTILITY FUNCTIONS
# ============================================================================

@api_view(['GET'])
def get_user_details(request, empid):
    """Get user details for dashboard"""
    try:
        user = Login.objects.get(empid=empid)
        
        return Response({
            "status": True,
            "data": {
                "empname": user.empname,
                "email": user.email,
                "role": user.role,
                "department": user.department,
                "display_role": user.get_role_display()
            }
        })
        
    except Login.DoesNotExist:
        return Response({"status": False, "message": "User not found"})

@api_view(['POST'])
def validate_current_password(request):
    """Validate current password before allowing password change"""
    empid = request.data.get("empid")
    current_password = request.data.get("current_password")
    
    if not empid or not current_password:
        return Response({"status": False, "message": "Employee ID and current password are required"})
    
    try:
        user = Login.objects.get(empid=empid)
        
        if user.password != current_password:
            return Response({"status": False, "message": "Current password is incorrect"})
        
        return Response({"status": True, "message": "Password verified"})
        
    except Login.DoesNotExist:
        return Response({"status": False, "message": "User not found"})

@api_view(['POST'])
@csrf_exempt
def get_previous_password(request):
    """Get previous password check"""
    try:
        # Parse JSON properly
        try:
            data = request.data
        except:
            data = json.loads(request.body) if request.body else {}
        
        empid = data.get('empid', '').strip()
        
        if not empid:
            return Response({"status": False, "message": "Employee ID required"})
        
        # Fast DB query
        try:
            user = Login.objects.only('password').get(empid=empid)
            return Response({
                "status": True,
                "previous_password": user.password
            })
        except Login.DoesNotExist:
            return Response({"status": False, "message": "User not found"})
            
    except Exception as e:
        return Response({"status": False, "message": str(e)})

@api_view(['POST'])
@csrf_exempt
def test_email_config(request):
    """Test email configuration"""
    try:
        data = json.loads(request.body)
        test_email = data.get('email')
        
        if not test_email:
            return Response({"status": False, "message": "Email required"})
        
        # Test with a simple email
        test_content = """
        <div style="padding:20px; text-align:center;">
            <h3 style="color:#2b5cff;">Email Test - Gate Pass System</h3>
            <p>If you receive this email, your email configuration is working correctly.</p>
            <p><small>SVR Engineering College Gate Pass System</small></p>
        </div>
        """
        
        msg = EmailMultiAlternatives(
            subject="Test Email - Gate Pass System",
            body="Test email body",
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[test_email],
        )
        msg.attach_alternative(test_content, "text/html")
        
        # Try to send
        msg.send(fail_silently=False)
        
        return Response({
            "status": True,
            "message": f"Test email sent to {test_email}"
        })
        
    except Exception as e:
        return Response({
            "status": False,
            "message": f"Email test failed: {str(e)}"
        })
    # Add to views.py
@api_view(['POST'])
@csrf_exempt
def debug_otp_send(request):
    """Debug endpoint for OTP sending"""
    print("=" * 60)
    print("🔧 DEBUG OTP SEND ENDPOINT CALLED")
    print("=" * 60)
    
    try:
        body = request.body
        data = json.loads(body)
        empid = data.get('empid', '').strip()
        
        print(f"📋 Received empid: {empid}")
        
        # Try to find user
        try:
            user = Login.objects.get(empid=empid)
            print(f"✅ User found: {user.empname}")
            print(f"📧 User email: {user.email}")
            print(f"👤 User role: {user.role}")
            
            # Generate OTP
            otp = str(random.randint(100000, 999999))
            print(f"🔐 Generated OTP: {otp}")
            
            # Update user
            user.otp = otp
            user.otp_created_at = timezone.now()
            user.save()
            
            return Response({
                "status": True,
                "message": "Debug - OTP generated and saved",
                "empid": empid,
                "email": user.email,
                "empname": user.empname,
                "otp": otp
            })
            
        except Login.DoesNotExist:
            print(f"❌ User not found: {empid}")
            return Response({
                "status": False,
                "message": f"User with empid {empid} not found"
            })
            
    except Exception as e:
        print(f"❌ Error: {str(e)}")
        return Response({
            "status": False,
            "message": f"Error: {str(e)}"
        })
    # ============================================================================
# GATE PASS REQUEST FORM FUNCTIONS
# ============================================================================

@api_view(['POST'])
@csrf_exempt
def create_gate_pass(request):
    """Create a new gate pass request"""
    try:
        print("=" * 60)
        print("🚀 CREATE GATE PASS REQUEST RECEIVED")
        print("=" * 60)
        
        # Get data from request
        data = json.loads(request.body)
        print(f"📦 Received data: {json.dumps(data, indent=2)}")
        
        # Extract required fields
        empid = data.get('employeeId', '').strip()
        empname = data.get('employeeName', '').strip()
        purpose = data.get('purpose', '').strip()
        date = data.get('date', '')
        out_time = data.get('outTime', '')
        in_time = data.get('inTime', '')
        
        # Validate required fields
        if not empid or not empname or not purpose or not date or not out_time or not in_time:
            print("❌ Missing required fields")
            return Response({
                "status": False,
                "message": "All required fields must be filled: Employee ID, Name, Purpose, Date, Out Time, In Time"
            })
        
        # Validate time logic
        if out_time >= in_time:
            print("❌ Time validation failed: In Time must be after Out Time")
            return Response({
                "status": False,
                "message": "In Time must be after Out Time"
            })
        
        # Check if employee exists in database
        try:
            user = Login.objects.get(empid=empid)
            print(f"✅ Employee found: {user.empname}")
        except Login.DoesNotExist:
            print(f"⚠️ Employee ID {empid} not found in database, but proceeding with form data")
            # If not found, still proceed - maybe it's a visitor pass
        
        # TODO: If you have a GatePass model, save to database here
        # Example:
        # gate_pass = GatePass.objects.create(
        #     employee_id=empid,
        #     employee_name=empname,
        #     department=data.get('department', ''),
        #     purpose=purpose,
        #     date=date,
        #     out_time=out_time,
        #     in_time=in_time,
        #     visitor_name=data.get('visitorName', ''),
        #     visitor_phone=data.get('visitorPhone', ''),
        #     visitor_email=data.get('visitorEmail', ''),
        #     vehicle_number=data.get('vehicleNumber', ''),
        #     items_carrying=data.get('itemsCarrying', ''),
        #     remarks=data.get('remarks', ''),
        #     status='pending',
        #     submitted_by=data.get('submittedBy', empid),
        #     submitted_role=data.get('submittedRole', '')
        # )
        
        # For now, just return success
        print(f"✅ Gate pass request created successfully for {empname}")
        print(f"📅 Date: {date}, ⏰ Time: {out_time} to {in_time}")
        print(f"📋 Purpose: {purpose[:50]}...")
        
        return Response({
            "status": True,
            "message": "Gate pass request submitted successfully!",
            "data": {
                "request_id": str(random.randint(100000, 999999)),  # Replace with actual ID
                "employee_name": empname,
                "employee_id": empid,
                "date": date,
                "out_time": out_time,
                "in_time": in_time,
                "status": "pending",
                "timestamp": timezone.now().isoformat()
            }
        })
        
    except json.JSONDecodeError:
        print("❌ Invalid JSON received")
        return Response({
            "status": False,
            "message": "Invalid request format"
        })
    except Exception as e:
        print(f"❌ Error creating gate pass: {str(e)}")
        import traceback
        traceback.print_exc()
        return Response({
            "status": False,
            "message": f"Error submitting request: {str(e)}"
        })

@api_view(['GET'])
def get_employee_details(request, empid):
    """Get employee details for auto-filling form"""
    try:
        print(f"🔍 Fetching details for empid: {empid}")
        
        user = Login.objects.get(empid=empid)
        
        return Response({
            "status": True,
            "data": {
                "empname": user.empname,
                "empid": user.empid,
                "email": user.email,
                "role": user.role,
                "department": user.department,
                "phone": getattr(user, 'phone', ''),  # If you have phone field
                "designation": getattr(user, 'designation', '')  # If you have designation field
            }
        })
        
    except Login.DoesNotExist:
        print(f"❌ Employee not found: {empid}")
        return Response({
            "status": False,
            "message": "Employee not found"
        })
    except Exception as e:
        print(f"❌ Error fetching employee details: {str(e)}")
        return Response({
            "status": False,
            "message": f"Error fetching details: {str(e)}"
        })

@api_view(['GET'])
def check_gate_pass_status(request, empid):
    """Check if employee has pending/active gate passes"""
    try:
        # TODO: Query your GatePass model here
        # Example:
        # active_passes = GatePass.objects.filter(
        #     employee_id=empid,
        #     date=date.today(),
        #     status__in=['pending', 'approved']
        # ).count()
        
        # For now, return dummy data
        return Response({
            "status": True,
            "has_active_passes": False,
            "active_pass_count": 0,
            "message": "No active gate passes found"
        })
        
    except Exception as e:
        return Response({
            "status": False,
            "message": f"Error checking status: {str(e)}"
        })

@api_view(['POST'])
@csrf_exempt
def validate_gate_pass_data(request):
    """Validate gate pass data before submission"""
    try:
        data = json.loads(request.body)
        
        # Get time fields
        out_time = data.get('outTime', '')
        in_time = data.get('inTime', '')
        date = data.get('date', '')
        
        errors = []
        
        # Check if date is today or future
        if date:
            try:
                from datetime import datetime
                pass_date = datetime.strptime(date, '%Y-%m-%d').date()
                today = datetime.now().date()
                
                if pass_date < today:
                    errors.append("Date cannot be in the past")
            except ValueError:
                errors.append("Invalid date format")
        
        # Check time validation
        if out_time and in_time:
            if out_time >= in_time:
                errors.append("In Time must be after Out Time")
        
        # Check if required fields are present
        required_fields = ['employeeId', 'employeeName', 'purpose']
        for field in required_fields:
            if not data.get(field, '').strip():
                errors.append(f"{field.replace('Id', ' ID').replace('Name', ' Name')} is required")
        
        if errors:
            return Response({
                "status": False,
                "message": "Validation failed",
                "errors": errors
            })
        
        return Response({
            "status": True,
            "message": "Data validation successful"
        })
        
    except Exception as e:
        return Response({
            "status": False,
            "message": f"Validation error: {str(e)}"
        })
    
@csrf_exempt
@login_required
def get_hod_reports_data(request):
    """
    Get reports data for HOD's department with staff filtering
    URL: /api/get-hod-reports-data/?year=2024&month=2&staff_id=all
    """
    try:
        # Get current logged-in user (HOD)
        user = request.user
        
        if not hasattr(user, 'role') or user.role.lower() != 'hod':
            return JsonResponse({
                'status': False,
                'message': 'Access denied. Only HODs can access.'
            }, status=403)
        
        # Get query parameters
        year = int(request.GET.get('year', datetime.now().year))
        month = int(request.GET.get('month', datetime.now().month))
        staff_id = request.GET.get('staff_id', 'all')
        
        # Get HOD's department
        hod_department = user.department
        
        # Get all staff from HOD's department
        department_staff = Login.objects.filter(
            department=hod_department,
            is_active=True
        ).exclude(empid=user.empid).order_by('empname')
        
        # If specific staff is selected, filter by that staff
        if staff_id != 'all':
            department_staff = department_staff.filter(empid=staff_id)
        
        # Create staff list for dropdown
        staff_list = [
            {
                'id': 'all',
                'name': 'All Staff',
                'email': '',
                'role': 'all',
                'value': 'All Staff'
            }
        ]
        
        for staff in Login.objects.filter(department=hod_department, is_active=True).exclude(empid=user.empid):
            staff_list.append({
                'id': staff.empid,
                'name': staff.empname,
                'email': staff.email,
                'role': staff.role,
                'value': staff.empname
            })
        
        # Generate sample data based on actual staff count
        base_count = len(department_staff) * 10 + (month * 5)
        approved_count = int(base_count * 0.9)
        pending_count = int(base_count * 0.05)
        rejected_count = base_count - approved_count - pending_count
        
        # Get monthly data (6 months including selected month)
        monthly_data = []
        month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        
        for i in range(5, -1, -1):  # Last 6 months
            m = month - i
            y = year
            if m <= 0:
                m += 12
                y -= 1
            
            month_outings = 80 + (len(department_staff) * 5) + (m * 3)
            month_approved = int(month_outings * 0.9)
            month_pending = int(month_outings * 0.06)
            month_rejected = month_outings - month_approved - month_pending
            
            monthly_data.append({
                'month': month_names[m-1],
                'outings': month_outings,
                'approved': month_approved,
                'pending': month_pending,
                'rejected': month_rejected
            })
        
        # Get staff outing summary based on actual department staff
        staff_outings = []
        if staff_id == 'all':
            # Show all staff in the department
            for staff in Login.objects.filter(department=hod_department, is_active=True).exclude(empid=user.empid):
                staff_outings_count = 20 + (hash(staff.empid) % 30)  # Simulate different counts
                staff_approved = int(staff_outings_count * 0.92)
                staff_pending = int(staff_outings_count * 0.05)
                staff_rejected = staff_outings_count - staff_approved - staff_pending
                
                staff_outings.append({
                    'name': staff.empname,
                    'department': staff.department,
                    'outings': staff_outings_count,
                    'approved': staff_approved,
                    'pending': staff_pending,
                    'rejected': staff_rejected
                })
        else:
            # Show only selected staff
            try:
                selected_staff = Login.objects.get(empid=staff_id, department=hod_department)
                staff_outings_count = 45
                staff_outings.append({
                    'name': selected_staff.empname,
                    'department': selected_staff.department,
                    'outings': staff_outings_count,
                    'approved': 42,
                    'pending': 2,
                    'rejected': 1
                })
            except Login.DoesNotExist:
                pass
        
        return JsonResponse({
            'status': True,
            'data': {
                'summary': {
                    'totalOutings': base_count,
                    'approved': approved_count,
                    'pending': pending_count,
                    'rejected': rejected_count
                },
                'monthlyData': monthly_data,
                'staffOutings': staff_outings,
                'filters': {
                    'year': year,
                    'month': month_names[month-1],
                    'staff': 'All Staff' if staff_id == 'all' else staff_id,
                    'department': hod_department if hod_department else 'N/A'
                },
                'staffList': staff_list  # Send staff list for dropdown
            }
        })
        
    except Exception as e:
        print(f"Error in get_hod_reports_data: {str(e)}")
        return JsonResponse({
            'status': False,
            'message': f'Error retrieving reports data: {str(e)}'
        }, status=500)


@csrf_exempt
@login_required
def get_hod_staff_list(request):
    """
    Get staff list for HOD's department dropdown
    URL: /api/get-hod-staff-list/
    """
    try:
        # Get current logged-in user (HOD)
        user = request.user
        
        # Check if user is HOD
        if not hasattr(user, 'role') or user.role.lower() != 'hod':
            return JsonResponse({
                'status': False,
                'message': 'Access denied. Only HODs can access this resource.'
            }, status=403)
        
        # Get HOD's department
        hod_department = user.department
        
        # Get all active staff from HOD's department (excluding HOD themselves)
        staff_queryset = Login.objects.filter(
            department=hod_department,
            is_active=True
        ).exclude(empid=user.empid).order_by('empname')
        
        # Format staff data for dropdown
        staff_data = [
            {
                'id': 'all',
                'name': 'All Staff',
                'email': '',
                'role': 'all',
                'value': 'All Staff',
                'department': 'All Departments'
            }
        ]
        
        for staff in staff_queryset:
            # Format name as shown in your sample data (e.g., "C. Bhavana")
            name_parts = staff.empname.split()
            if len(name_parts) >= 2:
                formatted_name = f"{name_parts[0][0]}. {name_parts[-1]}"
            else:
                formatted_name = staff.empname
            
            staff_data.append({
                'id': staff.empid,
                'name': staff.empname,
                'formatted_name': formatted_name,
                'email': staff.email,
                'role': staff.role,
                'value': formatted_name,  # This is what shows in dropdown
                'department': staff.department,
                'empid': staff.empid
            })
        
        # If no staff found besides HOD, add a message
        if len(staff_data) == 1:
            staff_data.append({
                'id': 'none',
                'name': 'No staff members found',
                'email': '',
                'role': '',
                'value': 'No staff members',
                'department': hod_department,
                'disabled': True
            })
        
        return JsonResponse({
            'status': True,
            'message': 'Staff list retrieved successfully',
            'staff_list': staff_data,
            'department': hod_department,
            'hod_name': user.empname,
            'total_staff': len(staff_data) - 1  # Exclude "All Staff" option
        })
        
    except Exception as e:
        print(f"Error in get_hod_staff_list: {str(e)}")
        return JsonResponse({
            'status': False,
            'message': f'Error retrieving staff list: {str(e)}'
        }, status=500)


@csrf_exempt
@login_required
def get_available_years_months(request):
    """
    Get available years and months for filtering
    URL: /api/get-available-years-months/
    """
    try:
        user = request.user
        
        # Get distinct years from Login creation dates
        years = Login.objects.dates('date_joined', 'year')
        year_list = [year.year for year in years]
        
        # If no years found, use default range
        if not year_list:
            current_year = datetime.now().year
            year_list = list(range(current_year - 2, current_year + 1))
        
        # Month names
        month_names = ['January', 'February', 'March', 'April', 'May', 'June',
                      'July', 'August', 'September', 'October', 'November', 'December']
        
        # Current year and month
        current_year = datetime.now().year
        current_month = datetime.now().month
        
        # Return all months
        months_list = []
        for i in range(1, 13):
            months_list.append({
                'value': i,
                'name': month_names[i-1]
            })
        
        return JsonResponse({
            'status': True,
            'years': year_list,
            'months': months_list,
            'current_year': current_year,
            'current_month': current_month
        })
        
    except Exception as e:
        print(f"Error in get_available_years_months: {str(e)}")
        return JsonResponse({
            'status': False,
            'message': f'Error retrieving years/months: {str(e)}'
        }, status=500)
        
@api_view(['GET'])
@csrf_exempt
def get_user_role_based_reports(request):
    """
    Get reports data based on user role (for non-HOD users)
    """
    try:
        # Get query parameters
        year = int(request.GET.get('year', datetime.now().year))
        month = int(request.GET.get('month', datetime.now().month))
        staff_id = request.GET.get('staff_id', 'all')
        
        # Get user from token (simplified - you need to implement proper auth)
        auth_header = request.headers.get('Authorization', '')
        if auth_header.startswith('Bearer '):
            token = auth_header.split(' ')[1]
            # Here you should validate the token and get user
            # For now, using a dummy user
            try:
                # Try to get empid from localStorage data or token
                # This is a simplified version - you need to implement proper token auth
                empid = request.GET.get('empid') or '0551'  # Fallback
                user = Login.objects.get(empid=empid)
            except Login.DoesNotExist:
                return JsonResponse({
                    'status': False,
                    'message': 'User not found'
                }, status=404)
        else:
            return JsonResponse({
                'status': False,
                'message': 'Authentication required'
            }, status=401)
        
        # Determine user role and fetch appropriate data
        user_role = user.role.lower()
        
        if user_role == 'hod':
            # For HODs, use the existing function
            return get_hod_reports_data(request)
        elif user_role in ['admin', 'principal']:
            # For admins/principals, get all data
            return get_admin_reports_data(request)
        else:
            # For other roles (faculty, staff), get only their own data
            return get_individual_reports_data(request, user)
            
    except Exception as e:
        print(f"Error in get_user_role_based_reports: {str(e)}")
        return JsonResponse({
            'status': False,
            'message': f'Error retrieving reports: {str(e)}'
        }, status=500)


@api_view(['GET'])
@csrf_exempt
def get_admin_reports_data(request):
    """
    Get reports data for admin/principal (all departments)
    """
    try:
        # Get query parameters
        year = int(request.GET.get('year', datetime.now().year))
        month = int(request.GET.get('month', datetime.now().month))
        staff_id = request.GET.get('staff_id', 'all')
        
        # Get all departments summary
        departments = Login.objects.values('department').distinct()
        
        # Generate sample data (replace with actual data from your GatePass model)
        departments_data = []
        for dept in departments:
            if dept['department']:  # Skip empty departments
                dept_outings = random.randint(50, 200)
                departments_data.append({
                    'name': dept['department'],
                    'outings': dept_outings,
                    'approved': int(dept_outings * 0.9),
                    'pending': int(dept_outings * 0.05),
                    'rejected': dept_outings - int(dept_outings * 0.9) - int(dept_outings * 0.05)
                })
        
        # Monthly data
        monthly_data = []
        month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        
        for i in range(5, -1, -1):
            m = month - i
            y = year
            if m <= 0:
                m += 12
                y -= 1
            
            month_outings = random.randint(100, 300)
            month_approved = int(month_outings * 0.88)
            month_pending = int(month_outings * 0.07)
            month_rejected = month_outings - month_approved - month_pending
            
            monthly_data.append({
                'month': month_names[m-1],
                'outings': month_outings,
                'approved': month_approved,
                'pending': month_pending,
                'rejected': month_rejected
            })
        
        # Summary
        total_outings = sum(dept['outings'] for dept in departments_data)
        total_approved = sum(dept['approved'] for dept in departments_data)
        total_pending = sum(dept['pending'] for dept in departments_data)
        total_rejected = sum(dept['rejected'] for dept in departments_data)
        
        return JsonResponse({
            'status': True,
            'data': {
                'summary': {
                    'totalOutings': total_outings,
                    'approved': total_approved,
                    'pending': total_pending,
                    'rejected': total_rejected
                },
                'monthlyData': monthly_data,
                'departmentsData': departments_data,
                'filters': {
                    'year': year,
                    'month': month_names[month-1],
                    'staff': 'All Departments'
                }
            }
        })
        
    except Exception as e:
        print(f"Error in get_admin_reports_data: {str(e)}")
        return JsonResponse({
            'status': False,
            'message': f'Error retrieving admin reports: {str(e)}'
        }, status=500)


@api_view(['GET'])
@csrf_exempt
def get_individual_reports_data(request, user):
    """
    Get reports data for individual staff/faculty
    """
    try:
        # Get query parameters
        year = int(request.GET.get('year', datetime.now().year))
        month = int(request.GET.get('month', datetime.now().month))
        
        # Get individual's data
        empid = user.empid
        
        # Generate sample data for this individual
        # Replace with actual queries to your GatePass model
        individual_outings = random.randint(10, 50)
        individual_approved = int(individual_outings * 0.95)
        individual_pending = int(individual_outings * 0.03)
        individual_rejected = individual_outings - individual_approved - individual_pending
        
        # Monthly data for this individual
        monthly_data = []
        month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        
        for i in range(5, -1, -1):
            m = month - i
            y = year
            if m <= 0:
                m += 12
                y -= 1
            
            month_outings = random.randint(1, 10)
            month_approved = int(month_outings * 0.96)
            month_pending = int(month_outings * 0.02)
            month_rejected = month_outings - month_approved - month_pending
            
            monthly_data.append({
                'month': month_names[m-1],
                'outings': month_outings,
                'approved': month_approved,
                'pending': month_pending,
                'rejected': month_rejected
            })
        
        # Individual's data
        individual_data = [{
            'name': user.empname,
            'department': user.department,
            'outings': individual_outings,
            'approved': individual_approved,
            'pending': individual_pending,
            'rejected': individual_rejected
        }]
        
        return JsonResponse({
            'status': True,
            'data': {
                'summary': {
                    'totalOutings': individual_outings,
                    'approved': individual_approved,
                    'pending': individual_pending,
                    'rejected': individual_rejected
                },
                'monthlyData': monthly_data,
                'staffOutings': individual_data,
                'filters': {
                    'year': year,
                    'month': month_names[month-1],
                    'staff': user.empname
                }
            }
        })
        
    except Exception as e:
        print(f"Error in get_individual_reports_data: {str(e)}")
        return JsonResponse({
            'status': False,
            'message': f'Error retrieving individual reports: {str(e)}'
        }, status=500)
    
@api_view(['GET'])
@csrf_exempt
def export_reports_csv(request):
    """
    Export reports data to CSV
    """
    try:
        # Get query parameters
        year = int(request.GET.get('year', datetime.now().year))
        month = int(request.GET.get('month', datetime.now().month))
        staff_id = request.GET.get('staff_id', 'all')
        
        # Determine user role from token or request
        # For now, using dummy data
        month_names = ['January', 'February', 'March', 'April', 'May', 'June',
                      'July', 'August', 'September', 'October', 'November', 'December']
        
        month_name = month_names[month-1] if 1 <= month <= 12 else month_names[0]
        
        # Create CSV content
        import csv
        import io
        
        # Create a string buffer
        output = io.StringIO()
        writer = csv.writer(output)
        
        # Write header
        writer.writerow(['Gate Pass Reports Export'])
        writer.writerow([f'Year: {year}, Month: {month_name}, Staff: {staff_id}'])
        writer.writerow([''])
        
        # Write summary section
        writer.writerow(['SUMMARY'])
        writer.writerow(['Total Outings', 'Approved', 'Pending', 'Rejected'])
        writer.writerow(['150', '135', '10', '5'])  # Dummy data
        
        writer.writerow([''])
        
        # Write monthly data section
        writer.writerow(['MONTHLY TRENDS'])
        writer.writerow(['Month', 'Total Outings', 'Approved', 'Pending', 'Rejected'])
        
        # Generate 6 months of dummy data
        for i in range(6):
            m = month - i
            y = year
            if m <= 0:
                m += 12
                y -= 1
            m_name = month_names[m-1][:3] if 1 <= m <= 12 else f"M{m}"
            writer.writerow([f'{m_name} {y}', '25', '22', '2', '1'])
        
        writer.writerow([''])
        
        # Write staff/department section
        writer.writerow(['STAFF/DEPARTMENT SUMMARY'])
        writer.writerow(['Name', 'Department', 'Total', 'Approved', 'Pending', 'Rejected'])
        
        # Dummy staff data
        staff_data = [
            ['C. Surendra', 'C.DC', '45', '42', '2', '1'],
            ['C. Bhavana', 'Security', '38', '36', '1', '1'],
            ['S. Madhavi', 'CSE', '32', '30', '1', '1'],
            ['balachandhradu', 'CSE', '28', '26', '1', '1'],
            ['N Rakesh Babu', 'CDC', '40', '38', '1', '1']
        ]
        
        for row in staff_data:
            writer.writerow(row)
        
        writer.writerow([''])
        writer.writerow(['Generated on', datetime.now().strftime('%Y-%m-%d %H:%M:%S')])
        writer.writerow(['SVR Engineering College - Gate Pass System'])
        
        # Get the CSV content
        csv_content = output.getvalue()
        output.close()
        
        # Create filename
        filename = f'gatepass_reports_{year}_{month:02d}_{staff_id}_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv'
        
        return JsonResponse({
            'status': True,
            'message': 'CSV export generated successfully',
            'filename': filename,
            'csv_content': csv_content
        })
        
    except Exception as e:
        print(f"Error in export_reports_csv: {str(e)}")
        return JsonResponse({
            'status': False,
            'message': f'Error exporting CSV: {str(e)}'
        }, status=500)


# In your views.py - add this test function
@api_view(['GET'])
def test_email_direct(request):
    """Direct email test without OTP generation"""
    try:
        from django.core.mail import send_mail
        from django.conf import settings
        
        print("📧 Testing email configuration...")
        print(f"Host: {settings.EMAIL_HOST}")
        print(f"Port: {settings.EMAIL_PORT}")
        print(f"User: {settings.EMAIL_HOST_USER}")
        print(f"Password length: {len(settings.EMAIL_HOST_PASSWORD)}")
        print(f"Using TLS: {settings.EMAIL_USE_TLS}")
        
        # Try to send a simple test email
        sent = send_mail(
            'Test Email from Gate Pass App',
            'This is a test email to verify SMTP configuration.',
            settings.EMAIL_HOST_USER,
            ['svrecdc@svrec.ac.in'],  # Send to your own email for testing
            fail_silently=False,
        )
        
        return Response({
            'status': True,
            'message': f'Test email sent successfully! Sent: {sent}',
            'config': {
                'host': settings.EMAIL_HOST,
                'port': settings.EMAIL_PORT,
                'user': settings.EMAIL_HOST_USER,
                'tls': settings.EMAIL_USE_TLS
            }
        })
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        print(f"❌ Email test failed: {str(e)}")
        print(error_details)
        return Response({
            'status': False,
            'message': f'Email test failed: {str(e)}',
            'error_details': str(error_details)[:500]
        })
        
@csrf_exempt
@api_view(['POST'])
def save_pass_otp(request):
    """Save OTP code for a gate pass"""
    try:
        data = json.loads(request.body) if request.body else request.data
        request_id = data.get('request_id')
        otp_code = data.get('otp_code')
        
        print(f"Saving OTP for request {request_id}: {otp_code}")
        
        if not request_id or not otp_code:
            return Response({
                "success": False,
                "message": "Request ID and OTP code are required"
            }, status=400)
        
        # Get the gate pass request
        try:
            gatepass = GatePassRequest.objects.get(id=request_id)
        except GatePassRequest.DoesNotExist:
            return Response({
                "success": False,
                "message": "Gate pass request not found"
            }, status=404)
        
        # Save the OTP code
        gatepass.otp_code = otp_code
        gatepass.save()
        
        print(f"✅ OTP {otp_code} saved for request {request_id}")
        
        return Response({
            "success": True,
            "message": "OTP saved successfully",
            "request_id": request_id,
            "otp_code": otp_code
        })
        
    except Exception as e:
        print(f"Error saving OTP: {str(e)}")
        traceback.print_exc()
        return Response({
            "success": False,
            "message": f"Error saving OTP: {str(e)}"
        }, status=500)

# Add to urls.py
# path('test-email-direct/', test_email_direct, name='test_email_direct'),

