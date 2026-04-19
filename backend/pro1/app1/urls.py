from django.urls import path
from .views import (
    login_view, 
    send_otp,
    verify_otp, 
    change_password,
    forgot_password,
    send_email_otp,
    verify_email_otp,        
    create_user,
    search_user_by_empid,
    update_user,        
    delete_user ,
    add_department,
    get_departments,   
    get_roles, 
    get_users_by_department,  
    all_users  , 
    update_department,  
    delete_department, 
    get_gatepass_requests, 
    create_gatepass_request,
    get_hod_pending_approvals,
    hod_approve_request,
    get_principal_pending_approvals,
    principal_approve_request,
    get_faculty_requests,
    create_notification,
    delete_gatepass_request,
    hod_pending_requests,
    hod_reject_request,
    get_my_requests,
    get_pending_approvals,
    get_notifications,
    mark_notification_read,
    get_approved_today,
    debug_hod_requests,
    forward_to_principal,
    hod_all_requests,
    hod_forward_request,
    get_rejected_count,
    principal_all_requests,
    principal_reject_request,
    create_gatepass,
    csrf_token_view,
    principal_notifications,
    approve_gatepass,
    create_pass,
    check_department_id,
    get_active_passes,
    update_pass_timing,
    verify_otp1,
    search_pass,
    get_user_details,
    send_otp_for_password_change_ultrafast, 
    verify_otp_for_password_change_ultrafast,
    resend_otp_ultrafast,
    send_otp_for_password_change,
    verify_otp_for_password_change,
    resend_otp_for_password_change,
    update_password_from_dashboard,
    get_previous_password,
    validate_current_password,
    test_email_config,
    debug_otp_send,
    create_gate_pass,
    get_employee_details,
    check_gate_pass_status,
    validate_gate_pass_data,
    get_hod_reports_data,
    get_hod_staff_list,
    get_available_years_months,
get_admin_reports_data,
get_user_role_based_reports,
export_reports_csv,
test_email_direct,
save_pass_otp,

)

urlpatterns = [
    path("login/", login_view),
     path('send-otp/', send_otp, name='send_otp'),
    path("verify-otp/", verify_otp),
    path("change-password/", change_password),
    path("forgot-password/", forgot_password),
    path("send-email-otp/", send_email_otp, name="send_email_otp"),
    path("verify-email-otp/", verify_email_otp, name="verify_email_otp"),      
    path("create-user/", create_user, name="create_user"),
    path("search-user/<str:empid>/", search_user_by_empid, name="search_user"),
    path("update-user/", update_user, name="update_user"),
    path("delete-user/", delete_user, name="delete_user"),
    
    # Department URLs - KEEP ONLY ONE OF EACH
    path("get-departments/", get_departments, name="get_departments"),
    path("get-roles/", get_roles, name="get_roles"),
    path("get-user-by-department/", get_users_by_department),
    path('all-users/', all_users, name='all_users'),
    path('add-department/', add_department, name='add_department'),
    path('update-department/', update_department, name='update_department'),
    path('delete-department/', delete_department, name='delete_department'),
    path('get-gatepass-requests/', get_gatepass_requests, name='get_gatepass_requests,'),
    path('create-gatepass-request/', create_gatepass_request, name='create_gatepass_request'),
    path('get-hod-pending-approvals/', get_hod_pending_approvals, name='get_hod_pending_approvals'),
    path('hod-approve-request/', hod_approve_request, name='hod_approve_request'),
    path('get-principal-pending-approvals/',get_principal_pending_approvals, name='get_principal_pending_approvals'),
    path('principal-approve-request/', principal_approve_request, name='principal_approve_request'),
    path('get-faculty-requests/', get_faculty_requests, name='get_faculty_requests'),
    path('create-notification/', create_notification, name='create_notification'),
    path('delete-gatepass-request/', delete_gatepass_request, name='delete_gatepass_request'),
    path('hod-pending-requests/', hod_pending_requests, name='hod_pending_requests'),
    path('get-my-requests/', get_my_requests, name='get_my_requests'),
    path('get-pending-approvals/', get_pending_approvals, name='get_pending_approvals'),
    path('get-notifications/', get_notifications, name='get_notifications'),
    path('mark-notification-read/', mark_notification_read, name='mark_notification_read'),
    path('get-approved-today/', get_approved_today, name='get_approved_today'),
    path('debug-hod-requests/', debug_hod_requests, name='debug_hod_requests'),
    path('hod-reject-request/', hod_reject_request, name='hod_reject_request'),
    path('forward-to-principal/', forward_to_principal, name='forward_to_principal'),
    
    path('hod-all-requests/', hod_all_requests, name='hod_all_requests'),
    path('hod-approve-request/', hod_approve_request, name='hod_approve_request'),
    path('hod-forward-request/', hod_forward_request, name='hod_forward_request'),
    path('get-rejected-count/', get_rejected_count, name='get_rejected_count'),
    
    # Add these for Principal
    path('principal-all-requests/', principal_all_requests, name='principal_all_requests'),
    path('principal-reject-request/', principal_reject_request, name='principal_reject_request'),
    path('create-gatepass/', create_gatepass, name='create_gatepass'),
    path('csrf_token/',csrf_token_view, name='csrf_token'),
    
    path('create-pass/', create_pass, name='create_gatepass'),
    path('principal-notifications/', principal_notifications),
    path('approve-gatepass/<int:gatepass_id>/', approve_gatepass),
    path('check-department-id/', check_department_id, name='check_department_id'),
    
    
    path('get-active-passes/', get_active_passes, name='get_active_passes'),
    path('update-pass-timing/', update_pass_timing, name='update_pass_timing'),
    path('verify-otp1/', verify_otp1, name='verify_otp1'),
    path('search-pass/', search_pass, name='search_pass'),
    path('get-user-details/<str:empid>/', get_user_details, name='get_user_details'),  # ✅ Correct
    
    

    
   
    # ============================================================================
    # ✅ ULTRA-FAST OTP ENDPOINTS (USE THESE FOR OTP FUNCTIONALITY)
    # ============================================================================
    path('send-otp-for-password-change-ultrafast/', 
         send_otp_for_password_change_ultrafast, 
         name='send_otp_password_change_ultrafast'),
    
    path('verify-otp-for-password-change-ultrafast/', 
         verify_otp_for_password_change_ultrafast, 
         name='verify_otp_password_change_ultrafast'),
    
    path('resend-otp-ultrafast/', 
         resend_otp_ultrafast, 
         name='resend_otp_ultrafast'),
    
    # ============================================================================
    # COMPATIBILITY ENDPOINTS (Original OTP endpoints)
    # ============================================================================
    path('send-otp-for-password-change/', 
         send_otp_for_password_change, 
         name='send_otp_for_password_change'),
    
    path('verify-otp-for-password-change/', 
         verify_otp_for_password_change, 
         name='verify_otp_for_password_change'),
    
    path('resend-otp-for-password-change/', 
         resend_otp_for_password_change, 
         name='resend_otp_for_password_change'),
    
    # ============================================================================
    # PASSWORD UPDATE ENDPOINTS
    # ============================================================================
    path('update-password-from-dashboard/', 
         update_password_from_dashboard, 
         name='update_password_from_dashboard'),
    
    path('get-previous-password/', get_previous_password, name='get_previous_password'),
    
    # ============================================================================
    # USER MANAGEMENT ENDPOINTS
    # ============================================================================
    path('get-user-details/<str:empid>/', 
         get_user_details, 
         name='get_user_details'),
    
    path('validate-current-password/', 
         validate_current_password, 
         name='validate_current_password'),
    
    # ============================================================================
    # TESTING & DEBUGGING ENDPOINTS
    # ============================================================================
    path('test-email-config/', 
         test_email_config, 
         name='test_email_config'),
     # Add to urls.py
     path('debug-otp-send/', debug_otp_send, name='debug_otp_send'),
     path('test-email-direct/', test_email_direct, name='test_email_direct'),
     
     path('create-gate-pass/', create_gate_pass, name='create_gate_pass'),
     path('get-employee-details/<str:empid>/', get_employee_details, name='get_employee_details'),
     path('check-gate-pass-status/<str:empid>/', check_gate_pass_status, name='check_gate_pass_status'),
     path('validate-gate-pass-data/', validate_gate_pass_data, name='validate_gate_pass_data'),
     
     
     path('get-hod-reports-data/', get_hod_reports_data, name='get_hod_reports_data'),
    path('get-hod-staff-list/', get_hod_staff_list, name='get_hod_staff_list'),
    path('get-available-years-months/', get_available_years_months, name='get_available_years_months'),
    path('get-admin-reports-data/', get_admin_reports_data, name='get_admin_reports_data'),
    path('get-user-role-reports/', get_user_role_based_reports, name='get_user_role_reports'),
    path('export-reports-csv/', export_reports_csv, name='export_reports_csv'),
    
    path('save-pass-otp/', save_pass_otp, name='save_pass_otp'),
    
]

